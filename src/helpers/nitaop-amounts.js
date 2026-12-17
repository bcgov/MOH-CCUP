import { formatCents, multiplyToCents, toCents } from "@/helpers/money.js";

//the amounts Step 3, the review table and the submitted payload all show; rates is store.rates,
//null until it loads, and every amount is 0.00 until then

//a quantity as the number the payload sends: "02" is "2", blank or non-numeric is "0"
export const count = (value) => String(Number(value) || 0);

//the rate for rateKey as dollars
export const rateAmount = (rates, rateKey) => {
  return rates ? formatCents(toCents(rates[rateKey])) : "0.00";
};

//quantity x the rate for rateKey, as dollars
export const quantityAmount = (rates, quantity, rateKey) => {
  return formatCents(multiplyToCents(quantity, rates?.[rateKey]));
};

//nights x cost per night, as dollars
export const hotelAmount = (nights, costPerNight) => {
  return formatCents(multiplyToCents(nights, costPerNight));
};

//the incidentals rate when only incidentals are claimed, else 0.00
export const incidentalsAmount = (claims, rates) => {
  return claims.incidentalsOnly === "Yes" ? rateAmount(rates, "incidental") : "0.00";
};
