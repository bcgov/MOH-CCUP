import { setActivePinia, createPinia } from "pinia";
import { formatAmount } from "@/helpers/money.js";
import {
  hotelAmount,
  incidentalsAmount,
  quantityAmount,
  rateAmount,
} from "@/helpers/nitaop-amounts.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import { fillNitaopStore, DESIGN_RATES } from "./reviewFixture";

describe("money formatAmount", () => {
  it.each([
    ["12.5", "12.50"],
    ["350", "350.00"],
    ["0.07", "0.07"],
    ["1234.5", "1234.50"],
    ["abc", "0.00"],
    ["-5", "0.00"],
    ["1.234", "0.00"],
  ])("turns %j into %s", (value, expected) => {
    expect(formatAmount(value)).toBe(expected);
  });
});

describe("nitaop-amounts", () => {
  it("gives the rate as dollars, and 0.00 until the rates load", () => {
    expect(rateAmount(DESIGN_RATES, "breakfastLunch")).toBe("38.25");
    expect(rateAmount(DESIGN_RATES, "amountPerKm")).toBe("0.65");
    expect(rateAmount(null, "breakfastLunch")).toBe("0.00");
  });

  it("multiplies the quantity by the rate for the key it is given", () => {
    expect(quantityAmount(DESIGN_RATES, "2", "breakfastLunch")).toBe("76.50");
    expect(quantityAmount(DESIGN_RATES, "24", "amountPerKm")).toBe("15.60");
    expect(quantityAmount(DESIGN_RATES, "3", "dinner")).toBe("109.50");
  });

  it("gives 0.00 for no rates, a blank quantity or a quantity that is not a number", () => {
    expect(quantityAmount(null, "2", "lunch")).toBe("0.00");
    expect(quantityAmount(DESIGN_RATES, "", "lunch")).toBe("0.00");
    expect(quantityAmount(DESIGN_RATES, "x", "lunch")).toBe("0.00");
  });

  it("multiplies nights by the cost per night", () => {
    expect(hotelAmount("2", "120")).toBe("240.00");
    expect(hotelAmount("3", "99.99")).toBe("299.97");
    expect(hotelAmount("", "99.99")).toBe("0.00");
  });

  it("gives the incidentals rate only when incidentals only is Yes", () => {
    expect(incidentalsAmount({ incidentalsOnly: "Yes" }, DESIGN_RATES)).toBe("15.00");
    expect(incidentalsAmount({ incidentalsOnly: "No" }, DESIGN_RATES)).toBe("0.00");
    expect(incidentalsAmount({ incidentalsOnly: "Yes" }, null)).toBe("0.00");
  });
});

describe("nitaopStore resetForm", () => {
  it("clears every form field to its starting value but keeps the loaded rates", () => {
    setActivePinia(createPinia());
    const store = useNitaopStore();
    const empty = JSON.stringify(store.formFields.practitioner);
    fillNitaopStore(store);
    store.formFields.review.isDeclarationAccuracy = true;
    store.formFields.review.referenceNumber = 5;

    store.resetForm();

    expect(JSON.stringify(store.formFields.practitioner)).toBe(empty);
    expect(store.formFields.travel.healthAuthority).toBe("");
    expect(store.formFields.travel.trips).toHaveLength(1);
    expect(store.formFields.claims.note).toBe("");
    expect(store.formFields.claims.documents).toEqual([]);
    expect(store.formFields.review).toEqual({
      isDeclarationAccuracy: false,
      referenceNumber: null,
    });
    expect(store.rates).toEqual(DESIGN_RATES);
  });
});
