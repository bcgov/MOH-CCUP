import axios from "axios";
import { formatISODate, stripSpaces, stripPhoneFormatting } from "common-lib-vue";
import { v4 as uuidv4 } from "uuid";
import { format, isValid, set } from "date-fns";
import { MEALS } from "@/constants/nitaop-rates.js";
import { formatAmount } from "@/helpers/money.js";
import {
  count,
  hotelAmount,
  incidentalsAmount,
  quantityAmount,
  rateAmount,
} from "@/helpers/nitaop-amounts.js";

const BASE_API_PATH = "/ccup/api";
const VALIDATE_PRACTITIONER_URL = `${BASE_API_PATH}/claims.supportDocIntegration/validatePractitioner`;
const VALIDATE_PATIENT_URL = `${BASE_API_PATH}/claims.supportDocIntegration/validatePerson`;
const SUBMIT_FORM_URL = `${BASE_API_PATH}/claims.supportDocIntegration/submitForm`;
const SUBMIT_OVERAGE_FORM_URL = `${BASE_API_PATH}/claims.supportDocIntegration/submitFormA`;
const SUBMIT_INPROV_FORM_URL = `${BASE_API_PATH}/claims.supportDocIntegration/submitFormAuth`;
const SUBMIT_NITAOP_FORM_URL = `${BASE_API_PATH}/claims.supportDocIntegration/submitFormNT`;
const SUBMIT_ATTACHMENT_URL = `${BASE_API_PATH}/submit-attachment`;
const NITAOP_RATES_URL = `${BASE_API_PATH}/claims.supportDocIntegration/getNtPrices`;
const NITAOP_RATES_KEY = "nitaopRates";

