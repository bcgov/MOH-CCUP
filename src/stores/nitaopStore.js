import { defineStore } from "pinia";

export const MAX_TRIPS = 16;
export const MAX_CLAIM_ROWS = 8;

//stable id per trip, used as the list key so deleting a trip does not move its state onto the next one
let nextTripId = 1;

//same idea for the additional item and accommodation rows
let nextClaimRowId = 1;

const createAdditionalItem = () => ({
  id: nextClaimRowId++,
  description: "",
  amount: "",
});

const createAccommodation = () => ({
  id: nextClaimRowId++,
  nights: "1",
  costPerNight: "1.00",
});

const createTrip = () => ({
  id: nextTripId++,
  date: null,
  communityDeparted: "",
  departureHour: "",
  departureMinute: "",
  departureMeridiem: "",
  communityArrived: "",
  arrivalHour: "",
  arrivalMinute: "",
  arrivalMeridiem: "",
  patientsSeen: "",
});

export const useNitaopStore = defineStore("nitaopStore", {
  state: () => ({
    //rates from the endpoint, kept once valid so Step 3 asks only once per visit to the site
    rates: null,
    formFields: {
      practitioner: {
        pracFirstName: "",
        pracLastName: "",
        pracNumber: "",
        paymentNumber: "",
        specialty: "",
        contactPhoneNumber: "",
        email: "",
        streetAddress: "",
        city: "",
        province: "",
        postalCode: "",
        hasOtherFunding: "",
        otherFundingSource: "",
        isOnCall: "",
      },
      travel: {
        healthAuthority: "",
        trips: [createTrip()],
      },
      //amounts and quantities are kept as the strings the inputs produce
      claims: {
        isHelicopter: "",
        airTravel: "0.00",
        kilometres: "0.00",
        ferryCost: "0.00",
        additionalItems: [],
        hotelNights: "0",
        hotelCostPerNight: "0.00",
        accommodations: [],
        breakfast: "0",
        lunch: "0",
        dinner: "0",
        breakfastLunch: "0",
        breakfastDinner: "0",
        lunchDinner: "0",
        breakfastLunchDinner: "0",
        incidentalsOnly: "No",
        documents: [],
        note: "",
      },
      review: {
        isDeclarationAccuracy: false,
        referenceNumber: null,
      },
    },
  }),
  actions: {
    //clears the form for the next application; the rates are the same for every application, so they stay
    resetForm() {
      const rates = this.rates;
      this.$reset();
      this.rates = rates;
    },
    addTrip() {
      this.formFields.travel.trips.push(createTrip());
    },
    deleteTrip(index) {
      this.formFields.travel.trips.splice(index, 1);
    },
    updateTrip(index, fieldName, value) {
      this.formFields.travel.trips[index][fieldName] = value;
    },
    addAdditionalItem() {
      const items = this.formFields.claims.additionalItems;
      if (items.length < MAX_CLAIM_ROWS) {
        items.push(createAdditionalItem());
      }
    },
    deleteAdditionalItem(index) {
      this.formFields.claims.additionalItems.splice(index, 1);
    },
    updateAdditionalItem(index, fieldName, value) {
      this.formFields.claims.additionalItems[index][fieldName] = value;
    },
    addAccommodation() {
      const accommodations = this.formFields.claims.accommodations;
      if (accommodations.length < MAX_CLAIM_ROWS) {
        accommodations.push(createAccommodation());
      }
    },
    deleteAccommodation(index) {
      this.formFields.claims.accommodations.splice(index, 1);
    },
    updateAccommodation(index, fieldName, value) {
      this.formFields.claims.accommodations[index][fieldName] = value;
    },
    /**
     * Updates formFields store
     * @param {*} parentName
     * @param {*} fieldName
     * @param {*} fieldValue
     */
    updateFormField(parentName, fieldName, fieldValue) {
      this.formFields[parentName][fieldName] = fieldValue;
    },
  },
});
