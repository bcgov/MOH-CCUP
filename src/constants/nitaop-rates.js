//each rate: its field in the priceList of the getNtPrices response, and the largest value it may hold (min is 0.00)
export const NITAOP_RATES = {
  //not in the response yet; the field name is assumed until the middleware adds it
  amountPerKm: { field: "kilometrePrice", max: 9.99 },
  breakfast: { field: "breakfastPrice", max: 999.99 },
  lunch: { field: "lunchPrice", max: 999.99 },
  dinner: { field: "dinnerPrice", max: 999.99 },
  breakfastLunch: { field: "breakfastLunchPrice", max: 999.99 },
  breakfastDinner: { field: "breakfastDinnerPrice", max: 999.99 },
  lunchDinner: { field: "lunchDinnerPrice", max: 999.99 },
  breakfastLunchDinner: { field: "breakfastLunchDinnerPrice", max: 999.99 },
  incidental: { field: "incidentalsPrice", max: 999.99 },
};
