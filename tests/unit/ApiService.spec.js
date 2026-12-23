import axios from "axios";
import { vi } from "vitest";
import apiService from "@/services/api-service.js";
import { HEALTH_AUTHORITY_OPTIONS } from "@/constants/nitaop-health-authorities.js";

const RATES_URL_PATTERN =
  /^\/ccup\/api\/claims\.supportDocIntegration\/getNtPrices\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("api-service getNitaopRates", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("gets the rates from the uuid-suffixed endpoint and returns the response", async () => {
    const response = { status: 200, headers: {}, data: { returnCode: 0, priceList: {} } };
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue(response);

    const result = await apiService.getNitaopRates();

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy.mock.calls[0][0]).toMatch(RATES_URL_PATTERN);
    expect(result).toBe(response);
  });

  it("sends a different uuid on each call", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    const [first, second] = getSpy.mock.calls.map(([url]) => url);
    expect(first).toMatch(RATES_URL_PATTERN);
    expect(second).toMatch(RATES_URL_PATTERN);
    expect(first).not.toBe(second);
  });

  it("puts Content-Type on the outgoing request when run through real axios", async () => {
    const sentHeaders = {};
    vi.spyOn(XMLHttpRequest.prototype, "open").mockImplementation(() => {});
    vi.spyOn(XMLHttpRequest.prototype, "setRequestHeader").mockImplementation((name, value) => {
      sentHeaders[name] = value;
    });
    const sendSpy = vi.spyOn(XMLHttpRequest.prototype, "send").mockImplementation(() => {});

    apiService.getNitaopRates().catch(() => {});

    await vi.waitFor(() => expect(sendSpy).toHaveBeenCalledTimes(1));
    expect(sentHeaders["Content-Type"]).toBe("application/json");
  });

  it("keeps the body and ETag of a 200, and sends the ETag as If-None-Match next time", async () => {
    const data = { returnCode: 0, priceList: { lunchPrice: "26.50" } };
    const getSpy = vi
      .spyOn(axios, "get")
      .mockResolvedValue({ status: 200, headers: { etag: '"v1"' }, data });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    expect(getSpy.mock.calls[0][1].headers["If-None-Match"]).toBeUndefined();
    expect(getSpy.mock.calls[1][1].headers["If-None-Match"]).toBe('"v1"');
  });

  it("returns the kept body on a 304", async () => {
    const data = { returnCode: 0, priceList: { lunchPrice: "26.50" } };
    vi.spyOn(axios, "get")
      .mockResolvedValueOnce({ status: 200, headers: { etag: '"v1"' }, data })
      .mockResolvedValueOnce({ status: 304, headers: { etag: '"v1"' }, data: "" });

    await apiService.getNitaopRates();
    const result = await apiService.getNitaopRates();

    expect(result.status).toBe(304);
    expect(result.data).toEqual(data);
  });

  it("treats a 304 as success, not an error", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();

    const { validateStatus } = getSpy.mock.calls[0][1];
    expect(validateStatus(304)).toBe(true);
    expect(validateStatus(200)).toBe(true);
    expect(validateStatus(404)).toBe(false);
  });

  it("keeps nothing when the response has no ETag", async () => {
    const getSpy = vi
      .spyOn(axios, "get")
      .mockResolvedValue({ status: 200, headers: {}, data: { returnCode: 0 } });

    await apiService.getNitaopRates();
    await apiService.getNitaopRates();

    expect(getSpy.mock.calls[1][1].headers["If-None-Match"]).toBeUndefined();
  });

  it("sends the captcha token as X-Authorization, which msp-service requires", async () => {
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates("token123");

    expect(getSpy.mock.calls[0][1].headers["X-Authorization"]).toBe("Bearer token123");
  });

  it("still sends the request when storage cannot be read", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const getSpy = vi.spyOn(axios, "get").mockResolvedValue({ status: 200, headers: {}, data: {} });

    await apiService.getNitaopRates();

    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(getSpy.mock.calls[0][1].headers["If-None-Match"]).toBeUndefined();
  });

  it("still returns the response when storage cannot be written", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const response = { status: 200, headers: { etag: '"v1"' }, data: { returnCode: 0 } };
    vi.spyOn(axios, "get").mockResolvedValue(response);

    await expect(apiService.getNitaopRates()).resolves.toBe(response);
  });
});

