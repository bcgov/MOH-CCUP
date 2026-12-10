<template>
  <ProgressBar
    :routes="nitaopRoutes"
    :current-path="$route.path"
  />
  <PageContent>
    <main
      class="container nitaop-page pt-3 pt-sm-5 mb-5"
      @click="selectDefault($event.target)"
      @focusin="selectDefault($event.target)"
    >
      <h1 class="mb-0">Reimbursement claims</h1>
      <hr class="mt-0" />
      <FieldError :show="ratesError">
        The reimbursement rates could not be loaded, so this page cannot be continued. Try again
        later.
      </FieldError>

      <section class="ps-md-5">
        <h2>Travel</h2>
        <p class="mb-0">
          Copies of all receipts are required, except for &ldquo;Personal vehicle travel&rdquo;.
        </p>
        <hr class="mt-0" />
        <RadioComponent
          id="helicopter"
          :model-value="claims.isHelicopter"
          label="Is this air travel by helicopter?"
          class="mt-3 ms-md-3"
          name="helicopter"
          :required="true"
          :items="yesNoOptions"
          cypress-id="helicopter"
          @input="
            setClaim('isHelicopter', $event);
            v$.claims.isHelicopter.$touch();
          "
        />
        <FieldError
          class="ms-md-3"
          :show="v$.claims.isHelicopter.$dirty && v$.claims.isHelicopter.$invalid"
        >
          Select Yes or No for air travel by helicopter.
        </FieldError>

        <div class="ms-md-3">
          <div class="claim-row">
            <div class="claim-lead">
              <label
                class="claim-label"
                for="air-travel"
              >
                Air Travel
              </label>
            </div>
            <CurrencyInput
              id="air-travel"
              cypress-id="air-travel"
              class-name="claim-field"
              :model-value="claims.airTravel"
              :required="true"
              :is-cents-enabled="true"
              :is-empty-cents-appended="true"
              :input-style="smallStyles"
              @input="setClaim('airTravel', $event)"
              @blur="v$.claims.airTravel.$touch()"
            />
          </div>
          <FieldError :show="v$.claims.airTravel.$dirty && v$.claims.airTravel.$invalid">
            Air travel must be from $0.00 to $99,999.99.
          </FieldError>

          <div class="claim-row">
            <div class="claim-lead">
              <label
                class="claim-label"
                for="kilometres"
              >
                Personal vehicle travel. # of km
              </label>
              <NumberInput
                id="kilometres"
                cypress-id="kilometres"
                class-name="claim-field"
                :model-value="claims.kilometres"
                :maxlength="'6'"
                :required="true"
                :input-style="extraSmallStyles"
                @input="setClaim('kilometres', $event)"
                @blur="v$.claims.kilometres.$touch()"
              />
              <span class="claim-unit">
                X {{ rateLabel("amountPerKm") }} (includes cost of gas)
              </span>
            </div>
            <CurrencyInput
              id="personal-vehicle-amount"
              label="Personal vehicle travel amount"
              class-name="claim-field"
              :model-value="amount(claims.kilometres, 'amountPerKm')"
              :readonly="true"
              :input-style="smallStyles"
            />
          </div>
          <FieldError :show="v$.claims.kilometres.$dirty && v$.claims.kilometres.$invalid">
            Number of kilometres must be from 0.00 to 999.99.
          </FieldError>

          <div class="claim-row">
            <div class="claim-lead">
              <label
                class="claim-label"
                for="ferry-cost"
              >
                Ferry cost
              </label>
            </div>
            <CurrencyInput
              id="ferry-cost"
              cypress-id="ferry-cost"
              class-name="claim-field"
              :model-value="claims.ferryCost"
              :required="true"
              :is-cents-enabled="true"
              :is-empty-cents-appended="true"
              :input-style="smallStyles"
              @input="setClaim('ferryCost', $event)"
              @blur="v$.claims.ferryCost.$touch()"
            />
          </div>
          <FieldError :show="v$.claims.ferryCost.$dirty && v$.claims.ferryCost.$invalid">
            Ferry cost must be from $0.00 to $999.99.
          </FieldError>
        </div>

        <p class="mt-3 mb-0">If needed, add an itemized row: e.g. parking, taxi, car rental.</p>
        <hr class="mt-0" />
        <div class="ms-md-3">
          <NitaopAdditionalItem
            v-for="(item, index) in claims.additionalItems"
            :key="item.id"
            :prop-data="item"
            :index="index"
          />
        </div>
        <ButtonComponent
          v-if="claims.additionalItems.length < MAX_CLAIM_ROWS"
          cypress-id="add-additional-item"
          label="Add row"
          class="claim-button mt-3 ms-md-3"
          :color="'white'"
          @click="store.addAdditionalItem()"
        />
      </section>

      <section class="ps-md-5">
        <h2 class="mt-4">Accommodation</h2>
        <p class="mb-0">According to government rates - see NITAOP Accommodation Guide</p>
        <hr class="mt-0" />
        <div class="ms-md-3">
          <div class="claim-row">
            <div class="claim-lead">
              <span
                class="claim-label"
                aria-hidden="true"
              >
                Hotel
              </span>
              <DigitInput
                id="hotel-nights"
                label="Hotel nights"
                cypress-id="hotel-nights"
                class-name="claim-field"
                :model-value="claims.hotelNights"
                :maxlength="'2'"
                :required="true"
                :input-style="extraSmallStyles"
                @input="setClaim('hotelNights', $event)"
                @blur="v$.claims.hotelNights.$touch()"
              />
              <span
                class="claim-unit"
                aria-hidden="true"
              >
                nights X
              </span>
              <CurrencyInput
                id="hotel-cost-per-night"
                label="Hotel cost per night"
                cypress-id="hotel-cost-per-night"
                class-name="claim-field"
                :model-value="claims.hotelCostPerNight"
                :required="true"
                :is-cents-enabled="true"
                :is-empty-cents-appended="true"
                :input-style="smallStyles"
                @input="setClaim('hotelCostPerNight', $event)"
                @blur="v$.claims.hotelCostPerNight.$touch()"
              />
              <span
                class="claim-unit"
                aria-hidden="true"
              >
                / per night
              </span>
            </div>
            <CurrencyInput
              id="hotel-total"
              label="Total hotel cost"
              class-name="claim-field"
              :model-value="hotelTotal"
              :readonly="true"
              :input-style="smallStyles"
            />
          </div>
          <FieldError :show="v$.claims.hotelNights.$dirty && v$.claims.hotelNights.$invalid">
            Hotel nights must be a whole number from 0 to 99.
          </FieldError>
          <FieldError
            :show="v$.claims.hotelCostPerNight.$dirty && v$.claims.hotelCostPerNight.$invalid"
          >
            Hotel cost per night must be from $0.00 to $999.99.
          </FieldError>

          <NitaopAccommodation
            v-for="(accommodation, index) in claims.accommodations"
            :key="accommodation.id"
            :prop-data="accommodation"
            :index="index"
          />
        </div>
        <ButtonComponent
          v-if="claims.accommodations.length < MAX_CLAIM_ROWS"
          cypress-id="add-accommodation"
          label="Add accommodation"
          class="claim-button mt-3 ms-md-3"
          :color="'white'"
          @click="store.addAccommodation()"
        />
      </section>

      <section class="ps-md-5">
        <h2 class="mt-4">Meal allowances</h2>
        <p class="mb-0">
          No receipts are required to claim the allowance for meals and incidentals.
        </p>
        <hr class="mt-0" />
        <div class="d-xl-flex gap-4">
          <div class="flex-shrink-0">
            <div class="ms-md-3">
              <template
                v-for="meal in MEALS"
                :key="meal.key"
              >
                <div class="claim-row">
                  <div class="claim-lead">
                    <label
                      class="claim-label"
                      :for="`meal-${meal.key}`"
                    >
                      {{ meal.label }}
                    </label>
                    <span class="claim-unit ms-auto">{{ rateLabel(meal.key) }} X</span>
                    <DigitInput
                      :id="`meal-${meal.key}`"
                      :cypress-id="`meal-${meal.key}`"
                      class-name="claim-field"
                      :model-value="claims[meal.key]"
                      :maxlength="'2'"
                      :required="true"
                      :input-style="extraSmallStyles"
                      @input="setClaim(meal.key, $event)"
                      @blur="v$.claims[meal.key].$touch()"
                    />
                  </div>
                  <CurrencyInput
                    :id="`meal-${meal.key}-amount`"
                    :label="`${meal.label} amount`"
                    class-name="claim-field"
                    :model-value="amount(claims[meal.key], meal.key)"
                    :readonly="true"
                    :input-style="smallStyles"
                  />
                </div>
                <FieldError :show="v$.claims[meal.key].$dirty && v$.claims[meal.key].$invalid">
                  {{ meal.label }} must be a whole number from 0 to 99.
                </FieldError>
              </template>

              <div class="claim-row">
                <div class="claim-lead">
                  <span
                    id="incidentals-label"
                    class="claim-label"
                  >
                    Incidentals (only if no meals)
                  </span>
                  <span class="claim-unit ms-auto">{{ rateLabel("incidental") }}</span>
                </div>
                <CurrencyInput
                  id="incidental-amount"
                  label="Incidental amount"
                  class-name="claim-field"
                  :model-value="incidentalAmount"
                  :readonly="true"
                  :input-style="smallStyles"
                />
              </div>
              <RadioComponent
                id="incidentals-only"
                :model-value="claims.incidentalsOnly"
                aria-labelledby="incidentals-label"
                name="incidentals-only"
                :disabled="hasMeals"
                :items="yesNoOptions"
                cypress-id="incidentals-only"
                @input="setClaim('incidentalsOnly', $event)"
              />
            </div>
          </div>
          <div>
            <div class="info-box rounded p-3 mt-3">
              <p class="fw-bold">Notice</p>
              <p>Breakfast may only be claimed when on travel status before 7:00 a.m.</p>
              <p>Lunch may only be claimed when on travel status before 12:00 p.m.</p>
              <p>Dinner may only be claimed when on travel status after 6:00 p.m.</p>
              <p class="mb-0">Any meal provided at no cost shall not be claimed.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="ps-md-5">
        <h2 class="mt-4">Receipts to support your expenses</h2>
        <p class="mb-0">
          Add the individual receipts for each travel expense, except for &ldquo;Personal vehicle
          travel&rdquo; and meal allowances.
        </p>
        <hr class="mt-0" />
        <div class="row mt-3 ms-md-1">
          <div class="col-md-7">
            <FileUploader
              id="receipts"
              :max-image-count="32"
              :model-value="claims.documents"
              @update:model-value="setClaim('documents', $event)"
            />
          </div>
          <div class="col-md-5">
            <div class="info-box rounded p-3">
              <p class="fw-bold">Tip</p>
              <p>Scan the document, or take a photo of it.</p>
              <p>Make sure that it's:</p>
              <ul class="mb-0">
                <li>The entire document, from corner to corner</li>
                <li>Rotated correctly (not upside down or sideways)</li>
                <li>In focus and easy to read</li>
                <li>A JPG, PNG, GIF, BMP or PDF file</li>
              </ul>
            </div>
          </div>
        </div>
        <label
          class="mt-4 ms-md-3"
          for="note"
        >
          Any additional notes that you would like to provide
          <span class="fw-normal">(optional)</span>
        </label>
        <Textarea
          id="note"
          :model-value="claims.note"
          cypress-id="note"
          class="claim-field ms-md-3"
          :maxlength="'254'"
          :input-style="largeStyles"
          @input="setClaim('note', $event)"
        />
      </section>
    </main>
  </PageContent>
  <ContinueBar
    :button-label="'Continue'"
    :has-loader="isLoadingRates"
    cypress-id="continue-bar"
    @continue="validatePage()"
  />
