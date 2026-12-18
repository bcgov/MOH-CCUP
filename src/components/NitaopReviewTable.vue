<template>
  <div class="review-grid">
    <section class="area-practitioner">
      <div class="review-heading">
        <h2 class="h3 mb-0">Practitioner</h2>
        <button
          v-if="showEditButtons"
          type="button"
          class="btn btn-link edit-link"
          data-cy="edit-practitioner"
          aria-label="Edit practitioner"
          @click="edit(routes.NITAOP_PRACTITIONER_INFO.path)"
        >
          Edit<IconPencil
            class="edit-icon"
            color="currentColor"
          />
        </button>
      </div>
      <div class="review-body">
        <div
          v-for="row in practitionerRows"
          :key="row.label"
          class="review-row"
        >
          <span>{{ row.label }}</span>
          <strong :data-cy="row.cypressId">{{ row.value }}</strong>
        </div>
      </div>
    </section>

    <section class="area-travel">
      <div class="review-heading">
        <h2 class="h3 mb-0">Travel</h2>
        <button
          v-if="showEditButtons"
          type="button"
          class="btn btn-link edit-link"
          data-cy="edit-travel"
          aria-label="Edit travel"
          @click="edit(routes.NITAOP_STEP_2.path)"
        >
          Edit<IconPencil
            class="edit-icon"
            color="currentColor"
          />
        </button>
      </div>
      <div class="review-body">
        <h3 class="review-subheading fw-bold">Health Authority</h3>
        <RadioComponent
          id="review-health-authority"
          :model-value="travel.healthAuthority"
          aria-label="Health Authority"
          name="review-health-authority"
          :items="HEALTH_AUTHORITY_OPTIONS"
          cypress-id="review-health-authority"
          :disabled="true"
        />
        <div
          v-for="(trip, index) in travel.trips"
          :key="trip.id"
          class="mt-3"
        >
          <h3 class="review-subheading fw-bold">Travel entry # {{ index + 1 }}</h3>
          <div class="review-row">
            <span>Date</span>
            <strong :data-cy="`review-trip-date-${index}`">{{
              formatDateDisplay(trip.date)
            }}</strong>
          </div>
          <div class="review-row">
            <span>From community</span>
            <strong :data-cy="`review-trip-departed-${index}`">{{ trip.communityDeparted }}</strong>
          </div>
          <div class="review-row">
            <span>Departure time</span>
            <strong :data-cy="`review-trip-departure-time-${index}`">
              {{ formatTime(trip.departureHour, trip.departureMinute, trip.departureMeridiem) }}
            </strong>
          </div>
          <div class="review-row">
            <span>To community</span>
            <strong :data-cy="`review-trip-arrived-${index}`">{{ trip.communityArrived }}</strong>
          </div>
          <div class="review-row">
            <span>Arrival time</span>
            <strong :data-cy="`review-trip-arrival-time-${index}`">
              {{ formatTime(trip.arrivalHour, trip.arrivalMinute, trip.arrivalMeridiem) }}
            </strong>
          </div>
          <div class="review-row">
            <span>Patients seen</span>
            <strong :data-cy="`review-trip-patients-${index}`">{{
              count(trip.patientsSeen)
            }}</strong>
          </div>
        </div>
      </div>
    </section>

    <section class="area-claims">
      <div class="review-heading">
        <h2 class="h3 mb-0">Reimbursement claims</h2>
        <button
          v-if="showEditButtons"
          type="button"
          class="btn btn-link edit-link"
          data-cy="edit-claims"
          aria-label="Edit reimbursement claims"
          @click="edit(routes.NITAOP_STEP_3.path)"
        >
          Edit<IconPencil
            class="edit-icon"
            color="currentColor"
          />
        </button>
      </div>
      <div class="review-body">
        <h3 class="review-subheading fw-bold">Travel</h3>
        <div class="review-row">
          <span>Is this air travel by helicopter</span>
          <strong data-cy="review-helicopter">{{ yesNo(claims.isHelicopter) }}</strong>
        </div>
        <div class="review-row">
          <span>Air Travel</span>
          <strong data-cy="review-air-travel">$ {{ formatAmount(claims.airTravel) }}</strong>
        </div>
        <div class="review-row">
          <span>
            Personal vehicle travel:
            <strong data-cy="review-kilometres">{{ count(claims.kilometres) }}</strong> km X $
            {{ rateAmount(rates, "amountPerKm") }}
          </span>
          <strong data-cy="review-personal-vehicle">
            $ {{ quantityAmount(rates, claims.kilometres, "amountPerKm") }}
          </strong>
        </div>
        <div class="review-row">
          <span>Ferry cost</span>
          <strong data-cy="review-ferry">$ {{ formatAmount(claims.ferryCost) }}</strong>
        </div>
        <div
          v-for="(item, index) in claims.additionalItems"
          :key="item.id"
          class="review-row"
        >
          <span>{{ item.description }}</span>
          <strong :data-cy="`review-additional-item-${index}`">
            $ {{ formatAmount(item.amount) }}
          </strong>
        </div>

        <h3 class="review-subheading fw-bold mt-4">Accommodation</h3>
        <div
          v-for="(hotel, index) in hotels"
          :key="index"
          class="review-row"
        >
          <span>Hotel #{{ index + 1 }}</span>
          <strong :data-cy="`review-hotel-${index}`">
            $ {{ hotelAmount(hotel.nights, hotel.costPerNight) }}
          </strong>
        </div>

        <h3 class="review-subheading fw-bold mt-4">Meal allowances</h3>
        <div
          v-for="meal in MEALS"
          :key="meal.key"
          class="meal-row"
        >
          <span>{{ meal.label }}</span>
          <span>${{ rateAmount(rates, meal.key) }}</span>
          <span>X</span>
          <strong :data-cy="`review-meal-${meal.key}-number`">{{ count(claims[meal.key]) }}</strong>
          <strong :data-cy="`review-meal-${meal.key}-total`">
            $ {{ quantityAmount(rates, claims[meal.key], meal.key) }}
          </strong>
        </div>
        <div class="meal-row">
          <span>Incidentals (only if no meals)</span>
          <span>${{ rateAmount(rates, "incidental") }}</span>
          <span>X</span>
          <strong data-cy="review-incidentals-number">
            {{ claims.incidentalsOnly === "Yes" ? 1 : 0 }}
          </strong>
          <strong data-cy="review-incidentals-total">
            $ {{ incidentalsAmount(claims, rates) }}
          </strong>
        </div>

        <h3 class="review-subheading fw-bold mt-4">Receipts to support expenses</h3>
        <div class="review-row">
          <span>Documents uploaded</span>
          <strong data-cy="review-documents">{{ claims.documents.length }}</strong>
        </div>

        <h3 class="review-subheading fw-bold mt-4">Additional notes provided</h3>
        <p
          class="review-note mb-0"
          data-cy="review-note"
        >
          {{ claims.note }}
        </p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed } from "vue";
