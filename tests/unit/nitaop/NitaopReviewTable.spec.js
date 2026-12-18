import Table from "@/components/NitaopReviewTable.vue";
import { mount } from "@vue/test-utils";
import { setActivePinia, createPinia } from "pinia";
import { vi } from "vitest";
import { nitaopRoutes } from "@/router/index.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import pageStateService from "@/services/page-state-service.js";
import { createStubRouter } from "./helpers";
import { fillNitaopStore, ISLAND_HEALTH } from "./reviewFixture";

const router = createStubRouter(...nitaopRoutes);

//a different rate for every meal, so a quantity shown against the wrong rate shows
const DISTINCT_RATES = {
  amountPerKm: "0.99",
  breakfast: "1.10",
  lunch: "2.20",
  dinner: "3.30",
  breakfastLunch: "4.40",
  breakfastDinner: "5.50",
  lunchDinner: "6.60",
  breakfastLunchDinner: "7.70",
  incidental: "8.80",
};

describe("NITAOP NitaopReviewTable.vue", () => {
  let wrapper = null;
  let store = null;
  let pushSpy = null;

  const mountTable = (showEditButtons = true) => {
    wrapper = mount(Table, {
      attachTo: document.body,
      props: { showEditButtons },
      global: { plugins: [router] },
    });
  };
  const cy = (id) => wrapper.find(`[data-cy="${id}"]`);
  const cyText = (id) => cy(id).text();

  beforeEach(async () => {
    router.push("/nitaop/review");
    await router.isReady();
    setActivePinia(createPinia());
    store = useNitaopStore();
    fillNitaopStore(store);
    pushSpy = vi.spyOn(router, "push").mockResolvedValue();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  describe("AC2 labels populated", () => {
    it("shows each Step 1 value against its label", () => {
      mountTable();

      const rows = wrapper
        .findAll(".area-practitioner .review-row")
        .map((row) => [row.find("span").text(), row.find("strong").text()]);

      expect(rows).toEqual([
        ["First name", "Joseph"],
        ["Last name", "Warren"],
        ["MSP practitioner number", "A5648"],
        ["MSP payment number", "B8729"],
        ["Specialty (if applicable)", ""],
        ["Contact phone number", "(765) 920 2810"],
        ["Email address", "joswarr@gmail.com"],
        ["Full street address", "3-7865 Summer Ave."],
        ["City", "Falls Creek"],
        ["Province", "British Columbia"],
        ["Postal code", "V6P 9T5"],
        ["Are you receiving funding for travel expense?", "No"],
        ["If \u201cYes\u201d, from where?", ""],
        ["Are you scheduled to be on call?", "No"],
      ]);
    });

    it("shows the province name for the code the store holds", () => {
      store.formFields.practitioner.province = "ON";
      mountTable();

      expect(cyText("review-province")).toBe("Ontario");
    });

    it("shows Step 1 yes as Yes with the funding source, and the specialty", () => {
      Object.assign(store.formFields.practitioner, {
        hasOtherFunding: "yes",
        otherFundingSource: "RSLP",
        isOnCall: "yes",
        specialty: "General",
      });
      mountTable();

      expect(cyText("review-has-other-funding")).toBe("Yes");
      expect(cyText("review-other-funding-source")).toBe("RSLP");
      expect(cyText("review-is-on-call")).toBe("Yes");
      expect(cyText("review-specialty")).toBe("General");
    });

    it("shows all 8 health authorities with only the chosen one selected and none editable", () => {
      mountTable();

      const radios = wrapper.findAll('.area-travel input[type="radio"]');
      expect(radios).toHaveLength(8);
      expect(radios.filter((r) => r.element.checked).map((r) => r.element.value)).toEqual([
        ISLAND_HEALTH,
      ]);
      expect(radios.every((r) => r.element.disabled)).toBe(true);
    });

    it("shows each trip with its date, communities, 12-hour times and patients seen", () => {
      mountTable();

      expect(wrapper.findAll(".area-travel h3").map((h) => h.text())).toEqual([
        "Health Authority",
        "Travel entry # 1",
        "Travel entry # 2",
      ]);
      const trip = (n) =>
        ["date", "departed", "departure-time", "arrived", "arrival-time", "patients"].map((field) =>
          cyText(`review-trip-${field}-${n}`)
        );
      expect(trip(0)).toEqual([
        "November 10, 2026",
        "Falls Creek",
        "08:00 AM",
        "Jordan River",
        "12:00 PM",
        "10",
      ]);
      expect(trip(1)).toEqual([
        "November 14, 2026",
        "Jordan River",
        "08:00 PM",
        "Falls Creek",
        "10:05 PM",
        "0",
      ]);
    });

    it("shows the travel amounts, additional items and the hotel total", () => {
      mountTable();

      expect(cyText("review-helicopter")).toBe("No");
      expect(cyText("review-air-travel")).toBe("$ 350.00");
      expect(cyText("review-kilometres")).toBe("24");
      expect(cyText("review-personal-vehicle")).toBe("$ 15.60");
      expect(wrapper.find(".area-claims").text()).toContain("24 km X $ 0.65");
      expect(cyText("review-ferry")).toBe("$ 20.00");
      expect(
        wrapper.find('[data-cy="review-additional-item-0"]').element.parentElement.textContent
      ).toMatch(/Parking\s+\$ 22\.00/);
      expect(cyText("review-hotel-0")).toBe("$ 240.00");
    });

    it("shows one line per hotel, the main row then each additional accommodation", () => {
      store.formFields.claims.accommodations = [
        { id: 1, nights: "3", costPerNight: "99.99" },
        { id: 2, nights: "1", costPerNight: "1.00" },
      ];
      mountTable();

      expect(
        wrapper
          .findAll('[data-cy^="review-hotel-"]')
          .map((h) => `${h.element.previousElementSibling.textContent} ${h.text()}`)
      ).toEqual(["Hotel #1 $ 240.00", "Hotel #2 $ 299.97", "Hotel #3 $ 1.00"]);
    });

    it("shows every meal with its own rate, quantity and rate x quantity", () => {
      store.rates = { ...DISTINCT_RATES };
      Object.assign(store.formFields.claims, {
        breakfast: "1",
        lunch: "2",
        dinner: "3",
        breakfastLunch: "4",
        breakfastDinner: "5",
        lunchDinner: "6",
        breakfastLunchDinner: "7",
      });
      mountTable();

      const rows = wrapper
        .findAll(".area-claims .meal-row")
        .map((row) => row.findAll("span, strong").map((cell) => cell.text().replace(/\s+/g, " ")));

      expect(rows).toEqual([
        ["Breakfast", "$1.10", "X", "1", "$ 1.10"],
        ["Lunch", "$2.20", "X", "2", "$ 4.40"],
        ["Dinner", "$3.30", "X", "3", "$ 9.90"],
        ["Breakfast and lunch", "$4.40", "X", "4", "$ 17.60"],
        ["Breakfast and dinner", "$5.50", "X", "5", "$ 27.50"],
        ["Lunch and dinner", "$6.60", "X", "6", "$ 39.60"],
        ["Breakfast, lunch and dinner", "$7.70", "X", "7", "$ 53.90"],
        ["Incidentals (only if no meals)", "$8.80", "X", "0", "$ 0.00"],
      ]);
    });

    it("shows quantities typed with leading zeros as plain counts, kilometres and patients seen included", () => {
      Object.assign(store.formFields.claims, { breakfast: "02", kilometres: "024" });
      store.formFields.travel.trips[0].patientsSeen = "010";
      mountTable();

      expect(cyText("review-meal-breakfast-number")).toBe("2");
      expect(cyText("review-kilometres")).toBe("24");
      expect(cyText("review-trip-patients-0")).toBe("10");
    });

    it("shows incidentals as 0 and $ 0.00 when incidentals are not claimed", () => {
      Object.assign(store.formFields.claims, { incidentalsOnly: "No" });
      mountTable();

      expect(cyText("review-incidentals-number")).toBe("0");
      expect(cyText("review-incidentals-total")).toBe("$ 0.00");
    });

    it("shows the design's meal totals and the incidentals rate when incidentals are claimed", () => {
      Object.assign(store.formFields.claims, {
        breakfastLunch: "0",
        lunchDinner: "0",
        incidentalsOnly: "Yes",
      });
      mountTable();

      expect(cyText("review-incidentals-number")).toBe("1");
      expect(cyText("review-incidentals-total")).toBe("$ 15.00");
    });

    it("shows the design's meal totals for breakfast and lunch x 2 and lunch and dinner x 1", () => {
      mountTable();

      expect(cyText("review-meal-breakfastLunch-total")).toBe("$ 76.50");
      expect(cyText("review-meal-lunchDinner-total")).toBe("$ 48.25");
    });

    it("shows a helicopter answer of Yes", () => {
      store.formFields.claims.isHelicopter = "Yes";
      mountTable();

      expect(cyText("review-helicopter")).toBe("Yes");
    });

    it("shows the number of documents and the notes", () => {
      mountTable();

      expect(cyText("review-documents")).toBe("4");
      expect(cyText("review-note")).toBe("Road closed at the pass");
    });
  });

  describe("AC3 edit buttons", () => {
    it.each([
      ["edit-practitioner", "/nitaop/practitioner-info"],
      ["edit-travel", "/nitaop/travel-details"],
      ["edit-claims", "/nitaop/reimbursement-claims"],
    ])("%s goes to %s and leaves the entered data as it was", async (id, path) => {
      mountTable();
      const before = JSON.stringify(store.formFields);

      await cy(id).trigger("click");

      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(pushSpy).toHaveBeenCalledWith(path);
      expect(JSON.stringify(store.formFields)).toBe(before);
    });

    it("marks the step visited so the router guard lets the user in", async () => {
      const visitSpy = vi.spyOn(pageStateService, "visitPage");
      mountTable();

      await cy("edit-travel").trigger("click");

      expect(visitSpy).toHaveBeenCalledWith("/nitaop/travel-details");
    });

    it("shows three Edit buttons with accessible names on the review page", () => {
      mountTable(true);

      expect(wrapper.findAll("button.edit-link").map((b) => b.attributes("aria-label"))).toEqual([
        "Edit practitioner",
        "Edit travel",
        "Edit reimbursement claims",
      ]);
    });

    it("shows no Edit button on the confirmation page", () => {
      mountTable(false);

      expect(wrapper.findAll("button")).toHaveLength(0);
      expect(wrapper.text()).not.toContain("Edit");
    });
  });
});