</template>

<script setup>
import {
  PageContent,
  RadioComponent,
  ContinueBar,
  ButtonComponent,
  CurrencyInput,
  DigitInput,
  NumberInput,
  Textarea,
  FileUploader,
} from "common-lib-vue";
import { useVuelidate } from "@vuelidate/core";
import { required } from "@vuelidate/validators";
import { useCaptchaStore } from "@/stores/captchaStore";
import { MAX_CLAIM_ROWS, useNitaopStore } from "@/stores/nitaopStore";
import { nitaopRoutes, routes } from "@/router/index.js";
import ProgressBar from "@/components/ProgressBar.vue";
import NitaopAdditionalItem from "@/components/NitaopAdditionalItem.vue";
import NitaopAccommodation from "@/components/NitaopAccommodation.vue";
import FieldError from "@/components/FieldError.vue";
import pageStateService from "@/services/page-state-service.js";
import apiService from "@/services/api-service.js";
import logService from "@/services/log-service.js";
import { NITAOP_RATES } from "@/constants/nitaop-rates";
import { extraSmallStyles, largeStyles, smallStyles } from "@/constants/input-styles";
import { formatCents, multiplyToCents, toCents } from "@/helpers/money.js";
import { numberRangeValidator } from "@/helpers/validators.js";
import { scrollTo, scrollToError } from "@/helpers/scroll";