class ApiService {
  //each request gets a new uuid, which the middleware logs for audit. The browser cache cannot
  //revalidate a URL that changes every time, so the last body and its ETag are kept here and sent
  //as If-None-Match; a 304 means the kept body is still current. Deployed, msp-service needs the
  //captcha token like every other call, and holds each environment's middleware URL and credentials
  async getNitaopRates(captchaToken) {
    //the kept copy only saves a download; when storage is blocked or full the rates still load without it
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(NITAOP_RATES_KEY));
    } catch {
      //no kept copy, so the request goes out without If-None-Match
    }
    const response = await axios.get(`${NITAOP_RATES_URL}/${uuidv4()}`, {
      headers: { ...this._getHeaders(captchaToken), ...(saved && { "If-None-Match": saved.etag }) },
      //axios drops Content-Type when data is undefined; null keeps it, and the browser sends no body on a GET
      data: null,
      validateStatus: (status) => (status >= 200 && status < 300) || status === 304,
    });
    if (response.status === 304) {
      return { ...response, data: saved.data };
    }
    if (response.headers.etag) {
      try {
        localStorage.setItem(
          NITAOP_RATES_KEY,
          JSON.stringify({ etag: response.headers.etag, data: response.data })
        );
      } catch {
        //not kept; the next visit downloads the rates again
      }
    }
    return response;
  }

  validatePractitioner(practitioner, captchaStore) {
    const applicationUuid = captchaStore.applicationUuid;
    const captchaToken = captchaStore.captchaToken;

    const jsonPayload = {
      applicationUuid: applicationUuid,
      requestUuid: uuidv4(),
      firstName: practitioner.pracFirstName,
      lastName: practitioner.pracLastName,
      number: practitioner.pracNumber,
      doctor: true,
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_PRAC_API === "true") {
      console.log("Development Mode: Mock validatePractitioner API");
      console.log("payload:", jsonPayload);
      return Promise.resolve({
        data: { returnCode: "0" },
      });
    }

    const headers = this._getHeaders(captchaToken);
    return this._sendPostRequest(
      `${VALIDATE_PRACTITIONER_URL}/${applicationUuid}`,
      jsonPayload,
      headers
    );
  }

  validatePatient(patient, captchaStore) {
    const applicationUuid = captchaStore.applicationUuid;
    const captchaToken = captchaStore.captchaToken;

    const jsonPayload = {
      uuid: applicationUuid,
      person: {
        lastName: patient.patientLastName,
        firstName: patient.patientFirstInitial,
        phn: stripSpaces(patient.patientPhn),
        birthDate: formatISODate(patient.patientBirthdate),
      },
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_PATIENT_API === "true") {
      console.log("Development Mode: Mock validatePatient API");
      console.log("payload:", jsonPayload);
      return Promise.resolve({
        data: { returnCode: "success" },
      });
    }

    const headers = this._getHeaders(captchaToken);
    return this._sendPostRequest(
      `${VALIDATE_PATIENT_URL}/${applicationUuid}`,
      jsonPayload,
      headers
    );
  }

  sendAttachments(documents, captchaStore) {
    //if any upload rejects, the whole sendAttachments() call rejects
    return Promise.all(documents.map((image) => this._sendAttachment(image, captchaStore)));
  }

  _formatIndividuals(individuals) {
    let results = [];
    if (!individuals || individuals.length === 0) {
      return results;
    }

    for (const individual of individuals) {
      results.push({
        individualClaimDate: formatISODate(individual.individualServiceDate),
        phn: stripSpaces(individual.phn),
        // feeItem: individual.individualFeeItem,
      });
    }

    return results;
  }

  _formatAttachments(attachments) {
    if (!attachments || attachments.length === 0) {
      return [];
    }

    return attachments.map((attachment, index) => ({
      attachmentDocumentType: "SUPPORTDOCUMENT",
      attachmentUuid: attachment.uuid,
      attachmentOrder: index,
    }));
  }

  /**
   * Submit inProv claims
   *
   * @param {Object} formData
   * @param {*} formData.practitioner
   * @param {*} formData.patient
   * @param {*} formData.medicalInfo
   * @param {*} formData.documents consultation report images
   * @param {*} captchaStore
   * @param {*} declarations
   * @returns
   */
  submitAuthInProvForm(
    { practitioner, patient, medicalInfo, documents },
    captchaStore,
    declarations
  ) {
    const captchaToken = captchaStore.captchaToken;
    const attachments = this._formatAttachments(documents);

    const payload = {
      applicationId: captchaStore.applicationUuid,
      submissionDate: formatISODate(new Date()),

      patientFirstName: patient.patientFirstInitial,
      patientLastName: patient.patientLastName,
      patientPhn: stripSpaces(patient.patientPhn),
      patientBirthDate: formatISODate(patient.patientBirthdate),

      practitionerFirstName: practitioner.pracFirstName,
      practitionerLastName: practitioner.pracLastName,
      practitionerNumber: practitioner.pracNumber,

      feeItems: medicalInfo.feeItems || undefined,
      proposedSurgicalProcedure: medicalInfo.proposedProcedure || undefined,
      previousSurgeryDate: formatISODate(medicalInfo.previousSurgeryDate),
      traumaDate: formatISODate(medicalInfo.traumaDate),
      consulatationReportDescription: medicalInfo.description || undefined,

      declaration: declarations?.declarationAccuracy,

      supportingDocumentsFor: "AUTHINPROV",
      attachments,
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_SUBMIT_API === "true") {
      console.log("Development Mode: Mock AuthInProv API");
      console.log("payload:", payload);
      return Promise.resolve({
        data: { returnCode: "success" },
      });
    }

    const headers = this._getHeaders(captchaToken);
    return this._sendPostRequest(
      `${SUBMIT_INPROV_FORM_URL}/${captchaStore.applicationUuid}`,
      payload,
      headers
    );
  }

  /**
   * Submit OverAge claims
   *
   * @param {Object} formData
   * @param {*} formData.practitioner
   * @param {*} formData.claimsInfo
   * @param {*} formData.documents claim support document images
   * @param {*} formData.individuals
   * @param {*} captchaStore
   * @param {*} declarations
   * @returns
   */
  submitOverAgeForm(
    { practitioner, claimsInfo, documents, individuals },
    captchaStore,
    declarations
  ) {
    const captchaToken = captchaStore.captchaToken;

    const attachments = this._formatAttachments(documents);
    const formattedIndividuals = this._formatIndividuals(individuals);

    const dateType = claimsInfo.dateType;
    let claimFromDate = formatISODate(claimsInfo.claimFromDate) || null;
    let claimToDate = formatISODate(claimsInfo.claimToDate) || null;
    const claimServiceDate = formatISODate(claimsInfo.claimServiceDate);
    claimFromDate = dateType == "date" ? claimServiceDate : claimFromDate;
    claimToDate = dateType == "date" ? claimServiceDate : claimToDate;

    const payload = {
      applicationId: captchaStore.applicationUuid,
      submissionDate: formatISODate(new Date()),

      practitionerFirstName: practitioner.pracFirstName,
      practitionerLastName: practitioner.pracLastName,
      practitionerNumber: practitioner.pracNumber,
      practitionerPayeeNumber: practitioner.payeeNumber,
      dataCenterNumber: practitioner.dataCenterNumber || undefined,
      contactPhoneNumber: stripPhoneFormatting(practitioner.contactPhoneNumber) || undefined,
      preferredContactMethod: practitioner.preferredContactMethod || undefined,
      faxNumber: stripPhoneFormatting(practitioner.faxNumber) || undefined,

      dateType: claimsInfo.dateType || undefined,
      claimFromDate,
      claimToDate,

      approximateClaimNumber: claimsInfo.approximateClaimNumber || undefined,
      approximateDollarValue: claimsInfo.approximateDollarValue || undefined,
      feeItems: claimsInfo.feeItems || undefined,
      detailedExplanation: claimsInfo.detailedExplanation || undefined,

      declaration1: declarations?.declarationAccuracy,
      declaration2: declarations?.declarationValidity,
      signature: "Y",
      supportingDocumentsFor: "OVERAGE",

      individuals: formattedIndividuals,
      attachments,
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_SUBMIT_API === "true") {
      console.log("Development Mode: Mock OverAge API");
      console.log("payload:", payload);
      return Promise.resolve({
        data: { returnCode: "success" },
      });
    }

    const headers = this._getHeaders(captchaToken);
    return this._sendPostRequest(
      `${SUBMIT_OVERAGE_FORM_URL}/${captchaStore.applicationUuid}`,
      payload,
      headers
    );
  }

  //the NITAOP date-time format, e.g. 2000-11-22-15:25.123
  _formatNitaopDateTime(date) {
    return format(date, "yyyy-MM-dd-HH:mm.SSS");
  }

  //the trip date with its 12-hour time as one date-time; undefined when any part is missing or invalid.
  //12 AM and 00 AM are 00:xx and 12 PM and 00 PM are 12:xx
  _formatTripDateTime(date, hour, minute, meridiem) {
    if (!(date instanceof Date) || !isValid(date) || !/^\d{1,2}$/.test(hour)) {
      return undefined;
    }
    if (!/^\d{1,2}$/.test(minute) || !["AM", "PM"].includes(meridiem)) {
      return undefined;
    }
    return this._formatNitaopDateTime(
      set(date, {
        hours: (Number(hour) % 12) + (meridiem === "PM" ? 12 : 0),
        minutes: Number(minute),
        seconds: 0,
        milliseconds: 0,
      })
    );
  }

  /**
   * Submit NITAOP claims
   *
   * @param {Object} formFields
   * @param {*} formFields.practitioner
   * @param {*} formFields.travel
   * @param {*} formFields.claims
   * @param {*} formFields.rates the rates loaded in Step 3, or null
   * @param {*} captchaStore
   * @param {*} declarations
   * @returns
   */
  submitNitaopForm({ practitioner, travel, claims, rates }, captchaStore, declarations) {
    const captchaToken = captchaStore.captchaToken;
    const isYes = (value) => String(value).toLowerCase() === "yes";
    const isReceivingFunding = isYes(practitioner.hasOtherFunding);
    const isIncidentals = isYes(claims.incidentalsOnly);

    const meals = {};
    for (const { key } of MEALS) {
      meals[`${key}Price`] = rateAmount(rates, key);
      meals[`${key}Number`] = count(claims[key]);
      meals[`${key}Total`] = quantityAmount(rates, claims[key], key);
    }

    const hotelCost = [
      { nights: claims.hotelNights, costPerNight: claims.hotelCostPerNight },
      ...claims.accommodations,
    ].map(({ nights, costPerNight }) => ({
      hotelNights: count(nights),
      costNight: formatAmount(costPerNight),
      totalAmount: hotelAmount(nights, costPerNight),
    }));

    const payload = {
      applicationId: captchaStore.applicationUuid,
      submissionDate: this._formatNitaopDateTime(new Date()),

      firstName: practitioner.pracFirstName,
      lastName: practitioner.pracLastName,
      number: practitioner.pracNumber,
      payeeNumber: practitioner.paymentNumber,
      specialty: practitioner.specialty || undefined,
      phone: stripPhoneFormatting(practitioner.contactPhoneNumber),
      email: practitioner.email,
      street: practitioner.streetAddress,
      city: practitioner.city,
      postalCode: stripSpaces(practitioner.postalCode),
      province: practitioner.province,
      isReceivingFunding,
      fundingSource: (isReceivingFunding && practitioner.otherFundingSource) || undefined,
      isScheduleOnCall: isYes(practitioner.isOnCall),

      healthAuthority: travel.healthAuthority,
      travelDetails: travel.trips.map((trip) => ({
        departureDateTime: this._formatTripDateTime(
          trip.date,
          trip.departureHour,
          trip.departureMinute,
          trip.departureMeridiem
        ),
        communityDeparted: trip.communityDeparted,
        communityArrived: trip.communityArrived,
        arrivalDateTime: this._formatTripDateTime(
          trip.date,
          trip.arrivalHour,
          trip.arrivalMinute,
          trip.arrivalMeridiem
        ),
        patientSeen: count(trip.patientsSeen),
      })),

      isHelicopter: isYes(claims.isHelicopter),
      airTravelExpenses: formatAmount(claims.airTravel),
      numberOfKm: formatAmount(claims.kilometres),
      amountPerKm: rateAmount(rates, "amountPerKm"),
      personalVehicle: quantityAmount(rates, claims.kilometres, "amountPerKm"),
      ferryExpenses: formatAmount(claims.ferryCost),
      additionalItems: claims.additionalItems.map(({ description, amount }) => ({
        description,
        amount: formatAmount(amount),
      })),
      hotelCost,
      ...meals,
      isIncidentals,
      incidentalsPrice: rateAmount(rates, "incidental"),
      incidentalsTotal: incidentalsAmount(claims, rates),

      attachments: this._formatAttachments(claims.documents).map((attachment) => ({
        ...attachment,
        //the NITAOP API counts from 1 and takes the order as a string
        attachmentOrder: String(attachment.attachmentOrder + 1),
      })),
      notes: claims.note || undefined,
      declaration1: declarations?.declarationAccuracy,
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_SUBMIT_API === "true") {
      console.log("Development Mode: Mock submitNitaopForm API");
      console.log("payload:", payload);
      return Promise.resolve({
        data: { returnCode: "success" },
      });
    }

    const headers = this._getHeaders(captchaToken);
    return this._sendPostRequest(
      `${SUBMIT_NITAOP_FORM_URL}/${captchaStore.applicationUuid}`,
      payload,
      headers
    );
  }

  /*
   * Submit Pre-auth & Regular Claims
   *
   * @param {Object} formData
   * @param {*} formData.practitioner
   * @param {*} formData.patient
   * @param {*} formData.documents patient support document images
   * @param {*} captchaStore
   * @param {*} declarations
   * @returns
   */
  submitClaimsForm({ practitioner, patient, documents }, captchaStore, declarations) {
    const captchaToken = captchaStore.captchaToken;

    //the database stored procedure checks for these two keywords in order to sort documents
    //so the API payloads need to match them exactly
    let supportingDocumentsCode;
    if (patient.documentsCategory === "pre-auth") {
      supportingDocumentsCode = "PREAUTHORIZATION";
    } else {
      supportingDocumentsCode = "CORRESPONDENCE";
    }

    const finalAttachments = this._formatAttachments(documents);

    const jsonPayload = {
      applicationId: captchaStore.applicationUuid,
      submissionDate: formatISODate(new Date()),
      practitionerFirstName: practitioner.pracFirstName,
      practitionerLastName: practitioner.pracLastName,
      practitionerNumber: practitioner.pracNumber,
      practitionerPayeeNumber: practitioner.payeeNumber,
      patientFirstInitial: patient.patientFirstInitial[0],
      patientLastName: patient.patientLastName,
      patientPhn: stripSpaces(patient.patientPhn),
      patientBirthDate: formatISODate(patient.patientBirthdate),
      adjudicatorFirstName: patient.adjFirstName,
      adjudicatorLastName: patient.adjLastName,

      declaration1: declarations?.declarationAccuracy,
      declaration2: declarations?.declarationValidity,

      supportingDocumentsFor: supportingDocumentsCode,
      attachments: finalAttachments,
    };

    // Mock live API in Dev mode
    if (import.meta.env.VITE_MOCK_SUBMIT_API === "true") {
      console.log("Development Mode: Mock submitClaimsForm API");
      console.log("payload:", jsonPayload);
      return Promise.resolve({
        data: { returnCode: "success" },
      });
    }

    const headers = this._getHeaders(captchaToken);

    return this._sendPostRequest(
      `${SUBMIT_FORM_URL}/${captchaStore.applicationUuid}`,
      jsonPayload,
      headers
    );
  }

  _sendAttachment(image, captchaStore) {
    const programArea = "claims";
    const docType = "SupportDocument";

    const url = `${SUBMIT_ATTACHMENT_URL}/${captchaStore.applicationUuid}/attachments/${image.uuid}?programarea=${programArea}&attachmentDocumentType=${docType}&contentType=image/jpeg&imageSize=${image.size}`;
    const headers = this._getAttachmentHeaders(captchaStore.captchaToken);

    if (import.meta.env.VITE_MOCK_SUBMIT_API === "true") {
      console.log("Development Mode: Mock sendAttachment API");
      console.log("Data Size: ", image.size);
      return Promise.resolve({
        data: { returnCode: "0" },
      });
    }

    let blob;

    //the file uploader component stores the uploaded image data in the Vue store data as a JSON string
    //this code converts that string to a blob so the API can handle it

    if (image && typeof image.source === "string") {
      const binary = atob(image.source.split(",")[1]);
      blob = new Blob([Uint8Array.from(binary, (c) => c.charCodeAt(0))], {
        type: "image/jpeg",
      });
    }

    //then we return a promise that resolves if the image upload call is successful
    //or rejects if it catches an error or receives a returnCode other than "success"
    return new Promise((resolve, reject) => {
      this._sendPostRequest(url, blob, headers)
        .then((response) => {
          if (response && response.data && response.data.returnCode === "success") {
            resolve(response.data);
          } else {
            reject({
              imageUuid: image && image.uuid,
              size: image && image.size,
              programArea,
              docType,
              token: captchaStore.captchaToken,
              // getting status in ReviewPage.vue depends on response.data.response being under error.response
              response: response && response.data && response.data.response,
              // actual response from individual post request for extra detail
              _response: response,
            });
          }
        })
        .catch((error) => {
          reject({
            imageUuid: image && image.uuid,
            size: image && image.size,
            programArea,
            docType,
            token: captchaStore.captchaToken,
            error,
          });
        });
    });
  }

  _getHeaders(token) {
    return {
      "Content-Type": "application/json",
      "Response-Type": "application/json",
      "X-Authorization": "Bearer " + token,
    };
  }

  _getAttachmentHeaders(token) {
    return {
      "Content-Type": "image/jpeg",
      "Response-Type": "application/json",
      "X-Authorization": "Bearer " + token,
    };
  }

  _sendPostRequest(url, payload, headers) {
    return axios.post(url, payload, { headers });
  }
}

export default new ApiService();