import { useRouter } from "vue-router";
import { IconPencil, RadioComponent, getProvinceNameByCode } from "common-lib-vue";
import { routes } from "@/router/index.js";
import pageStateService from "@/services/page-state-service.js";
import { useNitaopStore } from "@/stores/nitaopStore";
import { MEALS } from "@/constants/nitaop-rates.js";
import { HEALTH_AUTHORITY_OPTIONS } from "@/constants/nitaop-health-authorities.js";
import { formatDateDisplay } from "@/helpers/date.js";
import { formatAmount } from "@/helpers/money.js";
import {
  count,
  hotelAmount,
  incidentalsAmount,
  quantityAmount,
  rateAmount,
} from "@/helpers/nitaop-amounts.js";
import { scrollTo } from "@/helpers/scroll";

defineProps({
  showEditButtons: {
    type: Boolean,
    default: false,
  },
});

const router = useRouter();
const store = useNitaopStore();
const practitioner = computed(() => store.formFields.practitioner);
const travel = computed(() => store.formFields.travel);
const claims = computed(() => store.formFields.claims);
const rates = computed(() => store.rates);

//the main hotel row, then each additional accommodation
const hotels = computed(() => [
  { nights: claims.value.hotelNights, costPerNight: claims.value.hotelCostPerNight },
  ...claims.value.accommodations,
]);