const yesNoOptions = [
  { id: "yes", label: "Yes", value: "Yes" },
  { id: "no", label: "No", value: "No" },
];
</script>

<script>
//each key is both the store field holding the quantity and the key of its rate in NITAOP_RATES
const MEALS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "breakfastLunch", label: "Breakfast and lunch" },
  { key: "breakfastDinner", label: "Breakfast and dinner" },
  { key: "lunchDinner", label: "Lunch and dinner" },
  { key: "breakfastLunchDinner", label: "Breakfast, lunch and dinner" },
];

const dollarsValidator = (max) => ({ amountRangeValidator: numberRangeValidator(0, max, 2) });
const quantityValidator = { quantityRangeValidator: numberRangeValidator(0, 99) };

//the rates by key and the response fields shown as 0.00, or null when the call failed; a rate the response lacks, or one outside its
//allowed range, shows as 0.00 so it can be found and fixed in the middleware
const parseRates = (data) => {
  //returnCode 0 is success; the middleware sends it as a number, its other endpoints as a string
  if (String(data?.returnCode) !== "0") {
    return null;
  }
  const zeroed = [];
  const rates = Object.fromEntries(
    Object.entries(NITAOP_RATES).map(([key, { field, max }]) => {
      const value = String(data.priceList?.[field]);
      if (numberRangeValidator(0, max, 2)(value)) {
        return [key, value];
      }
      zeroed.push(field);
      return [key, "0.00"];
    })
  );
  return { rates, zeroed };
};

