//the rates in the design, as the store holds them after Step 3 loads them
export const DESIGN_RATES = {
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

export const ISLAND_HEALTH = "ISLH - Island Health";

//Steps 1 to 3 filled in with the values from the design (Joseph Warren, 2 trips, 4 receipts)
export const fillNitaopStore = (store) => {
  store.rates = { ...DESIGN_RATES };
  Object.assign(store.formFields.practitioner, {
    pracFirstName: "Joseph",
    pracLastName: "Warren",
    pracNumber: "A5648",
    paymentNumber: "B8729",
    specialty: "",
    contactPhoneNumber: "(765) 920 2810",
    email: "joswarr@gmail.com",
    streetAddress: "3-7865 Summer Ave.",
    city: "Falls Creek",
    province: "BC",
    postalCode: "V6P 9T5",
    hasOtherFunding: "no",
    otherFundingSource: "",
    isOnCall: "no",
  });
  store.formFields.travel.healthAuthority = ISLAND_HEALTH;
  store.formFields.travel.trips = [
    {
      id: 11,
      date: new Date(2026, 10, 10),
      communityDeparted: "Falls Creek",
      departureHour: "8",
      departureMinute: "0",
      departureMeridiem: "AM",
      communityArrived: "Jordan River",
      arrivalHour: "12",
      arrivalMinute: "0",
      arrivalMeridiem: "PM",
      patientsSeen: "10",
    },
    {
      id: 12,
      date: new Date(2026, 10, 14),
      communityDeparted: "Jordan River",
      departureHour: "8",
      departureMinute: "0",
      departureMeridiem: "PM",
      communityArrived: "Falls Creek",
      arrivalHour: "10",
      arrivalMinute: "5",
      arrivalMeridiem: "PM",
      patientsSeen: "0",
    },
  ];
  Object.assign(store.formFields.claims, {
    isHelicopter: "No",
    airTravel: "350",
    kilometres: "24",
    ferryCost: "20",
    additionalItems: [{ id: 21, description: "Parking", amount: "22" }],
    hotelNights: "2",
    hotelCostPerNight: "120",
    accommodations: [],
    breakfast: "0",
    lunch: "0",
    dinner: "0",
    breakfastLunch: "2",
    breakfastDinner: "0",
    lunchDinner: "1",
    breakfastLunchDinner: "0",
    incidentalsOnly: "No",
    documents: [
      { fileName: "a.png", uuid: "uuid-a", size: 100 },
      { fileName: "b.png", uuid: "uuid-b", size: 200 },
      { fileName: "c.png", uuid: "uuid-c", size: 300 },
      { fileName: "d.png", uuid: "uuid-d", size: 400 },
    ],
    note: "Road closed at the pass",
  });
};
