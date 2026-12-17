//the value is saved as-is and must match the MaxImage document text exactly, dashes included;
//the en dashes and the apostrophe are written as escapes
export const HEALTH_AUTHORITY_OPTIONS = [
  ["fha", "FHA \u2013 Fraser Health Authority"],
  ["iha", "IHA \u2013 Interior Health Authority"],
  ["islh", "ISLH - Island Health"],
  ["mp", "MP \u2013 Mary Pack"],
  ["nha", "NHA \u2013 Northern Health Authority"],
  ["nvhb", "NVHB \u2013 Nisga\u2019a Valley Health Authority"],
  ["vcha", "VCHA \u2013 Vancouver Coastal Health Authority"],
  ["phsa", "PHSA - Provincial Health Services Authority"],
].map(([id, label]) => ({ id, label, value: label }));
