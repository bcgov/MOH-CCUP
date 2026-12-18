//amounts are non-negative decimal strings with at most two decimals, so they convert to whole hundredths without float drift
const AMOUNT = /^\d+(\.\d{1,2})?$/;

//"12.5" -> 1250; the value must already match AMOUNT
export const toCents = (value) => {
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
};

//quantity x rate in whole cents, rounded half up; 0 when either is not a valid amount
export const multiplyToCents = (quantity, rate) => {
  if (!AMOUNT.test(quantity) || !AMOUNT.test(rate)) {
    return 0;
  }
  return Math.floor((toCents(quantity) * toCents(rate) + 50) / 100);
};

//1234 -> "12.34", without a currency symbol
export const formatCents = (cents) => {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
};

//"12.5" -> "12.50"; "0.00" when the value is not a valid amount
export const formatAmount = (value) => {
  return AMOUNT.test(value) ? formatCents(toCents(value)) : "0.00";
};
