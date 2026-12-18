import Page from "@/views/nitaop/ReviewPage.vue";
import { mount } from "@vue/test-utils";
import { setActivePinia, createPinia } from "pinia";
import { vi } from "vitest";
import { nitaopRoutes, routes } from "@/router/index.js";
import { declarations } from "@/constants/declarations.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import { useCaptchaStore } from "@/stores/captchaStore";
import apiService from "@/services/api-service.js";
import logService from "@/services/log-service.js";
import pageStateService from "@/services/page-state-service.js";
import { createStubRouter, errorTexts, clickContinue } from "./helpers";
import { fillNitaopStore } from "./reviewFixture";

const router = createStubRouter(...nitaopRoutes);

const REQUIRED_ERROR = "Field is required.";
const PROBLEM_ERROR = "There was a problem with your submission. Please try again.";
const UNAVAILABLE_ERROR = "Unable to continue, system unavailable. Please try again later.";

describe("NITAOP ReviewPage.vue", () => {
  let wrapper = null;
  let store = null;
  let captchaStore = null;
  let pushSpy = null;
  let attachmentsSpy = null;
  let submitSpy = null;

  const checkbox = () => wrapper.find("#practitioner-declaration-accuracy");
  const tick = async () => {
    await checkbox().setValue(true);
  };
  const clickSubmit = () => clickContinue(wrapper);
  const text = () => wrapper.text();

  beforeEach(async () => {
    router.push(routes.NITAOP_REVIEW_PAGE.path);
    await router.isReady();
    setActivePinia(createPinia());
    store = useNitaopStore();
    captchaStore = useCaptchaStore();
    fillNitaopStore(store);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    vi.spyOn(logService, "logNavigation").mockResolvedValue("logged");
    vi.spyOn(logService, "logError").mockResolvedValue("logged");
    vi.spyOn(logService, "logInfo").mockResolvedValue("logged");
    pushSpy = vi.spyOn(router, "push").mockResolvedValue();
    attachmentsSpy = vi.spyOn(apiService, "sendAttachments").mockResolvedValue([]);
    submitSpy = vi
      .spyOn(apiService, "submitNitaopForm")
      .mockResolvedValue({ data: { returnCode: "success", refNumber: 1234567890 } });
    wrapper = mount(Page, { attachTo: document.body, global: { plugins: [router] } });
  });

  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  describe("AC1 declaration", () => {
    it("shows the NITAOP declaration heading, both paragraphs and one unticked checkbox named after the practitioner", () => {
      expect(wrapper.findAll("h2").map((h) => h.text())).toContain(
        "Declaration of accuracy and validity"
      );
      expect(wrapper.findAll("p").map((p) => p.text())).toEqual(
        expect.arrayContaining([
          declarations.nitaop.declarationAccuracy,
          declarations.nitaop.declarationValidity,
        ])
      );
      expect(wrapper.findAll('input[type="checkbox"]')).toHaveLength(1);
      expect(wrapper.find('label[for="practitioner-declaration-accuracy"]').text()).toBe(
        "Joseph Warren"
      );
      expect(checkbox().element.checked).toBe(false);
    });

    it("uses the single-patient wording that only the NITAOP declaration has", () => {
      expect(text()).toContain("pertains to a single patient and is valid for a single claim");
    });
  });

  describe("AC4 declaration required", () => {
    it("sends nothing and shows Field is required. when Submit is clicked unticked", async () => {
      expect(errorTexts(wrapper)).toEqual([]);

      await clickSubmit();

      expect(attachmentsSpy).not.toHaveBeenCalled();
      expect(submitSpy).not.toHaveBeenCalled();
      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([REQUIRED_ERROR]);
    });

    it("clears the error when the box is ticked, and stores the tick", async () => {
      await clickSubmit();
      expect(errorTexts(wrapper)).toEqual([REQUIRED_ERROR]);

      await tick();

      expect(errorTexts(wrapper)).toEqual([]);
      expect(store.formFields.review.isDeclarationAccuracy).toBe(true);
    });

    it("shows the error again when the box is ticked and then unticked", async () => {
      await tick();
      await checkbox().setValue(false);

      expect(errorTexts(wrapper)).toEqual([REQUIRED_ERROR]);
      expect(store.formFields.review.isDeclarationAccuracy).toBe(false);
    });
  });

  describe("AC5 submit", () => {
    it("uploads the receipts, then posts the form from the store, then opens the confirmation page", async () => {
      await tick();

      await clickSubmit();

      expect(attachmentsSpy).toHaveBeenCalledTimes(1);
      expect(attachmentsSpy).toHaveBeenCalledWith(store.formFields.claims.documents, captchaStore);
      expect(submitSpy).toHaveBeenCalledTimes(1);
      expect(submitSpy.mock.calls[0][0]).toEqual({
        practitioner: store.formFields.practitioner,
        travel: store.formFields.travel,
        claims: store.formFields.claims,
        rates: store.rates,
      });
      expect(submitSpy.mock.calls[0][1]).toBe(captchaStore);
      expect(submitSpy.mock.calls[0][2]).toBe(declarations.nitaop);
      expect(attachmentsSpy.mock.invocationCallOrder[0]).toBeLessThan(
        submitSpy.mock.invocationCallOrder[0]
      );
      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(pushSpy).toHaveBeenCalledWith("/nitaop/submission");
      expect(errorTexts(wrapper)).toEqual([]);
    });

    it("stores the reference number from the response for the confirmation page", async () => {
      await tick();

      await clickSubmit();

      expect(store.formFields.review.referenceNumber).toBe(1234567890);
    });

    it("marks the confirmation page complete and visited so the router lets it open", async () => {
      const completeSpy = vi.spyOn(pageStateService, "setPageComplete");
      const visitSpy = vi.spyOn(pageStateService, "visitPage");
      await tick();

      await clickSubmit();

      expect(completeSpy).toHaveBeenCalledWith("/nitaop/submission");
      expect(visitSpy).toHaveBeenCalledWith("/nitaop/submission");
    });

    it("does not post the form when a receipt upload fails, and says the system is unavailable", async () => {
      attachmentsSpy.mockRejectedValue(new Error("upload failed"));
      await tick();

      await clickSubmit();

      expect(submitSpy).not.toHaveBeenCalled();
      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([UNAVAILABLE_ERROR]);
    });

    it("ignores a second Submit while the first is still running", async () => {
      attachmentsSpy.mockReturnValue(new Promise(() => {}));
      await tick();

      await clickSubmit();
      expect(wrapper.find('button[data-cy="continue-bar"]').attributes("disabled")).toBeDefined();
      wrapper.vm.validatePage();

      expect(attachmentsSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("AC6 failure", () => {
    it.each(["failure", "-1"])(
      "stays on the page with the problem message for returnCode %s",
      async (returnCode) => {
        submitSpy.mockResolvedValue({ data: { returnCode, refNumber: 0 } });
        await tick();

        await clickSubmit();

        expect(pushSpy).not.toHaveBeenCalled();
        expect(store.formFields.review.referenceNumber).toBeNull();
        expect(errorTexts(wrapper)).toEqual([PROBLEM_ERROR]);
      }
    );

    it("says the system is unavailable for any other returnCode", async () => {
      submitSpy.mockResolvedValue({ data: { returnCode: "weird" } });
      await tick();

      await clickSubmit();

      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([UNAVAILABLE_ERROR]);
    });

    it("says the system is unavailable for a numeric -1 returnCode, not the problem message", async () => {
      submitSpy.mockResolvedValue({ data: { returnCode: -1, refNumber: 0 } });
      await tick();

      await clickSubmit();

      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([UNAVAILABLE_ERROR]);
    });

    it("logs an upload failure without the token, the request headers or the response body", async () => {
      const axiosLikeError = Object.assign(new Error("Request failed with status code 500"), {
        config: { headers: { "X-Authorization": "Bearer tok123" } },
        response: { status: 500, data: { echoed: "Bearer tok123" } },
      });
      attachmentsSpy.mockRejectedValue({
        imageUuid: "img-1",
        docType: "receipt",
        token: "tok123",
        error: axiosLikeError,
      });
      await tick();

      await clickSubmit();

      expect(logService.logError).toHaveBeenCalledTimes(1);
      const loggedArgs = logService.logError.mock.calls[0];
      expect(loggedArgs[1]).toEqual({
        event: "submission failure (one or more sendAttachment calls failed)",
        imageUuid: "img-1",
        docType: "receipt",
        status: 500,
        message: "Request failed with status code 500",
      });
      expect(JSON.stringify(loggedArgs)).not.toContain("tok123");
    });

    it("says the system is unavailable for an HTTP error", async () => {
      submitSpy.mockRejectedValue({ response: { status: 500 } });
      await tick();

      await clickSubmit();

      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([UNAVAILABLE_ERROR]);
    });

    it("says the system is unavailable for an error that has no response, such as a network failure", async () => {
      submitSpy.mockRejectedValue(new Error("Network Error"));
      await tick();

      await clickSubmit();

      expect(pushSpy).not.toHaveBeenCalled();
      expect(errorTexts(wrapper)).toEqual([UNAVAILABLE_ERROR]);
      expect(logService.logError).toHaveBeenCalledWith(captchaStore.applicationUuid, {
        event: "HTTP error (submitForm schema error or other unexpected problem)",
        status: undefined,
      });
    });

    it("lets the user retry after a failure, and a success then opens the confirmation page", async () => {
      submitSpy.mockResolvedValueOnce({ data: { returnCode: "failure" } });
      await tick();
      await clickSubmit();
      expect(errorTexts(wrapper)).toEqual([PROBLEM_ERROR]);

      await clickSubmit();

      expect(submitSpy).toHaveBeenCalledTimes(2);
      expect(errorTexts(wrapper)).toEqual([]);
      expect(pushSpy).toHaveBeenCalledWith("/nitaop/submission");
    });

    it("clears the error message when the declaration is toggled", async () => {
      submitSpy.mockResolvedValue({ data: { returnCode: "failure" } });
      await tick();
      await clickSubmit();
      expect(errorTexts(wrapper)).toEqual([PROBLEM_ERROR]);

      await checkbox().setValue(false);

      expect(errorTexts(wrapper)).toEqual([REQUIRED_ERROR]);
    });
  });
});