export default {
  name: "NitaopReimbursementClaims",
  data() {
    return {
      v$: useVuelidate(),
      store: useNitaopStore(),
      ratesError: false,
    };
  },
  computed: {
    claims() {
      return this.store.formFields.claims;
    },
    //the parsed rates, kept in the store; null until loaded
    rates() {
      return this.store.rates;
    },
    isLoadingRates() {
      return !this.rates && !this.ratesError;
    },
    hasMeals() {
      return MEALS.some(({ key }) => Number(this.claims[key]) > 0);
    },
    hotelTotal() {
      return formatCents(multiplyToCents(this.claims.hotelNights, this.claims.hotelCostPerNight));
    },
    incidentalAmount() {
      return this.claims.incidentalsOnly === "Yes" && this.rates
        ? formatCents(toCents(this.rates.incidental))
        : "0.00";
    },
  },
  watch: {
    hasMeals(value) {
      if (value && this.claims.incidentalsOnly === "Yes") {
        this.setClaim("incidentalsOnly", "No");
      }
    },
  },
  created() {
    this.loadRates();
  },
  validations() {
    return {
      claims: {
        isHelicopter: { required },
        airTravel: dollarsValidator(99999.99),
        kilometres: dollarsValidator(999.99),
        ferryCost: dollarsValidator(999.99),
        hotelNights: quantityValidator,
        hotelCostPerNight: dollarsValidator(999.99),
        ...Object.fromEntries(MEALS.map(({ key }) => [key, quantityValidator])),
      },
    };
  },
  methods: {
    //a failed or invalid response is retried once; a second failure shows the error message
    async loadRates() {
      const { applicationUuid, captchaToken } = useCaptchaStore();
      for (let attempt = 0; attempt < 2 && !this.rates; attempt++) {
        try {
          const response = await apiService.getNitaopRates(captchaToken);
          const parsed = parseRates(response.data);
          if (!parsed) {
            logService.logError(applicationUuid, {
              event: "rates failure (getNtPrices returnCode)",
              response: response.data,
            });
            continue;
          }
          this.store.rates = parsed.rates;
          if (parsed.zeroed.length) {
            logService.logError(applicationUuid, {
              event: "rates shown as 0.00 (getNtPrices missing or out of range)",
              fields: parsed.zeroed,
              priceList: response.data.priceList,
            });
          }
        } catch (error) {
          //a network failure has no response; it ends in the same error message as a bad value
          logService.logError(applicationUuid, {
            event: "HTTP error (getNtPrices unexpected problem)",
            status: error.response?.status,
          });
        }
      }
      this.ratesError = !this.rates;
    },
    rateLabel(rateKey) {
      return this.rates ? `$${formatCents(toCents(this.rates[rateKey]))}` : "";
    },
    //quantity x the rate for rateKey, as dollars; 0.00 until the rates load
    amount(quantity, rateKey) {
      return formatCents(this.rates ? multiplyToCents(quantity, this.rates[rateKey]) : 0);
    },
    //number fields start at 0 or 1; select that on click or focus, or typed digits are added to it or refused
    selectDefault(input) {
      if (
        input.matches(".input-group input:not([readonly]), input[type='text']") &&
        Number(input.value) <= 1
      ) {
        //after the event: the browser places the caret, or clears a selection, once it ends
        setTimeout(() => input.select());
      }
    },
    //CurrencyInput emits undefined when it is blurred empty
    setClaim(fieldName, value) {
      this.store.updateFormField("claims", fieldName, value ?? "");
    },
    validatePage() {
      this.v$.$validate();

      if (!this.rates || this.v$.$error) {
        return scrollToError();
      }

      this.nextPage();
    },
    nextPage() {
      const toPath = routes.NITAOP_REVIEW_PAGE.path;
      pageStateService.setPageComplete(toPath);
      pageStateService.visitPage(toPath);
      this.$router.push(toPath);
      scrollTo(0);
    },
  },
};
</script>

<style scoped>
.info-box {
  background: var(--bs-gray-100);
}
</style>