//Step 1 stores "yes" and "no", Step 3 stores "Yes" and "No"
const yesNo = (value) => ({ yes: "Yes", no: "No" })[String(value).toLowerCase()] ?? "";

//08:05 AM; blank until the trip has an hour
const formatTime = (hour, minute, meridiem) => {
  return hour
    ? `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${meridiem}`
    : "";
};

const practitionerRows = computed(() => {
  const p = practitioner.value;
  return [
    { label: "First name", value: p.pracFirstName, cypressId: "review-prac-first-name" },
    { label: "Last name", value: p.pracLastName, cypressId: "review-prac-last-name" },
    { label: "MSP practitioner number", value: p.pracNumber, cypressId: "review-prac-number" },
    { label: "MSP payment number", value: p.paymentNumber, cypressId: "review-payment-number" },
    { label: "Specialty (if applicable)", value: p.specialty, cypressId: "review-specialty" },
    { label: "Contact phone number", value: p.contactPhoneNumber, cypressId: "review-phone" },
    { label: "Email address", value: p.email, cypressId: "review-email" },
    { label: "Full street address", value: p.streetAddress, cypressId: "review-street" },
    { label: "City", value: p.city, cypressId: "review-city" },
    { label: "Province", value: getProvinceNameByCode(p.province), cypressId: "review-province" },
    { label: "Postal code", value: p.postalCode, cypressId: "review-postal-code" },
    {
      label: "Are you receiving funding for travel expense?",
      value: yesNo(p.hasOtherFunding),
      cypressId: "review-has-other-funding",
    },
    {
      label: "If \u201cYes\u201d, from where?",
      value: p.otherFundingSource,
      cypressId: "review-other-funding-source",
    },
    {
      label: "Are you scheduled to be on call?",
      value: yesNo(p.isOnCall),
      cypressId: "review-is-on-call",
    },
  ];
});

const edit = (toPath) => {
  pageStateService.setPageComplete(toPath);
  pageStateService.visitPage(toPath);
  router.push(toPath);
  scrollTo(0);
};
</script>

<style scoped>
.review-grid {
  display: grid;
  gap: 1.5rem;
  grid-template-areas:
    "practitioner"
    "travel"
    "claims";
}
.area-practitioner {
  grid-area: practitioner;
}
.area-travel {
  grid-area: travel;
}
.area-claims {
  grid-area: claims;
}
@media (min-width: 992px) {
  /* Travel sits beside the other two, as in the design */
  .review-grid {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto 1fr;
    grid-template-areas:
      "practitioner travel"
      "claims travel";
    align-items: start;
  }
}
.review-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
.review-body {
  padding: 1rem 1.25rem;
  background: var(--bs-gray-100);
}
/* body size, as in the design; the theme's h3 is about 1.34rem */
.review-subheading {
  font-size: 1rem;
}
.review-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  padding: 0.25rem 0;
  overflow-wrap: anywhere;
}
.meal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 4.5rem 1rem 2rem 5.5rem;
  gap: 0.5rem;
  padding: 0.125rem 0;
}
.review-note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.edit-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0;
  font-weight: 700;
  color: inherit;
  text-decoration: none;
}
.edit-link:focus-visible {
  outline: 3px solid var(--bs-primary);
  outline-offset: 2px;
}
/* the lib greys out disabled radio labels (#aaa) and circles (#bbb), under 4.5:1 and 3:1 here */
.review-body :deep([type="radio"]:disabled + label) {
  color: var(--bs-body-color);
}
.review-body :deep([type="radio"]:disabled + label::before) {
  border-color: #606060;
}
.edit-icon {
  width: 1rem;
  height: 1rem;
}
</style>
