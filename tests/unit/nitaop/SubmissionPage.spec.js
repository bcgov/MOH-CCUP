import Page from "@/views/nitaop/SubmissionPage.vue";
import { mount } from "@vue/test-utils";
import { setActivePinia, createPinia } from "pinia";
import { vi } from "vitest";
import { defineComponent, h } from "vue";
import { RouterView } from "vue-router";
import realRouter, { nitaopRoutes, routes } from "@/router/index.js";
import { declarations } from "@/constants/declarations.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import { useCaptchaStore } from "@/stores/captchaStore";
import logService from "@/services/log-service.js";
import pageStateService from "@/services/page-state-service.js";
import { createStubRouter } from "./helpers";
import { fillNitaopStore, DESIGN_RATES } from "./reviewFixture";

const stubRouter = createStubRouter(routes.NITAOP_SUBMISSION);

describe("NITAOP SubmissionPage.vue", () => {
  let wrapper = null;
  let store = null;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useNitaopStore();
    fillNitaopStore(store);
    vi.spyOn(logService, "logNavigation").mockResolvedValue("logged");
    vi.spyOn(logService, "logError").mockResolvedValue("logged");
    vi.spyOn(logService, "logInfo").mockResolvedValue("logged");
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("AC5 confirmation", () => {
    const mountPage = () => {
      wrapper = mount(Page, { attachTo: document.body, global: { plugins: [stubRouter] } });
    };

    it("shows the reference number from the response and the submitted date", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 11, 10, 15, 25));
      store.formFields.review.referenceNumber = 1234567890;
      mountPage();

      expect(wrapper.text()).toContain("Reference number is: 1234567890");
      expect(wrapper.text()).toContain("Date submitted: December 10, 2026");
    });

    it("shows the review tables without any Edit button", () => {
      mountPage();

      expect(wrapper.find(".review-grid").exists()).toBe(true);
      expect(wrapper.find('[data-cy="review-prac-first-name"]').text()).toBe("Joseph");
      expect(wrapper.findAll("button.edit-link")).toHaveLength(0);
    });

    it("shows the declaration, ticked and disabled, named after the practitioner", () => {
      store.formFields.review.isDeclarationAccuracy = true;
      mountPage();

      const box = wrapper.find("#practitioner-declaration-accuracy");
      expect(box.element.checked).toBe(true);
      expect(box.element.disabled).toBe(true);
      expect(wrapper.find('label[for="practitioner-declaration-accuracy"]').text()).toBe(
        "Joseph Warren"
      );
      expect(wrapper.text()).toContain(declarations.nitaop.declarationAccuracy);
    });

    it("prints the page once when the Print or save link is clicked", async () => {
      const print = vi.spyOn(window, "print").mockImplementation(() => {});
      mountPage();
      const link = wrapper.findAll("a").find((a) => a.text() === "Print or save");

      await link.trigger("click");

      expect(print).toHaveBeenCalledTimes(1);
    });
  });

  //the leave guard only runs for a route a RouterView mounted, and the "unvisited" redirect is in the real router
  describe("AC8 no resubmission", () => {
    const App = defineComponent({ render: () => h(RouterView) });
    let firstApplicationId = null;

    const openAs = async (path) => {
      for (const route of nitaopRoutes) {
        pageStateService.visitPage(route.path);
      }
      await realRouter.push(path);
    };
    const arriveAtConfirmation = async () => {
      await realRouter.push(routes.GET_STARTED.path);
      await openAs(routes.NITAOP_REVIEW_PAGE.path);
      store.formFields.review.referenceNumber = 99;
      await realRouter.push(routes.NITAOP_SUBMISSION.path);
    };

    beforeEach(async () => {
      realRouter.replace("/");
      await realRouter.isReady();
      wrapper = mount(App, { attachTo: document.body, global: { plugins: [realRouter] } });
      firstApplicationId = useCaptchaStore().applicationUuid;
      await arriveAtConfirmation();
    });

    afterEach(() => {
      for (const route of nitaopRoutes) {
        pageStateService.setPageUnvisited(route.path);
      }
      pageStateService.setPageUnvisited(routes.OVER_AGE_PRACTITIONER_PAGE.path);
    });

    it("starts on the confirmation page", () => {
      expect(realRouter.currentRoute.value.path).toBe("/nitaop/submission");
      expect(wrapper.text()).toContain("Confirmation of submission");
    });

    it("sends Back to Get Started with the form cleared and a new application id", async () => {
      realRouter.back();
      await vi.waitFor(() => expect(realRouter.currentRoute.value.path).toBe("/"));

      expect(store.formFields.practitioner.pracFirstName).toBe("");
      expect(store.formFields.travel.trips).toHaveLength(1);
      expect(store.formFields.claims.documents).toEqual([]);
      expect(store.formFields.review.referenceNumber).toBeNull();
      expect(store.formFields.review.isDeclarationAccuracy).toBe(false);
      expect(useCaptchaStore().applicationUuid).not.toBe(firstApplicationId);
    });

    it("keeps the loaded rates when the form is cleared", async () => {
      realRouter.back();
      await vi.waitFor(() => expect(realRouter.currentRoute.value.path).toBe("/"));

      expect(store.rates).toEqual(DESIGN_RATES);
    });

    it("cannot reach the review page, or any NITAOP step, afterwards", async () => {
      realRouter.back();
      await vi.waitFor(() => expect(realRouter.currentRoute.value.path).toBe("/"));

      for (const route of nitaopRoutes) {
        await realRouter.push(route.path);
        expect([route.path, realRouter.currentRoute.value.path]).toEqual([route.path, "/"]);
      }
    });

    it("clears the form and ends on Get Started when the user leaves for another NITAOP step", async () => {
      await realRouter.push(routes.NITAOP_STEP_3.path);

      expect(realRouter.currentRoute.value.path).toBe("/");
      expect(store.formFields.claims.documents).toEqual([]);
      expect(useCaptchaStore().applicationUuid).not.toBe(firstApplicationId);
    });

    it("clears the form and ends on Get Started when the user leaves for a visited page outside NITAOP", async () => {
      pageStateService.visitPage(routes.OVER_AGE_PRACTITIONER_PAGE.path);

      await realRouter.push(routes.OVER_AGE_PRACTITIONER_PAGE.path);

      expect(realRouter.currentRoute.value.path).toBe("/");
      expect(store.formFields.practitioner.pracFirstName).toBe("");
      expect(store.formFields.review.referenceNumber).toBeNull();
      expect(useCaptchaStore().applicationUuid).not.toBe(firstApplicationId);
    });
  });
});
