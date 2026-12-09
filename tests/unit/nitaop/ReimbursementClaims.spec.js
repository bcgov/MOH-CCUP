import Page from "@/views/nitaop/ReimbursementClaims.vue";
import { mount, flushPromises } from "@vue/test-utils";
import { setActivePinia, createPinia } from "pinia";
import { vi } from "vitest";
import { ContinueBar, FileUploader } from "common-lib-vue";
import { routes } from "@/router/index.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import { useCaptchaStore } from "@/stores/captchaStore";
import apiService from "@/services/api-service.js";
import logService from "@/services/log-service.js";
import { createStubRouter, errorTexts, blurValue, clickContinue } from "./helpers";

const router = createStubRouter(routes.NITAOP_STEP_3, routes.NITAOP_REVIEW_PAGE);
const scrollSpy = vi.spyOn(window, "scrollTo").mockImplementation(() => {});

//the priceList field of each rate in the getNtPrices response, spelled out so a rename in the page's constants fails here
const FIELDS = {
  amountPerKm: "kilometrePrice",
  breakfast: "breakfastPrice",
  lunch: "lunchPrice",
  dinner: "dinnerPrice",
  breakfastLunch: "breakfastLunchPrice",
  breakfastDinner: "breakfastDinnerPrice",
  lunchDinner: "lunchDinnerPrice",
  breakfastLunchDinner: "breakfastLunchDinnerPrice",
  incidental: "incidentalsPrice",
};

//the response the middleware sends for the given rates by key
const ratesPayload = (rates, returnCode = 0) => ({
  returnCode,
  priceList: Object.fromEntries(Object.entries(rates).map(([key, rate]) => [FIELDS[key], rate])),
});

//the rates in the design
const DESIGN_RATES = {
  amountPerKm: "0.65",
  breakfast: "26.50",
  lunch: "26.50",
  dinner: "36.50",
  breakfastLunch: "38.25",
  breakfastDinner: "48.25",
  lunchDinner: "48.25",
  breakfastLunchDinner: "65.75",
  incidental: "15.00",
};

//a different rate for every meal, so a quantity multiplied by the wrong rate shows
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

const HELICOPTER_ERROR = "Select Yes or No for air travel by helicopter.";
const AIR_ERROR = "Air travel must be from $0.00 to $99,999.99.";
const KM_ERROR = "Number of kilometres must be from 0.00 to 999.99.";
const FERRY_ERROR = "Ferry cost must be from $0.00 to $999.99.";
const HOTEL_NIGHTS_ERROR = "Hotel nights must be a whole number from 0 to 99.";
const HOTEL_COST_ERROR = "Hotel cost per night must be from $0.00 to $999.99.";
const RATES_ERROR =
  "The reimbursement rates could not be loaded, so this page cannot be continued. Try again later.";
//one message per row: the failing parts of a row are joined with " and "
const ITEM_DESCRIPTION = "description is required";
const ITEM_AMOUNT_REQUIRED = "amount is required";
const ITEM_AMOUNT_RANGE = "amount must be from $0.00 to $999.99";
const NIGHTS = "nights must be a whole number from 1 to 99";
const COST = "cost per night must be from $1.00 to $999.99";
const itemError = (n, ...parts) => `Additional item ${n}: ${parts.join(" and ")}.`;
const itemDescriptionError = (n) => itemError(n, ITEM_DESCRIPTION);
const itemAmountError = (n) => itemError(n, ITEM_AMOUNT_RANGE);
const itemAmountRequiredError = (n) => itemError(n, ITEM_AMOUNT_REQUIRED);
const accommodationError = (n, ...parts) =>
  `Additional accommodation ${n}: ${parts.join(" and ")}.`;
const accommodationNightsError = (n) => accommodationError(n, NIGHTS);
const accommodationCostError = (n) => accommodationError(n, COST);
const mealError = (label) => `${label} must be a whole number from 0 to 99.`;

const MEALS = [
  { key: "breakfast", label: "Breakfast", rate: "1.10" },
  { key: "lunch", label: "Lunch", rate: "2.20" },
  { key: "dinner", label: "Dinner", rate: "3.30" },
  { key: "breakfastLunch", label: "Breakfast and lunch", rate: "4.40" },
  { key: "breakfastDinner", label: "Breakfast and dinner", rate: "5.50" },
  { key: "lunchDinner", label: "Lunch and dinner", rate: "6.60" },
  { key: "breakfastLunchDinner", label: "Breakfast, lunch and dinner", rate: "7.70" },
];