describe("api-service submitNitaopForm", () => {
  const APP_ID = "11111111-2222-4333-8444-555555555555";
  const captchaStore = { captchaToken: "token123", applicationUuid: APP_ID };
  const declarations = { declarationAccuracy: "Declaration 1 text" };
  let postSpy = null;

  //a store's formFields.* as the form leaves them after Steps 1 to 3
  const baseTrip = () => ({
    id: 5,
    date: new Date(2026, 10, 10),
    communityDeparted: "Falls Creek",
    departureHour: "8",
    departureMinute: "0",
    departureMeridiem: "AM",
    communityArrived: "Jordan River",
    arrivalHour: "12",
    arrivalMinute: "5",
    arrivalMeridiem: "PM",
    patientsSeen: "10",
  });
  const form = () => ({
    practitioner: {
      pracFirstName: "Joseph",
      pracLastName: "Warren",
      pracNumber: "A5648",
      paymentNumber: "B8729",
      specialty: "General",
      contactPhoneNumber: "(765) 920 2810",
      email: "joswarr@gmail.com",
      streetAddress: "3-7865 Summer Ave.",
      city: "Falls Creek",
      province: "ON",
      postalCode: "V6P 9T5",
      hasOtherFunding: "yes",
      otherFundingSource: "RSLP",
      isOnCall: "yes",
    },
    travel: { healthAuthority: "ISLH - Island Health", trips: [baseTrip()] },
    claims: {
      isHelicopter: "Yes",
      airTravel: "350",
      kilometres: "24",
      ferryCost: "20.5",
      additionalItems: [{ id: 9, description: "Parking", amount: "22" }],
      hotelNights: "2",
      hotelCostPerNight: "120",
      accommodations: [{ id: 10, nights: "3", costPerNight: "99.99" }],
      breakfast: "0",
      lunch: "0",
      dinner: "0",
      breakfastLunch: "2",
      breakfastDinner: "0",
      lunchDinner: "1",
      breakfastLunchDinner: "0",
      incidentalsOnly: "No",
      documents: [
        { uuid: "uuid-a", size: 1 },
        { uuid: "uuid-b", size: 2 },
        { uuid: "uuid-c", size: 3 },
      ],
      note: "Road closed",
    },
    //a different rate for each, so a total built from the wrong rate shows
    rates: {
      amountPerKm: "0.65",
      breakfast: "1.10",
      lunch: "2.20",
      dinner: "3.30",
      breakfastLunch: "4.40",
      breakfastDinner: "5.50",
      lunchDinner: "6.60",
      breakfastLunchDinner: "7.70",
      incidental: "8.80",
    },
  });
  //the body as the server receives it: JSON, so undefined fields are gone
  const send = (fields) => {
    apiService.submitNitaopForm(fields, captchaStore, declarations);
    return JSON.parse(JSON.stringify(postSpy.mock.calls[0][1]));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 15, 25, 0, 123));
    postSpy = vi.spyOn(axios, "post").mockResolvedValue({ data: { returnCode: "success" } });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("posts to submitFormNT with the application id and the captcha token", async () => {
    const response = { data: { returnCode: "success", refNumber: 7 } };
    postSpy.mockResolvedValue(response);

    const result = await apiService.submitNitaopForm(form(), captchaStore, declarations);

    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy.mock.calls[0][0]).toBe(
      `/ccup/api/claims.supportDocIntegration/submitFormNT/${APP_ID}`
    );
    expect(postSpy.mock.calls[0][2].headers["X-Authorization"]).toBe("Bearer token123");
    expect(result).toBe(response);
  });

  it("maps every field of the story payload from the store", () => {
    expect(send(form())).toEqual({
      applicationId: APP_ID,
      submissionDate: "2026-12-10-15:25.123",
      firstName: "Joseph",
      lastName: "Warren",
      number: "A5648",
      payeeNumber: "B8729",
      specialty: "General",
      phone: "7659202810",
      email: "joswarr@gmail.com",
      street: "3-7865 Summer Ave.",
      city: "Falls Creek",
      postalCode: "V6P9T5",
      province: "ON",
      isReceivingFunding: true,
      fundingSource: "RSLP",
      isScheduleOnCall: true,
      healthAuthority: "ISLH - Island Health",
      travelDetails: [
        {
          departureDateTime: "2026-11-10-08:00.000",
          communityDeparted: "Falls Creek",
          communityArrived: "Jordan River",
          arrivalDateTime: "2026-11-10-12:05.000",
          patientSeen: "10",
        },
      ],
      isHelicopter: true,
      airTravelExpenses: "350.00",
      numberOfKm: "24.00",
      amountPerKm: "0.65",
      personalVehicle: "15.60",
      ferryExpenses: "20.50",
      additionalItems: [{ description: "Parking", amount: "22.00" }],
      hotelCost: [
        { hotelNights: "2", costNight: "120.00", totalAmount: "240.00" },
        { hotelNights: "3", costNight: "99.99", totalAmount: "299.97" },
      ],
      breakfastPrice: "1.10",
      breakfastNumber: "0",
      breakfastTotal: "0.00",
      lunchPrice: "2.20",
      lunchNumber: "0",
      lunchTotal: "0.00",
      dinnerPrice: "3.30",
      dinnerNumber: "0",
      dinnerTotal: "0.00",
      breakfastLunchPrice: "4.40",
      breakfastLunchNumber: "2",
      breakfastLunchTotal: "8.80",
      breakfastDinnerPrice: "5.50",
      breakfastDinnerNumber: "0",
      breakfastDinnerTotal: "0.00",
      lunchDinnerPrice: "6.60",
      lunchDinnerNumber: "1",
      lunchDinnerTotal: "6.60",
      breakfastLunchDinnerPrice: "7.70",
      breakfastLunchDinnerNumber: "0",
      breakfastLunchDinnerTotal: "0.00",
      isIncidentals: false,
      incidentalsPrice: "8.80",
      incidentalsTotal: "0.00",
      attachments: [
        {
          attachmentDocumentType: "SUPPORTDOCUMENT",
          attachmentUuid: "uuid-a",
          attachmentOrder: "1",
        },
        {
          attachmentDocumentType: "SUPPORTDOCUMENT",
          attachmentUuid: "uuid-b",
          attachmentOrder: "2",
        },
        {
          attachmentDocumentType: "SUPPORTDOCUMENT",
          attachmentUuid: "uuid-c",
          attachmentOrder: "3",
        },
      ],
      notes: "Road closed",
      declaration1: "Declaration 1 text",
    });
  });

  it("sends the 2-letter province code the backend accepts, as the store holds it", () => {
    const payload = send(form());

    expect(payload.province).toBe("ON");
    expect(payload.province).toHaveLength(2);
  });

  it("sends every trip, 16 of them, without the client-only id", () => {
    const fields = form();
    fields.travel.trips = Array.from({ length: 16 }, (_, n) => ({
      ...baseTrip(),
      id: n + 100,
      communityDeparted: `From ${n + 1}`,
    }));

    const { travelDetails } = send(fields);

    expect(travelDetails.map((trip) => trip.communityDeparted)).toEqual(
      Array.from({ length: 16 }, (_, n) => `From ${n + 1}`)
    );
    expect(Object.keys(travelDetails[0]).sort()).toEqual([
      "arrivalDateTime",
      "communityArrived",
      "communityDeparted",
      "departureDateTime",
      "patientSeen",
    ]);
  });

  it("sends the main hotel row alone when there are no additional accommodations", () => {
    const fields = form();
    fields.claims.accommodations = [];

    expect(send(fields).hotelCost).toEqual([
      { hotelNights: "2", costNight: "120.00", totalAmount: "240.00" },
    ]);
  });

  it("sends the main hotel row and 8 additional accommodations as 9 elements", () => {
    const fields = form();
    fields.claims.accommodations = Array.from({ length: 8 }, (_, n) => ({
      id: n,
      nights: String(n + 1),
      costPerNight: "10",
    }));

    const { hotelCost } = send(fields);

    expect(hotelCost.map((hotel) => hotel.hotelNights)).toEqual([
      "2",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
    ]);
  });

  it("sends each additional item without its id", () => {
    const fields = form();
    fields.claims.additionalItems = [
      { id: 1, description: "Parking", amount: "22" },
      { id: 2, description: "Taxi", amount: "7.5" },
    ];

    expect(send(fields).additionalItems).toEqual([
      { description: "Parking", amount: "22.00" },
      { description: "Taxi", amount: "7.50" },
    ]);
  });

  it("numbers the NITAOP attachments from 1 as strings", () => {
    const fields = form();
    fields.claims.documents = Array.from({ length: 12 }, (_, n) => ({ uuid: `u${n}`, size: 1 }));

    expect(send(fields).attachments.map((a) => a.attachmentOrder)).toEqual([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
      "11",
      "12",
    ]);
  });

  it("sends an empty attachments list when there are no receipts", () => {
    const fields = form();
    fields.claims.documents = [];

    expect(send(fields).attachments).toEqual([]);
  });

  it("leaves the order of the other forms' attachments counted from 0 as numbers", () => {
    const individuals = [];
    apiService.submitOverAgeForm(
      {
        practitioner: {},
        claimsInfo: {},
        documents: [{ uuid: "u0" }, { uuid: "u1" }],
        individuals,
      },
      captchaStore,
      {}
    );

    expect(postSpy.mock.calls[0][1].attachments.map((a) => a.attachmentOrder)).toEqual([0, 1]);
  });

  it("takes each price from the rates and each total as rate x count", () => {
    const fields = form();
    Object.assign(fields.claims, {
      kilometres: "10",
      breakfast: "1",
      lunch: "2",
      dinner: "3",
      breakfastLunch: "4",
      breakfastDinner: "5",
      lunchDinner: "6",
      breakfastLunchDinner: "7",
    });

    const body = send(fields);

    expect(body.amountPerKm).toBe("0.65");
    expect(body.personalVehicle).toBe("6.50");
    expect([
      [body.breakfastPrice, body.breakfastNumber, body.breakfastTotal],
      [body.lunchPrice, body.lunchNumber, body.lunchTotal],
      [body.dinnerPrice, body.dinnerNumber, body.dinnerTotal],
      [body.breakfastLunchPrice, body.breakfastLunchNumber, body.breakfastLunchTotal],
      [body.breakfastDinnerPrice, body.breakfastDinnerNumber, body.breakfastDinnerTotal],
      [body.lunchDinnerPrice, body.lunchDinnerNumber, body.lunchDinnerTotal],
      [
        body.breakfastLunchDinnerPrice,
        body.breakfastLunchDinnerNumber,
        body.breakfastLunchDinnerTotal,
      ],
    ]).toEqual([
      ["1.10", "1", "1.10"],
      ["2.20", "2", "4.40"],
      ["3.30", "3", "9.90"],
      ["4.40", "4", "17.60"],
      ["5.50", "5", "27.50"],
      ["6.60", "6", "39.60"],
      ["7.70", "7", "53.90"],
    ]);
  });

  it("sends the incidentals price as the total only when incidentals are claimed", () => {
    const fields = form();
    fields.claims.incidentalsOnly = "Yes";
    const claimed = send(fields);
    postSpy.mockClear();
    fields.claims.incidentalsOnly = "No";
    const notClaimed = send(fields);

    expect([claimed.isIncidentals, claimed.incidentalsPrice, claimed.incidentalsTotal]).toEqual([
      true,
      "8.80",
      "8.80",
    ]);
    expect([
      notClaimed.isIncidentals,
      notClaimed.incidentalsPrice,
      notClaimed.incidentalsTotal,
    ]).toEqual([false, "8.80", "0.00"]);
  });

  it("maps Step 1 lowercase yes/no and Step 3 capitalised Yes/No to booleans", () => {
    const fields = form();
    Object.assign(fields.practitioner, { hasOtherFunding: "no", isOnCall: "no" });
    fields.claims.isHelicopter = "No";
    const noes = send(fields);
    postSpy.mockClear();
    Object.assign(fields.practitioner, { hasOtherFunding: "yes", isOnCall: "yes" });
    fields.claims.isHelicopter = "Yes";
    const yeses = send(fields);

    expect([noes.isReceivingFunding, noes.isScheduleOnCall, noes.isHelicopter]).toEqual([
      false,
      false,
      false,
    ]);
    expect([yeses.isReceivingFunding, yeses.isScheduleOnCall, yeses.isHelicopter]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("omits the funding source unless funding is yes, even when one was typed before", () => {
    const fields = form();
    fields.practitioner.hasOtherFunding = "no";
    fields.practitioner.otherFundingSource = "left over";

    const body = send(fields);

    expect(body.isReceivingFunding).toBe(false);
    expect("fundingSource" in body).toBe(false);
  });

  it("sends an empty specialty and empty notes as empty strings", () => {
    const fields = form();
    fields.practitioner.specialty = null;
    fields.claims.note = "";

    const body = send(fields);

    expect(body.specialty).toBe("");
    expect(body.notes).toBe("");
  });

  it("sends the full health authority label with its en dash", () => {
    const fields = form();
    const fraser = HEALTH_AUTHORITY_OPTIONS.find((option) => option.id === "fha").value;
    fields.travel.healthAuthority = fraser;

    const sent = send(fields).healthAuthority;

    expect(sent).toBe(fraser);
    expect(sent).toBe("FHA \u2013 Fraser Health Authority");
  });

  it("sends patients seen typed with leading zeros as a plain count", () => {
    const fields = form();
    fields.travel.trips[0].patientsSeen = "010";

    expect(send(fields).travelDetails[0].patientSeen).toBe("10");
  });

  it("sends 0.00 prices and totals, not an error, when the rates never loaded", () => {
    const fields = form();
    fields.rates = null;

    const body = send(fields);

    expect([
      body.amountPerKm,
      body.personalVehicle,
      body.lunchDinnerPrice,
      body.lunchDinnerTotal,
    ]).toEqual(["0.00", "0.00", "0.00", "0.00"]);
  });

  it("sends 0 for a blank quantity and 0.00 for a blank amount", () => {
    const fields = form();
    Object.assign(fields.claims, { lunch: "", airTravel: "", ferryCost: "" });

    const body = send(fields);

    expect([body.lunchNumber, body.airTravelExpenses, body.ferryExpenses]).toEqual([
      "0",
      "0.00",
      "0.00",
    ]);
  });

  it("does not post in mock mode and still resolves to a success", async () => {
    vi.stubEnv("VITE_MOCK_SUBMIT_API", "true");
    vi.spyOn(console, "log").mockImplementation(() => {});

    const response = await apiService.submitNitaopForm(form(), captchaStore, declarations);

    expect(postSpy).not.toHaveBeenCalled();
    expect(response).toEqual({ data: { returnCode: "success" } });
  });
});

describe("api-service NITAOP date-times", () => {
  const dateTime = (date, hour, minute, meridiem) =>
    apiService._formatTripDateTime(date, hour, minute, meridiem);
  const day = new Date(2026, 10, 10);

  it("formats the submission date-time as yyyy-MM-dd-HH:mm.SSS", () => {
    expect(apiService._formatNitaopDateTime(new Date(2000, 10, 22, 15, 25, 7, 123))).toBe(
      "2000-11-22-15:25.123"
    );
  });

  it.each([
    ["12", "0", "AM", "2026-11-10-00:00.000"],
    ["0", "30", "AM", "2026-11-10-00:30.000"],
    ["1", "5", "AM", "2026-11-10-01:05.000"],
    ["11", "59", "AM", "2026-11-10-11:59.000"],
    ["12", "0", "PM", "2026-11-10-12:00.000"],
    ["0", "15", "PM", "2026-11-10-12:15.000"],
    ["1", "0", "PM", "2026-11-10-13:00.000"],
    ["11", "59", "PM", "2026-11-10-23:59.000"],
  ])("turns %s:%s %s into %s", (hour, minute, meridiem, expected) => {
    expect(dateTime(day, hour, minute, meridiem)).toBe(expected);
  });

  it.each([
    ["no date", null, "8", "0", "AM"],
    ["an invalid date", new Date("nope"), "8", "0", "AM"],
    ["no hour", day, "", "0", "AM"],
    ["a non-numeric hour", day, "ab", "0", "AM"],
    ["no minute", day, "8", "", "AM"],
    ["no meridiem", day, "8", "0", ""],
  ])("omits the date-time, without throwing, for %s", (_, date, hour, minute, meridiem) => {
    expect(dateTime(date, hour, minute, meridiem)).toBeUndefined();
  });

  it("omits an invalid trip date-time from the payload and keeps the rest of the trip", () => {
    vi.spyOn(axios, "post").mockResolvedValue({});
    const fields = {
      practitioner: {},
      travel: {
        healthAuthority: "",
        trips: [{ date: null, communityDeparted: "A", departureHour: "", patientsSeen: "3" }],
      },
      claims: { additionalItems: [], accommodations: [], documents: [] },
      rates: null,
    };

    apiService.submitNitaopForm(fields, { captchaToken: "t", applicationUuid: "u" }, {});

    const [trip] = JSON.parse(JSON.stringify(axios.post.mock.calls.at(-1)[1])).travelDetails;
    expect(trip).toEqual({ communityDeparted: "A", patientSeen: "3" });
    vi.restoreAllMocks();
  });
});