describe("NITAOP ReimbursementClaims.vue", () => {
  let wrappers = [];
  let wrapper = null;
  let pushSpy = null;
  let ratesSpy = null;
  let store = null;

  const mountPage = async () => {
    wrapper = mount(Page, {
      attachTo: document.body,
      global: {
        plugins: [router],
      },
    });
    wrappers.push(wrapper);
    await flushPromises();
    return wrapper;
  };
  //a new visit to the site: the page is gone, the stored rates are gone, and the rates endpoint is asked afresh
  const startNewVisit = () => {
    wrapper.unmount();
    store.rates = null;
    ratesSpy.mockClear();
  };
  //mount again with the rates endpoint answering payload
  const remountWith = async (payload) => {
    startNewVisit();
    ratesSpy.mockResolvedValue({ data: payload });
    await mountPage();
  };
  const value = (selector) => wrapper.find(selector).element.value;
  const claims = () => store.formFields.claims;
  const answerHelicopter = async (answer = "No") => {
    await wrapper.find(`#helicopter-${answer.toLowerCase()}`).setValue();
  };
  const setClaim = (field, fieldValue) => store.updateFormField("claims", field, fieldValue);
  const addItems = async (count) => {
    for (let n = 0; n < count; n++) {
      await wrapper.find('[data-cy="add-additional-item"]').trigger("click");
    }
  };
  const addAccommodations = async (count) => {
    for (let n = 0; n < count; n++) {
      await wrapper.find('[data-cy="add-accommodation"]').trigger("click");
    }
  };
  const fillItem = async (i, description, amount) => {
    await blurValue(wrapper, `#additional-item-description-${i}`, description);
    await blurValue(wrapper, `#additional-item-amount-${i}`, amount);
  };
  const fillAccommodation = async (i, nights, cost) => {
    await blurValue(wrapper, `#accommodation-nights-${i}`, nights);
    await blurValue(wrapper, `#accommodation-cost-${i}`, cost);
  };
  const remove = async (selector) => {
    await wrapper.find(selector).trigger("click");
  };

  beforeEach(async () => {
    router.push(routes.NITAOP_STEP_3.path);
    await router.isReady();
    setActivePinia(createPinia());
    store = useNitaopStore();
    ratesSpy = vi
      .spyOn(apiService, "getNitaopRates")
      .mockResolvedValue({ data: ratesPayload({ ...DESIGN_RATES }) });
    pushSpy = vi.spyOn(router, "push").mockResolvedValue();
    scrollSpy.mockClear();
    await mountPage();
  });

  afterEach(() => {
    pushSpy.mockRestore();
    ratesSpy.mockRestore();
    wrappers.forEach((w) => w.unmount());
    wrappers = [];
  });

  it("asks for the rates with the captcha token from the start of the visit", async () => {
    startNewVisit();
    useCaptchaStore().captchaToken = "token123";
    await mountPage();

    expect(ratesSpy).toHaveBeenCalledWith("token123");
  });

  describe("AC1 helicopter", () => {
    it("shows the required error on Continue with no answer", async () => {
      expect(claims().isHelicopter).toBe("");
      expect(errorTexts(wrapper)).toEqual([]);

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([HELICOPTER_ERROR]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it.each(["Yes", "No"])("stores %s and clears the error", async (answer) => {
      await clickContinue(wrapper);
      expect(errorTexts(wrapper)).toEqual([HELICOPTER_ERROR]);

      await answerHelicopter(answer);

      expect(claims().isHelicopter).toBe(answer);
      expect(errorTexts(wrapper)).toEqual([]);
    });

    it("names the radio group with the question", () => {
      const fieldset = wrapper.find("#helicopter-yes").element.closest("fieldset");
      expect(fieldset.querySelector("legend").textContent.trim()).toBe(
        "Is this air travel by helicopter?"
      );
      expect(wrapper.find("#helicopter-yes + label").text()).toBe("Yes");
      expect(wrapper.find("#helicopter-no + label").text()).toBe("No");
    });
  });

  describe("AC2 amounts", () => {
    it("starts air travel, kilometres and ferry cost at 0.00 and accepts them unchanged", async () => {
      expect(value("#air-travel")).toBe("0.00");
      expect(value("#kilometres")).toBe("0.00");
      expect(value("#ferry-cost")).toBe("0.00");

      await answerHelicopter();
      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([]);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    });

    //values typed into the input and then blurred; the currency inputs add the cents
    it.each([
      ["air travel", "airTravel", "#air-travel", "0", "0.00", null],
      ["air travel", "airTravel", "#air-travel", "99999.99", "99999.99", null],
      ["air travel", "airTravel", "#air-travel", "100000", "100000.00", AIR_ERROR],
      ["air travel", "airTravel", "#air-travel", "99999.9", "99999.90", null],
      ["air travel", "airTravel", "#air-travel", "", "", AIR_ERROR],
      ["air travel", "airTravel", "#air-travel", "-5", "-5.00", AIR_ERROR],
      ["ferry cost", "ferryCost", "#ferry-cost", "999.99", "999.99", null],
      ["ferry cost", "ferryCost", "#ferry-cost", "1000", "1000.00", FERRY_ERROR],
      ["ferry cost", "ferryCost", "#ferry-cost", "", "", FERRY_ERROR],
      ["ferry cost", "ferryCost", "#ferry-cost", "-5", "-5.00", FERRY_ERROR],
      ["hotel cost", "hotelCostPerNight", "#hotel-cost-per-night", "999.99", "999.99", null],
      [
        "hotel cost",
        "hotelCostPerNight",
        "#hotel-cost-per-night",
        "1000",
        "1000.00",
        HOTEL_COST_ERROR,
      ],
      ["hotel cost", "hotelCostPerNight", "#hotel-cost-per-night", "", "", HOTEL_COST_ERROR],
      ["hotel cost", "hotelCostPerNight", "#hotel-cost-per-night", "-5", "-5.00", HOTEL_COST_ERROR],
    ])(
      "%s (%s, %s): typing '%s' is stored as '%s'",
      async (_label, field, selector, typed, stored, error) => {
        await blurValue(wrapper, selector, typed);

        expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
        expect(claims()[field]).toBe(stored);
      }
    );

    //values the inputs refuse to type or that exceed maxlength, written to the store directly
    it.each([
      ["air travel", "airTravel", AIR_ERROR],
      ["kilometres", "kilometres", KM_ERROR],
      ["ferry cost", "ferryCost", FERRY_ERROR],
      ["hotel cost per night", "hotelCostPerNight", HOTEL_COST_ERROR],
    ])("%s: Continue blocks malformed stored values", async (_label, field, error) => {
      await answerHelicopter();
      for (const bad of ["1.2.3", "abc", "1,234.50", "1e3", " 5", "5.", ".", "-5", "5.123", ""]) {
        setClaim(field, bad);
        await clickContinue(wrapper);

        expect(errorTexts(wrapper), `${field} = ${JSON.stringify(bad)}`).toEqual([error]);
      }
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it("refuses typed 1.2.3 and keeps the previous valid amount", async () => {
      await blurValue(wrapper, "#air-travel", "12.50");
      await wrapper.find("#air-travel").setValue("1.2.3");

      expect(claims().airTravel).toBe("12.50");
      expect(value("#air-travel")).toBe("12.50");
    });

    it.each([
      ["0.00", null],
      ["999.99", null],
      ["5", null],
      ["1000", KM_ERROR],
      ["1000.0", KM_ERROR],
      ["999.995", KM_ERROR],
      ["", KM_ERROR],
      ["-5", KM_ERROR],
      ["5.", KM_ERROR],
      [".", KM_ERROR],
      ["1.2.3", KM_ERROR],
      ["abc", KM_ERROR],
    ])("kilometres: %j", async (typed, error) => {
      await blurValue(wrapper, "#kilometres", typed);

      expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
    });

    it("limits what can be typed with maxlength", () => {
      const maxlengths = [
        ["#kilometres", "6"],
        ["#hotel-nights", "2"],
        ["#note", "254"],
        ...MEALS.map(({ key }) => [`#meal-${key}`, "2"]),
      ];
      for (const [selector, maxlength] of maxlengths) {
        expect(wrapper.find(selector).attributes("maxlength"), selector).toBe(maxlength);
      }
    });
  });

  describe("AC3 personal vehicle", () => {
    it("shows kilometres times the amount per km and the rate in the label", async () => {
      expect(wrapper.find(".claim-unit").text()).toBe("X $0.65 (includes cost of gas)");
      expect(value("#personal-vehicle-amount")).toBe("0.00");

      await blurValue(wrapper, "#kilometres", "24");
      expect(value("#personal-vehicle-amount")).toBe("15.60");

      await blurValue(wrapper, "#kilometres", "10.5");
      expect(value("#personal-vehicle-amount")).toBe("6.83");
    });

    it("keeps the amount readonly", () => {
      expect(wrapper.find("#personal-vehicle-amount").attributes("readonly")).toBeDefined();
    });

    it("uses the configured rate and not the design rate", async () => {
      await remountWith(ratesPayload({ ...DESIGN_RATES, amountPerKm: "0.70" }));

      await blurValue(wrapper, "#kilometres", "10");

      expect(wrapper.find(".claim-unit").text()).toBe("X $0.70 (includes cost of gas)");
      expect(value("#personal-vehicle-amount")).toBe("7.00");
    });
  });

  describe("money", () => {
    const mountWithKmRate = async (rate) => {
      await remountWith(ratesPayload({ ...DESIGN_RATES, amountPerKm: rate }));
    };

    //0.10 km x $0.05 = 0.5 cents, 0.09 km x $0.05 = 0.45 cents
    it.each([
      ["0.10", "0.05", "0.01"],
      ["0.09", "0.05", "0.00"],
      ["0.30", "0.05", "0.02"],
      ["0.29", "0.05", "0.01"],
    ])("rounds %s km x $%s half up to %s", async (km, rate, expected) => {
      await mountWithKmRate(rate);

      await blurValue(wrapper, "#kilometres", km);

      expect(value("#personal-vehicle-amount")).toBe(expected);
    });

    //0.05 x 0.70 is 3.5 cents; floating point multiplication gives 0.035 * 100 = 3.4999999999999996
    it.each([
      ["0.05", "0.70", "0.04"],
      ["0.02", "7.25", "0.15"],
      ["0.01", "1.50", "0.02"],
    ])("computes %s km x $%s as exactly %s", async (km, rate, expected) => {
      await mountWithKmRate(rate);

      await blurValue(wrapper, "#kilometres", km);

      expect(value("#personal-vehicle-amount")).toBe(expected);
    });

    it("shows the largest amounts with a thousands separator", async () => {
      await blurValue(wrapper, "#hotel-nights", "99");
      await blurValue(wrapper, "#hotel-cost-per-night", "999.99");

      expect(value("#hotel-total")).toBe("98,999.01");
    });

    it("treats an invalid factor as 0.00", async () => {
      await blurValue(wrapper, "#hotel-nights", "2");
      await blurValue(wrapper, "#hotel-cost-per-night", "-5");

      expect(value("#hotel-total")).toBe("0.00");
    });
  });

  describe("AC4 additional items", () => {
    const rows = () => wrapper.findAll('[id^="additional-item-description-"]').length;
    const add = () => wrapper.find('[data-cy="add-additional-item"]');

    it("shows no row and the Add row button at the start", () => {
      expect(rows()).toBe(0);
      expect(add().text()).toBe("Add row");
    });

    it("adds an empty row with Add row", async () => {
      await addItems(1);

      expect(rows()).toBe(1);
      expect(value("#additional-item-description-0")).toBe("");
      expect(value("#additional-item-amount-0")).toBe("");
      expect(wrapper.find('[data-cy="delete-additional-item-0"]').text()).toBe("Delete");
    });

    it("hides Add row at 8 rows and shows it at 7", async () => {
      await addItems(7);
      expect(rows()).toBe(7);
      expect(add().exists()).toBe(true);

      await addItems(1);
      expect(rows()).toBe(8);
      expect(add().exists()).toBe(false);

      await remove('[data-cy="delete-additional-item-7"]');
      expect(rows()).toBe(7);
      expect(add().exists()).toBe(true);
    });

    it("never stores a ninth row", () => {
      for (let n = 0; n < 9; n++) {
        store.addAdditionalItem();
      }

      expect(claims().additionalItems.length).toBe(8);
    });

    it("requires a description and an amount in each row", async () => {
      await answerHelicopter();
      await addItems(1);

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([itemError(1, ITEM_DESCRIPTION, ITEM_AMOUNT_REQUIRED)]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it.each([
      ["a missing description", "", "10", [ITEM_DESCRIPTION]],
      ["an empty amount", "Parking", "", [ITEM_AMOUNT_REQUIRED]],
      ["an amount out of range", "Parking", "1000", [ITEM_AMOUNT_RANGE]],
      [
        "a missing description and an empty amount",
        "",
        "",
        [ITEM_DESCRIPTION, ITEM_AMOUNT_REQUIRED],
      ],
      [
        "a missing description and an amount out of range",
        "",
        "1000",
        [ITEM_DESCRIPTION, ITEM_AMOUNT_RANGE],
      ],
    ])("shows one message for the row with %s", async (_label, description, amount, parts) => {
      await addItems(1);

      await fillItem(0, description, amount);

      expect(errorTexts(wrapper)).toEqual([itemError(1, ...parts)]);
    });

    it("shows one message for each row that has errors", async () => {
      await addItems(3);
      await fillItem(0, "", "");
      await fillItem(1, "Taxi", "15");
      await fillItem(2, "", "1000");

      expect(errorTexts(wrapper)).toEqual([
        itemError(1, ITEM_DESCRIPTION, ITEM_AMOUNT_REQUIRED),
        itemError(3, ITEM_DESCRIPTION, ITEM_AMOUNT_RANGE),
      ]);
    });

    it.each([
      ["1 row", 1, 0],
      ["8 rows", 8, 3],
    ])("moves focus to Add row after Delete with %s", async (_label, count, index) => {
      await addItems(count);
      expect(add().exists()).toBe(count < 8);
      const deleteButton = wrapper.find(`[data-cy="delete-additional-item-${index}"]`).element;
      deleteButton.focus();
      expect(document.activeElement).toBe(deleteButton);

      await remove(`[data-cy="delete-additional-item-${index}"]`);

      expect(rows()).toBe(count - 1);
      expect(add().exists()).toBe(true);
      expect(document.activeElement).toBe(add().element);
    });

    it("limits the description to 100 characters", () => {
      return addItems(1).then(() => {
        expect(wrapper.find("#additional-item-description-0").attributes("maxlength")).toBe("100");
      });
    });

    it.each([
      ["0", "0.00", null],
      ["999.99", "999.99", null],
      ["1000", "1000.00", itemAmountError(1)],
      ["", "", itemAmountRequiredError(1)],
      ["-5", "-5.00", itemAmountError(1)],
    ])("amount: typing %j is stored as %j", async (typed, stored, error) => {
      await addItems(1);
      await blurValue(wrapper, "#additional-item-description-0", "Parking");

      await blurValue(wrapper, "#additional-item-amount-0", typed);

      expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
      expect(claims().additionalItems[0].amount).toBe(stored);
    });

    it("blocks Continue for malformed stored amounts and a blank description", async () => {
      await answerHelicopter();
      await addItems(1);
      store.updateAdditionalItem(0, "description", "Parking");
      for (const bad of ["1.2.3", "abc", "1,234.50", "5.", ".", "5.123"]) {
        store.updateAdditionalItem(0, "amount", bad);
        await clickContinue(wrapper);

        expect(errorTexts(wrapper), JSON.stringify(bad)).toEqual([itemAmountError(1)]);
      }
      store.updateAdditionalItem(0, "amount", "1.00");
      store.updateAdditionalItem(0, "description", "");
      await clickContinue(wrapper);
      expect(errorTexts(wrapper)).toEqual([itemDescriptionError(1)]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it("deletes a middle row and the rows below keep their own values", async () => {
      await addItems(3);
      await fillItem(0, "Alpha", "10");
      await fillItem(1, "Bravo", "20");
      await fillItem(2, "Charlie", "30");

      await remove('[data-cy="delete-additional-item-1"]');

      expect(rows()).toBe(2);
      expect(value("#additional-item-description-0")).toBe("Alpha");
      expect(value("#additional-item-amount-0")).toBe("10.00");
      expect(value("#additional-item-description-1")).toBe("Charlie");
      expect(value("#additional-item-amount-1")).toBe("30.00");
      expect(claims().additionalItems.map((i) => i.description)).toEqual(["Alpha", "Charlie"]);
    });

    it("keeps a row's error with that row when a row above is deleted", async () => {
      await addItems(3);
      store.updateAdditionalItem(0, "description", "Alpha");
      store.updateAdditionalItem(0, "amount", "10.00");
      store.updateAdditionalItem(1, "description", "Bravo");
      store.updateAdditionalItem(1, "amount", "20.00");
      await blurValue(wrapper, "#additional-item-description-2", "");
      await blurValue(wrapper, "#additional-item-amount-2", "1000");
      expect(errorTexts(wrapper)).toEqual([itemError(3, ITEM_DESCRIPTION, ITEM_AMOUNT_RANGE)]);

      await remove('[data-cy="delete-additional-item-1"]');

      expect(errorTexts(wrapper)).toEqual([itemError(2, ITEM_DESCRIPTION, ITEM_AMOUNT_RANGE)]);
      expect(value("#additional-item-amount-1")).toBe("1,000.00");
    });

    it("does not pass a deleted row's error on to the row that takes its place", async () => {
      await addItems(2);
      await blurValue(wrapper, "#additional-item-description-0", "");
      await fillItem(1, "Bravo", "20");
      expect(errorTexts(wrapper)).toEqual([itemDescriptionError(1)]);

      await remove('[data-cy="delete-additional-item-0"]');

      expect(errorTexts(wrapper)).toEqual([]);
      expect(value("#additional-item-description-0")).toBe("Bravo");
      expect(value("#additional-item-amount-0")).toBe("20.00");
    });

    it("names each input and the Delete button by its row", async () => {
      await addItems(2);

      expect(wrapper.find('label[for="additional-item-description-1"]').text()).toBe(
        "Additional item 2 description"
      );
      expect(wrapper.find('label[for="additional-item-amount-1"]').text()).toBe(
        "Additional item 2 amount"
      );
      expect(wrapper.find('[data-cy="delete-additional-item-1"]').attributes("aria-label")).toBe(
        "Delete additional item 2"
      );
    });
  });

  describe("AC5 hotel", () => {
    it("starts at 0 nights and 0.00 with a total of 0.00", () => {
      expect(value("#hotel-nights")).toBe("0");
      expect(value("#hotel-cost-per-night")).toBe("0.00");
      expect(value("#hotel-total")).toBe("0.00");
      expect(wrapper.find("#hotel-total").attributes("readonly")).toBeDefined();
    });

    it("shows nights times cost and updates on every change", async () => {
      await blurValue(wrapper, "#hotel-nights", "2");
      await blurValue(wrapper, "#hotel-cost-per-night", "120");
      expect(value("#hotel-total")).toBe("240.00");

      await blurValue(wrapper, "#hotel-nights", "3");
      expect(value("#hotel-total")).toBe("360.00");

      await blurValue(wrapper, "#hotel-cost-per-night", "0.10");
      expect(value("#hotel-total")).toBe("0.30");
    });

    it.each([
      ["0", null],
      ["99", null],
      ["", HOTEL_NIGHTS_ERROR],
    ])("nights: typing %j", async (typed, error) => {
      await blurValue(wrapper, "#hotel-nights", typed);

      expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
    });

    //maxlength is 2, so 100 cannot be typed; the others are stored directly
    it.each(["100", "-1", "1.5", "abc", "1e1", " 5", ""])(
      "nights: Continue blocks the stored value %j",
      async (bad) => {
        await answerHelicopter();
        setClaim("hotelNights", bad);

        await clickContinue(wrapper);

        expect(errorTexts(wrapper)).toEqual([HOTEL_NIGHTS_ERROR]);
        expect(pushSpy).not.toHaveBeenCalled();
      }
    );
  });

  describe("AC6 additional accommodations", () => {
    const rows = () => wrapper.findAll('[id^="accommodation-nights-"]').length;
    const add = () => wrapper.find('[data-cy="add-accommodation"]');

    it("shows no row and the Add accommodation button at the start", () => {
      expect(rows()).toBe(0);
      expect(add().text()).toBe("Add accommodation");
    });

    it("adds a row with 1 night, $1.00 and a total of 1.00", async () => {
      await addAccommodations(1);

      expect(rows()).toBe(1);
      expect(value("#accommodation-nights-0")).toBe("1");
      expect(value("#accommodation-cost-0")).toBe("1.00");
      expect(value("#accommodation-total-0")).toBe("1.00");
      expect(wrapper.find("#accommodation-total-0").attributes("readonly")).toBeDefined();
      expect(wrapper.find('[data-cy="delete-accommodation-0"]').text()).toBe("Delete");
    });

    it("hides Add accommodation at 8 rows and shows it at 7", async () => {
      await addAccommodations(7);
      expect(add().exists()).toBe(true);

      await addAccommodations(1);
      expect(rows()).toBe(8);
      expect(add().exists()).toBe(false);

      await remove('[data-cy="delete-accommodation-7"]');
      expect(rows()).toBe(7);
      expect(add().exists()).toBe(true);
    });

    it("never stores a ninth row", () => {
      for (let n = 0; n < 9; n++) {
        store.addAccommodation();
      }

      expect(claims().accommodations.length).toBe(8);
    });

    it("shows the total of the row, updating as either input changes", async () => {
      await addAccommodations(2);

      await fillAccommodation(0, "2", "120.50");
      await fillAccommodation(1, "3", "10");
      expect(value("#accommodation-total-0")).toBe("241.00");
      expect(value("#accommodation-total-1")).toBe("30.00");

      await blurValue(wrapper, "#accommodation-nights-1", "99");
      await blurValue(wrapper, "#accommodation-cost-1", "999.99");
      expect(value("#accommodation-total-1")).toBe("98,999.01");
      expect(value("#accommodation-total-0")).toBe("241.00");
    });

    it.each([
      ["1", null],
      ["99", null],
      ["0", accommodationNightsError(1)],
      ["", accommodationNightsError(1)],
    ])("nights: typing %j", async (typed, error) => {
      await addAccommodations(1);

      await blurValue(wrapper, "#accommodation-nights-0", typed);

      expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
    });

    //maxlength is 2, so 100 cannot be typed
    it.each(["100", "0", "-1", "1.5", "abc", ""])(
      "nights: Continue blocks the stored value %j",
      async (bad) => {
        await answerHelicopter();
        await addAccommodations(1);
        store.updateAccommodation(0, "nights", bad);

        await clickContinue(wrapper);

        expect(errorTexts(wrapper)).toEqual([accommodationNightsError(1)]);
        expect(pushSpy).not.toHaveBeenCalled();
      }
    );

    it.each([
      ["1", "1.00", null],
      ["1.00", "1.00", null],
      ["0.99", "0.99", accommodationCostError(1)],
      ["0", "0.00", accommodationCostError(1)],
      ["999.99", "999.99", null],
      ["1000", "1000.00", accommodationCostError(1)],
      ["", "", accommodationCostError(1)],
      ["-5", "-5.00", accommodationCostError(1)],
    ])("cost per night: typing %j is stored as %j", async (typed, stored, error) => {
      await addAccommodations(1);

      await blurValue(wrapper, "#accommodation-cost-0", typed);

      expect(errorTexts(wrapper)).toEqual(error ? [error] : []);
      expect(claims().accommodations[0].costPerNight).toBe(stored);
    });

    it("cost per night: Continue blocks malformed stored values", async () => {
      await answerHelicopter();
      await addAccommodations(1);
      for (const bad of ["1.2.3", "abc", "1,234.50", "5.", ".", "5.123", "0.999"]) {
        store.updateAccommodation(0, "costPerNight", bad);
        await clickContinue(wrapper);

        expect(errorTexts(wrapper), JSON.stringify(bad)).toEqual([accommodationCostError(1)]);
      }
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it.each([
      ["nights out of range", "0", "10", [NIGHTS]],
      ["a cost out of range", "2", "0.50", [COST]],
      ["nights and a cost out of range", "0", "0.50", [NIGHTS, COST]],
      ["empty nights and an empty cost", "", "", [NIGHTS, COST]],
    ])("shows one message for the row with %s", async (_label, nights, cost, parts) => {
      await addAccommodations(1);

      await fillAccommodation(0, nights, cost);

      expect(errorTexts(wrapper)).toEqual([accommodationError(1, ...parts)]);
    });

    it("shows one message for each row that has errors", async () => {
      await addAccommodations(3);
      await fillAccommodation(0, "0", "0.50");
      await fillAccommodation(1, "2", "20");
      await fillAccommodation(2, "100", "20");

      expect(errorTexts(wrapper)).toEqual([
        accommodationError(1, NIGHTS, COST),
        accommodationError(3, NIGHTS),
      ]);
    });

    it.each([
      ["1 row", 1, 0],
      ["8 rows", 8, 3],
    ])("moves focus to Add accommodation after Delete with %s", async (_label, count, index) => {
      await addAccommodations(count);
      expect(add().exists()).toBe(count < 8);
      const deleteButton = wrapper.find(`[data-cy="delete-accommodation-${index}"]`).element;
      deleteButton.focus();
      expect(document.activeElement).toBe(deleteButton);

      await remove(`[data-cy="delete-accommodation-${index}"]`);

      expect(rows()).toBe(count - 1);
      expect(add().exists()).toBe(true);
      expect(document.activeElement).toBe(add().element);
    });

    it("deletes a middle row and the rows below keep their own values", async () => {
      await addAccommodations(3);
      await fillAccommodation(0, "2", "100");
      await fillAccommodation(1, "3", "200");
      await fillAccommodation(2, "4", "300");

      await remove('[data-cy="delete-accommodation-1"]');

      expect(rows()).toBe(2);
      expect(value("#accommodation-nights-0")).toBe("2");
      expect(value("#accommodation-cost-0")).toBe("100.00");
      expect(value("#accommodation-total-0")).toBe("200.00");
      expect(value("#accommodation-nights-1")).toBe("4");
      expect(value("#accommodation-cost-1")).toBe("300.00");
      expect(value("#accommodation-total-1")).toBe("1,200.00");
    });

    it("keeps a row's error with that row when a row above is deleted", async () => {
      await addAccommodations(3);
      await blurValue(wrapper, "#accommodation-nights-2", "0");
      await blurValue(wrapper, "#accommodation-cost-2", "0.50");
      expect(errorTexts(wrapper)).toEqual([accommodationError(3, NIGHTS, COST)]);

      await remove('[data-cy="delete-accommodation-0"]');

      expect(errorTexts(wrapper)).toEqual([accommodationError(2, NIGHTS, COST)]);
      expect(value("#accommodation-nights-1")).toBe("0");
      expect(value("#accommodation-cost-1")).toBe("0.50");
    });

    it("does not pass a deleted row's error on to the row that takes its place", async () => {
      await addAccommodations(2);
      await blurValue(wrapper, "#accommodation-nights-0", "0");
      await fillAccommodation(1, "5", "50");
      expect(errorTexts(wrapper)).toEqual([accommodationNightsError(1)]);

      await remove('[data-cy="delete-accommodation-0"]');

      expect(errorTexts(wrapper)).toEqual([]);
      expect(value("#accommodation-nights-0")).toBe("5");
      expect(value("#accommodation-cost-0")).toBe("50.00");
    });

    it("names each input and the Delete button by its row", async () => {
      await addAccommodations(2);

      expect(wrapper.find('label[for="accommodation-nights-1"]').text()).toBe(
        "Additional accommodation 2 nights"
      );
      expect(wrapper.find('label[for="accommodation-cost-1"]').text()).toBe(
        "Additional accommodation 2 cost per night"
      );
      expect(wrapper.find('label[for="accommodation-total-1"]').text()).toBe(
        "Additional accommodation 2 total"
      );
      expect(wrapper.find('[data-cy="delete-accommodation-1"]').attributes("aria-label")).toBe(
        "Delete additional accommodation 2"
      );
    });
  });

  describe("AC7 meals", () => {
    beforeEach(async () => {
      await remountWith(ratesPayload({ ...DISTINCT_RATES }));
    });

    it("lists the seven meals in order with their rates", () => {
      const labels = MEALS.map(({ key }) => wrapper.find(`label[for="meal-${key}"]`).text());
      expect(labels).toEqual(MEALS.map(({ label }) => label));
      expect(wrapper.findAll(".claim-unit").map((e) => e.text())).toEqual([
        "X $0.99 (includes cost of gas)",
        "nights X",
        "/ per night",
        "$1.10 X",
        "$2.20 X",
        "$3.30 X",
        "$4.40 X",
        "$5.50 X",
        "$6.60 X",
        "$7.70 X",
        "$8.80",
      ]);
    });

    it.each(MEALS)("$label: starts at 0 and shows quantity times its own rate", async (meal) => {
      expect(value(`#meal-${meal.key}`)).toBe("0");
      expect(value(`#meal-${meal.key}-amount`)).toBe("0.00");

      await blurValue(wrapper, `#meal-${meal.key}`, "3");

      const expected = String(Math.round(3 * Number(meal.rate) * 100)).replace(/(\d\d)$/, ".$1");
      expect(value(`#meal-${meal.key}-amount`)).toBe(expected);
      for (const other of MEALS.filter(({ key }) => key !== meal.key)) {
        expect(value(`#meal-${other.key}-amount`), other.key).toBe("0.00");
      }
      expect(wrapper.find(`#meal-${meal.key}-amount`).attributes("readonly")).toBeDefined();
    });

    it("shows 99 of the dearest meal as 762.30", async () => {
      await blurValue(wrapper, "#meal-breakfastLunchDinner", "99");

      expect(value("#meal-breakfastLunchDinner-amount")).toBe("762.30");
    });

    it.each(MEALS)("$label: boundary pairs", async (meal) => {
      const selector = `#meal-${meal.key}`;
      await blurValue(wrapper, selector, "99");
      expect(errorTexts(wrapper)).toEqual([]);

      await blurValue(wrapper, selector, "");
      expect(errorTexts(wrapper)).toEqual([mealError(meal.label)]);
      await blurValue(wrapper, selector, "0");
      expect(errorTexts(wrapper)).toEqual([]);

      //maxlength is 2, so 100 cannot be typed; stored directly
      await answerHelicopter();
      for (const bad of ["100", "-1", "1.5", "abc", "1e1"]) {
        setClaim(meal.key, bad);
        await clickContinue(wrapper);

        expect(errorTexts(wrapper), `${meal.key} = ${bad}`).toEqual([mealError(meal.label)]);
      }
      expect(pushSpy).not.toHaveBeenCalled();
    });
  });

  describe("AC8 incidentals", () => {
    const yes = () => wrapper.find("#incidentals-only-yes");
    const no = () => wrapper.find("#incidentals-only-no");

    it("defaults to No with an amount of 0.00 and shows the rate", () => {
      expect(claims().incidentalsOnly).toBe("No");
      expect(no().element.checked).toBe(true);
      expect(yes().element.checked).toBe(false);
      expect(value("#incidental-amount")).toBe("0.00");
      expect(wrapper.findAll(".claim-unit").at(-1).text()).toBe("$15.00");
      expect(wrapper.find("#incidental-amount").attributes("readonly")).toBeDefined();
    });

    it("names the radio group with the Incidentals label", () => {
      const fieldset = yes().element.closest("fieldset");
      const labelledBy = fieldset.getAttribute("aria-labelledby");
      expect(labelledBy).toBe("incidentals-label");
      expect(wrapper.find(`#${labelledBy}`).text()).toBe("Incidentals (only if no meals)");
    });

    it("shows the incidental rate when Yes is selected and 0.00 when No is selected again", async () => {
      await yes().setValue();
      expect(claims().incidentalsOnly).toBe("Yes");
      expect(value("#incidental-amount")).toBe("15.00");

      await no().setValue();
      expect(claims().incidentalsOnly).toBe("No");
      expect(value("#incidental-amount")).toBe("0.00");
    });

    it.each(MEALS)("is disabled while $label is above zero", async (meal) => {
      await blurValue(wrapper, `#meal-${meal.key}`, "1");

      expect(yes().element.disabled).toBe(true);
      expect(no().element.disabled).toBe(true);
      await yes().setValue();
      expect(claims().incidentalsOnly).toBe("No");
      expect(value("#incidental-amount")).toBe("0.00");
    });

    it("switches Yes back to No, resets the amount and re-enables the radios when meals return to 0", async () => {
      await yes().setValue();
      expect(value("#incidental-amount")).toBe("15.00");

      await blurValue(wrapper, "#meal-lunch", "2");

      expect(claims().incidentalsOnly).toBe("No");
      expect(no().element.checked).toBe(true);
      expect(yes().element.checked).toBe(false);
      expect(value("#incidental-amount")).toBe("0.00");
      expect(yes().element.disabled).toBe(true);

      await blurValue(wrapper, "#meal-lunch", "0");

      expect(yes().element.disabled).toBe(false);
      expect(no().element.disabled).toBe(false);
      expect(claims().incidentalsOnly).toBe("No");
      expect(value("#incidental-amount")).toBe("0.00");

      await yes().setValue();
      expect(value("#incidental-amount")).toBe("15.00");
    });

    it("stays disabled while any one of several meals is above zero", async () => {
      await blurValue(wrapper, "#meal-lunch", "2");
      await blurValue(wrapper, "#meal-dinner", "1");
      await blurValue(wrapper, "#meal-lunch", "0");

      expect(yes().element.disabled).toBe(true);

      await blurValue(wrapper, "#meal-dinner", "0");

      expect(yes().element.disabled).toBe(false);
    });

    it("keeps Yes when meals change between zero values", async () => {
      await yes().setValue();

      await blurValue(wrapper, "#meal-lunch", "");
      await blurValue(wrapper, "#meal-lunch", "0");

      expect(claims().incidentalsOnly).toBe("Yes");
      expect(value("#incidental-amount")).toBe("15.00");
    });
  });

  describe("AC9 rates from the endpoint", () => {
    const BAD_VALUES = ["", "abc", "-1", "1.234", "1,5"];
    const LIMITS = Object.keys(DESIGN_RATES).map((key) => [
      key,
      key === "amountPerKm" ? "9.99" : "999.99",
      key === "amountPerKm" ? "10.00" : "1000.00",
    ]);

    //the labels beside the inputs, in page order, for the rates in force
    const labelsFor = (overrides = {}) => {
      const rate = { ...DESIGN_RATES, ...overrides };
      return [
        `X $${rate.amountPerKm} (includes cost of gas)`,
        "nights X",
        "/ per night",
        `$${rate.breakfast} X`,
        `$${rate.lunch} X`,
        `$${rate.dinner} X`,
        `$${rate.breakfastLunch} X`,
        `$${rate.breakfastDinner} X`,
        `$${rate.lunchDinner} X`,
        `$${rate.breakfastLunchDinner} X`,
        `$${rate.incidental}`,
      ];
    };
    const unitLabels = () => wrapper.findAll(".claim-unit").map((e) => e.text());
    const ALL_ZERO = Object.fromEntries(Object.keys(DESIGN_RATES).map((key) => [key, "0.00"]));
    const expectNoError = async () => {
      await answerHelicopter();
      await clickContinue(wrapper);
      expect(errorTexts(wrapper)).toEqual([]);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    };
    const yes = () => wrapper.find("#incidentals-only-yes");
    const expectBlocked = async () => {
      await answerHelicopter();
      await clickContinue(wrapper);
      expect(errorTexts(wrapper)).toEqual([RATES_ERROR]);
      expect(pushSpy).not.toHaveBeenCalled();
    };

    it("asks the endpoint once when the rates are valid, and shows no error", () => {
      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(errorTexts(wrapper)).toEqual([]);
      expect(wrapper.findAll(".claim-unit").map((e) => e.text())).toEqual([
        "X $0.65 (includes cost of gas)",
        "nights X",
        "/ per night",
        "$26.50 X",
        "$26.50 X",
        "$36.50 X",
        "$38.25 X",
        "$48.25 X",
        "$48.25 X",
        "$65.75 X",
        "$15.00",
      ]);
    });

    it("accepts numbers from the endpoint", async () => {
      await remountWith(
        ratesPayload({
          ...DESIGN_RATES,
          amountPerKm: 0.7,
          lunch: 2.5,
          dinner: 3,
        })
      );

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(wrapper.findAll(".claim-unit").map((e) => e.text())).toEqual(
        expect.arrayContaining(["X $0.70 (includes cost of gas)", "$2.50 X", "$3.00 X"])
      );
    });

    it.each([" 1.50", "1.50 "])(
      "shows 0.00 for the padded text %j from the endpoint",
      async (padded) => {
        await remountWith(ratesPayload({ ...DESIGN_RATES, lunch: padded }));

        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(errorTexts(wrapper)).toEqual([]);
        expect(unitLabels()).toEqual(labelsFor({ lunch: "0.00" }));
      }
    );

    it("uses the values the endpoint returns", async () => {
      await remountWith(ratesPayload({ ...DISTINCT_RATES }));
      await yes().setValue();

      await blurValue(wrapper, "#kilometres", "10");
      expect(value("#personal-vehicle-amount")).toBe("9.90");
      expect(value("#incidental-amount")).toBe("8.80");
    });

    it("accepts a configured 0.00", async () => {
      await remountWith(
        ratesPayload(Object.fromEntries(Object.keys(DESIGN_RATES).map((key) => [key, "0.00"])))
      );

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(errorTexts(wrapper)).toEqual([]);
      await blurValue(wrapper, "#kilometres", "10");
      await blurValue(wrapper, "#meal-lunch", "5");
      expect(value("#personal-vehicle-amount")).toBe("0.00");
      expect(value("#meal-lunch-amount")).toBe("0.00");
      expect(wrapper.findAll(".claim-unit").at(-1).text()).toBe("$0.00");
    });

    describe.each(LIMITS)("%s", (key, max, over) => {
      it(`accepts ${max} and shows 0.00 for ${over}`, async () => {
        await remountWith(ratesPayload({ ...DESIGN_RATES, [key]: max }));
        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(errorTexts(wrapper)).toEqual([]);
        expect(unitLabels()).toEqual(labelsFor({ [key]: max }));

        await remountWith(ratesPayload({ ...DESIGN_RATES, [key]: over }));
        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(errorTexts(wrapper)).toEqual([]);
        expect(unitLabels()).toEqual(labelsFor({ [key]: "0.00" }));
      });

      it("shows 0.00 for the field when it is missing, and keeps the others", async () => {
        const rest = Object.fromEntries(Object.entries(DESIGN_RATES).filter(([k]) => k !== key));
        await remountWith(ratesPayload(rest));

        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(unitLabels()).toEqual(labelsFor({ [key]: "0.00" }));
        await expectNoError();
      });
    });

    //every field goes through the same check, so the malformed values need one field
    it.each(BAD_VALUES)("shows 0.00 when a value is %j, and keeps the others", async (bad) => {
      await remountWith(ratesPayload({ ...DESIGN_RATES, lunch: bad }));

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(unitLabels()).toEqual(labelsFor({ lunch: "0.00" }));
      await expectNoError();
    });

    it("shows 0.00 for every rate when every field is missing", async () => {
      await remountWith(ratesPayload({}));

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(unitLabels()).toEqual(labelsFor(ALL_ZERO));
      await expectNoError();
    });

    //the middleware reports failure in returnCode, with or without a priceList
    it.each([[1], ["1"], [-1], [null], [""]])(
      "retries once and blocks Continue when returnCode is %j, even with valid rates",
      async (code) => {
        await remountWith(ratesPayload({ ...DESIGN_RATES }, code));

        expect(ratesSpy).toHaveBeenCalledTimes(2);
        await expectBlocked();
      }
    );

    it("blocks Continue when the response has no returnCode", async () => {
      await remountWith({ priceList: ratesPayload({ ...DESIGN_RATES }).priceList });

      expect(ratesSpy).toHaveBeenCalledTimes(2);
      await expectBlocked();
    });

    it("accepts returnCode 0 sent as a string", async () => {
      await remountWith(ratesPayload({ ...DISTINCT_RATES }, "0"));

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(errorTexts(wrapper)).toEqual([]);
      await blurValue(wrapper, "#meal-lunch", "3");
      expect(value("#meal-lunch-amount")).toBe("6.60");
    });

    it("shows 0.00 for every rate when the response has no priceList", async () => {
      await remountWith({ returnCode: 0 });

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(unitLabels()).toEqual(labelsFor(ALL_ZERO));
      await expectNoError();
    });

    //the response the middleware sends today: eight fields, no kilometrePrice
    it("shows 0.00 for the kilometre rate and the values for the other eight when the middleware sends only eight fields", async () => {
      await remountWith({
        returnCode: 0,
        priceList: {
          breakfastPrice: "26.50",
          lunchPrice: "26.50",
          dinnerPrice: "36.50",
          breakfastLunchPrice: "38.25",
          breakfastDinnerPrice: "48.25",
          lunchDinnerPrice: "48.25",
          breakfastLunchDinnerPrice: "65.75",
          incidentalsPrice: "15.00",
        },
      });

      expect(ratesSpy).toHaveBeenCalledTimes(1);
      expect(unitLabels()).toEqual(labelsFor({ amountPerKm: "0.00" }));
      await expectNoError();
    });

    it("blocks Continue when the endpoint sent no data", async () => {
      await remountWith(null);

      await expectBlocked();
    });

    it("blocks Continue when the endpoint answered with no body", async () => {
      startNewVisit();
      ratesSpy.mockResolvedValue(undefined);
      await mountPage();

      await expectBlocked();
    });

    it("retries once when the first response is a failure, and then shows the error", async () => {
      await remountWith(ratesPayload({ ...DESIGN_RATES }, 1));

      expect(ratesSpy).toHaveBeenCalledTimes(2);
      expect(errorTexts(wrapper)).toEqual([RATES_ERROR]);
    });

    it("recovers when the retry after a failure response is valid", async () => {
      startNewVisit();
      ratesSpy
        .mockResolvedValueOnce({ data: ratesPayload({ ...DESIGN_RATES }, 1) })
        .mockResolvedValueOnce({ data: ratesPayload({ ...DISTINCT_RATES }) });
      await mountPage();

      expect(ratesSpy).toHaveBeenCalledTimes(2);
      expect(errorTexts(wrapper)).toEqual([]);
      await blurValue(wrapper, "#meal-lunch", "3");
      expect(value("#meal-lunch-amount")).toBe("6.60");
      await answerHelicopter();
      await clickContinue(wrapper);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    });

    it("recovers when the retry after a rejection is valid", async () => {
      startNewVisit();
      ratesSpy
        .mockRejectedValueOnce(new Error("Network Error"))
        .mockResolvedValueOnce({ data: ratesPayload({ ...DISTINCT_RATES }) });
      await mountPage();

      expect(ratesSpy).toHaveBeenCalledTimes(2);
      expect(errorTexts(wrapper)).toEqual([]);
      await blurValue(wrapper, "#meal-lunch", "3");
      expect(value("#meal-lunch-amount")).toBe("6.60");
      await answerHelicopter();
      await clickContinue(wrapper);
      expect(pushSpy).toHaveBeenCalledTimes(1);
    });

    it("shows the error and blocks Continue when both attempts are rejected", async () => {
      startNewVisit();
      ratesSpy.mockRejectedValue(new Error("Network Error"));
      await mountPage();

      expect(ratesSpy).toHaveBeenCalledTimes(2);
      await expectBlocked();
    });

    describe("logging", () => {
      let logSpy = null;
      const events = () => logSpy.mock.calls.map(([, message]) => message.event);
      beforeEach(() => {
        logSpy = vi.spyOn(logService, "logError").mockResolvedValue();
      });
      afterEach(() => {
        logSpy.mockRestore();
      });

      it("logs nothing when every rate is valid", async () => {
        await remountWith(ratesPayload({ ...DESIGN_RATES }));

        expect(logSpy).not.toHaveBeenCalled();
      });

      it("logs the response fields shown as 0.00", async () => {
        const payload = ratesPayload({ ...DESIGN_RATES, lunch: "1000.00" });
        delete payload.priceList.kilometrePrice;
        await remountWith(payload);

        expect(events()).toEqual(["rates shown as 0.00 (getNtPrices missing or out of range)"]);
        expect(logSpy.mock.calls[0][1].fields).toEqual(["kilometrePrice", "lunchPrice"]);
      });

      it("logs each failed returnCode, with the response", async () => {
        await remountWith(ratesPayload({ ...DESIGN_RATES }, 1));

        expect(events()).toEqual([
          "rates failure (getNtPrices returnCode)",
          "rates failure (getNtPrices returnCode)",
        ]);
        expect(logSpy.mock.calls[0][1].response.returnCode).toBe(1);
      });

      it("logs each HTTP error, with its status", async () => {
        startNewVisit();
        ratesSpy.mockRejectedValue({ response: { status: 503 } });
        await mountPage();

        expect(events()).toEqual([
          "HTTP error (getNtPrices unexpected problem)",
          "HTTP error (getNtPrices unexpected problem)",
        ]);
        expect(logSpy.mock.calls[0][1].status).toBe(503);
      });
    });

    describe("rates kept in the store", () => {
      const labels = () => wrapper.findAll(".claim-unit").map((e) => e.text());
      //the page is opened again in the same visit: same pinia, rates kept
      const openAgain = async () => {
        wrapper.unmount();
        ratesSpy.mockClear();
        await mountPage();
      };

      it("makes no new request and shows the same labels when the page is opened again", async () => {
        const before = labels();
        await openAgain();

        expect(ratesSpy).not.toHaveBeenCalled();
        expect(labels()).toEqual(before);
        expect(labels()).toContain("$26.50 X");
      });

      it("shows no error and does not block Continue when rates come from the store", async () => {
        await openAgain();

        expect(errorTexts(wrapper)).toEqual([]);
        await answerHelicopter();
        await clickContinue(wrapper);
        expect(pushSpy).toHaveBeenCalledTimes(1);
      });

      it("keeps the first rates for the visit when the endpoint would now answer differently", async () => {
        const before = labels();
        ratesSpy.mockResolvedValue({ data: ratesPayload({ ...DISTINCT_RATES }) });
        await openAgain();

        expect(ratesSpy).not.toHaveBeenCalled();
        expect(labels()).toEqual(before);
        await blurValue(wrapper, "#meal-lunch", "3");
        expect(value("#meal-lunch-amount")).toBe("79.50");
      });

      it("asks the endpoint again after both attempts failed", async () => {
        startNewVisit();
        ratesSpy.mockRejectedValue(new Error("Network Error"));
        await mountPage();

        expect(ratesSpy).toHaveBeenCalledTimes(2);
        expect(store.rates).toBeNull();
        expect(errorTexts(wrapper)).toEqual([RATES_ERROR]);

        wrapper.unmount();
        ratesSpy.mockClear();
        ratesSpy.mockResolvedValue({ data: ratesPayload({ ...DESIGN_RATES }) });
        await mountPage();

        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(errorTexts(wrapper)).toEqual([]);
        expect(store.rates).not.toBeNull();
      });
    });

    describe("Continue while the rates load", () => {
      const button = () => wrapper.find('button[data-cy="continue-bar"]');
      const loader = () => button().find(".bcgov-loader-show");
      let load = null;

      beforeEach(async () => {
        startNewVisit();
        //the retry, if any, gets an empty response
        ratesSpy.mockResolvedValue({ data: {} });
        ratesSpy.mockImplementationOnce(
          () =>
            new Promise((resolve, reject) => {
              load = { resolve, reject };
            })
        );
        await mountPage();
      });

      it("is disabled and shows the loader", () => {
        expect(button().attributes("disabled")).toBeDefined();
        expect(loader().exists()).toBe(true);
        expect(button().text()).toBe("Continue");
      });

      it("does not navigate when asked to continue", async () => {
        await answerHelicopter();

        wrapper.findComponent(ContinueBar).vm.$emit("continue");

        expect(pushSpy).not.toHaveBeenCalled();
      });

      it("is enabled without the loader once the rates load, and then continues", async () => {
        load.resolve({ data: ratesPayload({ ...DESIGN_RATES }) });
        await flushPromises();

        expect(ratesSpy).toHaveBeenCalledTimes(1);
        expect(button().attributes("disabled")).toBeUndefined();
        expect(loader().exists()).toBe(false);
        await answerHelicopter();
        await clickContinue(wrapper);
        expect(pushSpy).toHaveBeenCalledTimes(1);
      });

      it("is enabled without the loader when the rates are invalid, with the error shown", async () => {
        load.resolve({ data: {} });
        await flushPromises();

        expect(button().attributes("disabled")).toBeUndefined();
        expect(loader().exists()).toBe(false);
        expect(errorTexts(wrapper)).toEqual([RATES_ERROR]);
      });

      it("is enabled without the loader when the load fails, with the error shown", async () => {
        load.reject(new Error("Network Error"));
        await flushPromises();

        expect(button().attributes("disabled")).toBeUndefined();
        expect(loader().exists()).toBe(false);
        expect(errorTexts(wrapper)).toEqual([RATES_ERROR]);
      });
    });

    it("shows no loader and an enabled Continue when the rates are valid at the start", () => {
      const button = wrapper.find('button[data-cy="continue-bar"]');

      expect(button.attributes("disabled")).toBeUndefined();
      expect(button.find(".bcgov-loader-show").exists()).toBe(false);
    });
  });

  describe("AC10 documents", () => {
    const uploader = () => wrapper.findComponent(FileUploader);
    const doc = (fileName) => ({ fileName, source: `data:image/png;base64,${fileName}` });

    it("is optional and starts empty", async () => {
      expect(claims().documents).toEqual([]);
      await answerHelicopter();

      await clickContinue(wrapper);

      expect(pushSpy).toHaveBeenCalledTimes(1);
    });

    it("stores the files the uploader reports, and removing one keeps the others", async () => {
      const files = [doc("a.png"), doc("b.gif"), doc("c.bmp")];
      uploader().vm.$emit("update:modelValue", files);
      await flushPromises();
      expect(claims().documents.map((d) => d.fileName)).toEqual(["a.png", "b.gif", "c.bmp"]);
      expect(
        uploader()
          .props("modelValue")
          .map((d) => d.fileName)
      ).toEqual(["a.png", "b.gif", "c.bmp"]);
      expect(
        wrapper.findAll(".thumbnail-image-container img").map((i) => i.attributes("alt"))
      ).toEqual(["a.png", "b.gif", "c.bmp"]);

      await wrapper.findAll('a[title^="Remove image"]')[1].trigger("click");

      expect(claims().documents.map((d) => d.fileName)).toEqual(["a.png", "c.bmp"]);
      expect(
        wrapper.findAll(".thumbnail-image-container img").map((i) => i.attributes("alt"))
      ).toEqual(["a.png", "c.bmp"]);
    });
  });

  describe("AC11 note", () => {
    it("is optional, limited to 254 characters and stored as typed", async () => {
      expect(claims().note).toBe("");
      await answerHelicopter();
      await clickContinue(wrapper);
      expect(pushSpy).toHaveBeenCalledTimes(1);

      const text = "n".repeat(254);
      await blurValue(wrapper, "#note", text);

      expect(wrapper.find("#note").attributes("maxlength")).toBe("254");
      expect(claims().note).toBe(text);
      expect(value("#note")).toBe(text);
    });

    it("labels the note as optional", () => {
      expect(wrapper.find('label[for="note"]').text()).toBe(
        "Any additional notes that you would like to provide (optional)"
      );
    });
  });

  describe("AC12 Continue", () => {
    it("goes to the review step when the defaults and a helicopter answer are valid", async () => {
      await answerHelicopter("Yes");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([]);
      expect(pushSpy).toHaveBeenCalledTimes(1);
      expect(pushSpy).toHaveBeenCalledWith(routes.NITAOP_REVIEW_PAGE.path);
    });

    it("goes to the review step when every row and field is valid", async () => {
      await answerHelicopter();
      await blurValue(wrapper, "#air-travel", "350");
      await blurValue(wrapper, "#kilometres", "24");
      await addItems(1);
      await fillItem(0, "Parking", "22");
      await blurValue(wrapper, "#hotel-nights", "2");
      await blurValue(wrapper, "#hotel-cost-per-night", "120");
      await addAccommodations(1);
      await blurValue(wrapper, "#meal-lunch", "2");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([]);
      expect(pushSpy).toHaveBeenCalledWith(routes.NITAOP_REVIEW_PAGE.path);
    });

    it("stays when a field outside the rows is invalid", async () => {
      await answerHelicopter();
      await blurValue(wrapper, "#ferry-cost", "1000");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([FERRY_ERROR]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it("stays when only a field inside an additional item row is invalid", async () => {
      await answerHelicopter();
      await addItems(2);
      await fillItem(0, "Parking", "22");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([itemError(2, ITEM_DESCRIPTION, ITEM_AMOUNT_REQUIRED)]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it("stays when only a field inside an accommodation row is invalid", async () => {
      await answerHelicopter();
      await addAccommodations(2);
      store.updateAccommodation(1, "nights", "100");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([accommodationNightsError(2)]);
      expect(pushSpy).not.toHaveBeenCalled();
    });

    it("shows every error on the page at once, in page order", async () => {
      await addItems(1);
      await addAccommodations(1);
      setClaim("airTravel", "-1");
      setClaim("hotelNights", "x");
      store.updateAccommodation(0, "costPerNight", "0.50");
      setClaim("breakfast", "100");

      await clickContinue(wrapper);

      expect(errorTexts(wrapper)).toEqual([
        HELICOPTER_ERROR,
        AIR_ERROR,
        itemError(1, ITEM_DESCRIPTION, ITEM_AMOUNT_REQUIRED),
        HOTEL_NIGHTS_ERROR,
        accommodationCostError(1),
        mealError("Breakfast"),
      ]);
    });

    it("scrolls to the first error on the page", async () => {
      await answerHelicopter();
      setClaim("ferryCost", "1000");
      setClaim("breakfast", "100");
      const rectSpy = vi
        .spyOn(Element.prototype, "getBoundingClientRect")
        .mockImplementation(function () {
          return { top: this.textContent.includes("Ferry cost") ? 400 : 100 };
        });
      vi.useFakeTimers();

      try {
        await clickContinue(wrapper);
        vi.runAllTimers();
      } finally {
        vi.useRealTimers();
        rectSpy.mockRestore();
      }

      expect(pushSpy).not.toHaveBeenCalled();
      expect(scrollSpy).toHaveBeenCalledWith({ top: 325, behavior: "smooth" });
    });

    it("keeps every value, row, file and note when the page is left and opened again", async () => {
      const files = [
        { fileName: "a.png", source: "data:image/png;base64,a" },
        { fileName: "b.png", source: "data:image/png;base64,b" },
      ];
      await answerHelicopter("Yes");
      await blurValue(wrapper, "#air-travel", "350");
      await blurValue(wrapper, "#kilometres", "24");
      await blurValue(wrapper, "#ferry-cost", "20");
      await addItems(2);
      await fillItem(0, "Parking", "22");
      await fillItem(1, "Taxi", "15.50");
      await blurValue(wrapper, "#hotel-nights", "2");
      await blurValue(wrapper, "#hotel-cost-per-night", "120");
      await addAccommodations(2);
      await fillAccommodation(0, "3", "100");
      await fillAccommodation(1, "4", "200");
      await blurValue(wrapper, "#meal-breakfastLunch", "2");
      await blurValue(wrapper, "#meal-lunchDinner", "1");
      wrapper.findComponent(FileUploader).vm.$emit("update:modelValue", files);
      await blurValue(wrapper, "#note", "Please call");

      wrapper.unmount();
      await mountPage();

      expect(wrapper.find("#helicopter-yes").element.checked).toBe(true);
      expect(value("#air-travel")).toBe("350.00");
      expect(value("#kilometres")).toBe("24");
      expect(value("#personal-vehicle-amount")).toBe("15.60");
      expect(value("#ferry-cost")).toBe("20.00");
      expect(value("#additional-item-description-0")).toBe("Parking");
      expect(value("#additional-item-amount-0")).toBe("22.00");
      expect(value("#additional-item-description-1")).toBe("Taxi");
      expect(value("#additional-item-amount-1")).toBe("15.50");
      expect(value("#hotel-nights")).toBe("2");
      expect(value("#hotel-cost-per-night")).toBe("120.00");
      expect(value("#hotel-total")).toBe("240.00");
      expect(value("#accommodation-nights-0")).toBe("3");
      expect(value("#accommodation-cost-0")).toBe("100.00");
      expect(value("#accommodation-total-0")).toBe("300.00");
      expect(value("#accommodation-nights-1")).toBe("4");
      expect(value("#accommodation-cost-1")).toBe("200.00");
      expect(value("#accommodation-total-1")).toBe("800.00");
      expect(value("#meal-breakfastLunch")).toBe("2");
      expect(value("#meal-breakfastLunch-amount")).toBe("76.50");
      expect(value("#meal-lunchDinner")).toBe("1");
      expect(value("#meal-lunchDinner-amount")).toBe("48.25");
      expect(value("#note")).toBe("Please call");
      expect(
        wrapper.findAll(".thumbnail-image-container img").map((i) => i.attributes("alt"))
      ).toEqual(["a.png", "b.png"]);
      expect(wrapper.findComponent(FileUploader).props("modelValue")).toEqual(files);
    });
  });

  describe("number fields at 0 or 1 are selected on click and focus", () => {
    const run = async (selector, event) => {
      const input = wrapper.find(selector);
      input.element.setSelectionRange(input.element.value.length, input.element.value.length);
      vi.useFakeTimers();
      try {
        await input.trigger(event);
        vi.runAllTimers();
      } finally {
        vi.useRealTimers();
      }
      return input.element;
    };
    const isSelected = (input) =>
      input.selectionStart === 0 && input.selectionEnd === input.value.length;
    const isNotSelected = (input) => input.selectionStart === input.selectionEnd;

    describe.each(["click", "focusin"])("on %s", (event) => {
      it.each([
        ["0.00 in a currency field", "#air-travel", "0.00"],
        ["0.00 in a number field", "#kilometres", "0.00"],
        ["0 in a digit field", "#hotel-nights", "0"],
        ["0 in a meal field", "#meal-lunch", "0"],
      ])("selects %s", async (_label, selector, expected) => {
        expect(value(selector)).toBe(expected);

        const input = await run(selector, event);

        expect(isSelected(input)).toBe(true);
      });

      it.each([
        ["1 in a digit field", "#accommodation-nights-0", "1"],
        ["1.00 in a currency field", "#accommodation-cost-0", "1.00"],
      ])("selects %s", async (_label, selector, expected) => {
        await addAccommodations(1);
        expect(value(selector)).toBe(expected);

        const input = await run(selector, event);

        expect(isSelected(input)).toBe(true);
      });

      it.each([
        ["1 in a currency field after typing it", "#air-travel", "1", "1.00"],
        ["0 in a digit field after typing it", "#hotel-nights", "0", "0"],
      ])("selects %s", async (_label, selector, typed, stored) => {
        await blurValue(wrapper, selector, typed);
        expect(value(selector)).toBe(stored);

        const input = await run(selector, event);

        expect(isSelected(input)).toBe(true);
      });

      it.each([
        ["1.01 in a currency field", "#air-travel", "1.01", "1.01"],
        ["350 in a currency field", "#air-travel", "350", "350.00"],
        ["24 in a number field", "#kilometres", "24", "24"],
        ["2 in a digit field", "#hotel-nights", "2", "2"],
        ["12 in a meal field", "#meal-lunch", "12", "12"],
      ])("does not select %s", async (_label, selector, typed, stored) => {
        await blurValue(wrapper, selector, typed);
        expect(value(selector)).toBe(stored);

        const input = await run(selector, event);

        expect(isNotSelected(input)).toBe(true);
      });

      it.each([
        ["the personal vehicle amount", "#personal-vehicle-amount"],
        ["the hotel total", "#hotel-total"],
      ])("does not select %s, which is readonly", async (_label, selector) => {
        expect(value(selector)).toBe("0.00");

        const input = await run(selector, event);

        expect(isNotSelected(input)).toBe(true);
      });

      it("does not select a readonly total of 1.00", async () => {
        await addAccommodations(1);
        expect(value("#accommodation-total-0")).toBe("1.00");

        const input = await run("#accommodation-total-0", event);

        expect(isNotSelected(input)).toBe(true);
      });

      it.each(["Parking", "0", "1"])("does not select an item description of %s", async (text) => {
        await addItems(1);
        await blurValue(wrapper, "#additional-item-description-0", text);

        const input = await run("#additional-item-description-0", event);

        expect(isNotSelected(input)).toBe(true);
      });

      it.each(["0", "1"])("does not select a note of %s", async (note) => {
        await blurValue(wrapper, "#note", note);

        const input = await run("#note", event);

        expect(isNotSelected(input)).toBe(true);
      });
    });
  });
});
