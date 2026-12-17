<template>
  <ProgressBar
    :routes="nitaopRoutes"
    :current-path="$route.path"
  />
  <PageContent>
    <main class="container mb-5">
      <h1 class="my-0">Review</h1>
      <hr class="mt-0" />
      <NitaopReviewTable :show-edit-buttons="true" />
      <h2 class="my-0 mt-5">Declaration of accuracy and validity</h2>
      <hr class="mt-0" />
      <div class="mt-1 row">
        <p>
          {{ declarationAccuracy }}
        </p>
        <p>
          {{ declarationValidity }}
        </p>
      </div>
      <div class="row px-3 fs-5">
        <CheckboxComponent
          id="practitioner-declaration-accuracy"
          v-model="review.isDeclarationAccuracy"
          cypress-id="practitioner-declaration-accuracy"
          :required="true"
          :label="pracFullName"
          @change="handleCheckBoxChange"
          @input="handleAPIValidationReset"
        />
      </div>
      <FieldError
        class="mt-3"
        :show="v$.review.isDeclarationAccuracy.$dirty && v$.review.isDeclarationAccuracy.$invalid"
      >
        Field is required.
      </FieldError>
      <div
        v-if="isSystemUnavailable"
        class="text-danger error my-4"
        aria-live="assertive"
      >
        Unable to continue, system unavailable. Please try again later.
      </div>
      <div
        v-if="isAPIValidationErrorShown"
        class="text-danger error my-4"
        aria-live="assertive"
      >
        There was a problem with your submission. Please try again.
      </div>
    </main>
  </PageContent>
  <ContinueBar
    :has-loader="isLoading"
    :button-label="'Submit'"
    cypress-id="continue-bar"
    @continue="validatePage()"
  />
</template>

<script setup>
import { useCaptchaStore } from "@/stores/captchaStore";
import { useNitaopStore } from "@/stores/nitaopStore";
import { useVuelidate } from "@vuelidate/core";
import { PageContent, ContinueBar, CheckboxComponent } from "common-lib-vue";
import NitaopReviewTable from "@/components/NitaopReviewTable.vue";
import FieldError from "@/components/FieldError.vue";
import { nitaopRoutes, routes } from "@/router/index.js";
import ProgressBar from "@/components/ProgressBar.vue";
import pageStateService from "@/services/page-state-service.js";
import { scrollTo, scrollToError } from "@/helpers/scroll";
import apiService from "@/services/api-service";
import logService from "@/services/log-service.js";

import { declarations } from "@/constants/declarations.js";
const declarationAccuracy = declarations.nitaop.declarationAccuracy;
const declarationValidity = declarations.nitaop.declarationValidity;
</script>

<script>
const requiredTrue = (value) => {
  return value === true;
};

export default {
  name: "NitaopReviewPage",
  data() {
    const store = useNitaopStore();
    return {
      v$: useVuelidate(),
      captchaStore: useCaptchaStore(),
      store,
      review: {
        isDeclarationAccuracy: store.formFields.review.isDeclarationAccuracy,
      },
      isLoading: false,
      isSystemUnavailable: false,
      isAPIValidationErrorShown: false,
    };
  },
  computed: {
    pracFullName() {
      const { pracFirstName, pracLastName } = this.store.formFields.practitioner;
      return [pracFirstName, pracLastName].filter(Boolean).join(" ");
    },
  },
  validations() {
    return {
      review: {
        isDeclarationAccuracy: {
          requiredTrue,
        },
      },
    };
  },
  methods: {
    validatePage() {
      //a second click while the first submission is still running must not send it again
      if (this.isLoading) {
        return;
      }
      this.v$.$validate();

      if (!this.v$.$error) {
        this.handleAttachments();
      } else {
        scrollToError();
      }
    },

    handleAttachments() {
      this.isLoading = true;
      this.isSystemUnavailable = false;
      this.isAPIValidationErrorShown = false;

      apiService
        .sendAttachments(this.store.formFields.claims.documents, this.captchaStore)
        .then(() => {
          logService.logInfo(this.captchaStore.applicationUuid, {
            event: "submission success (sendAttachments, all)",
            response: "N/A",
          });
          this.submitForm();
        })
        .catch((error) => {
          // this is the error code that runs if any attachments fail to send
          this.isLoading = false;
          this.isSystemUnavailable = true;
          logService.logError(this.captchaStore.applicationUuid, {
            event: "submission failure (one or more sendAttachment calls failed)",
            imageUuid: error?.imageUuid,
            docType: error?.docType,
            status: error?.error?.response?.status ?? error?._response?.status,
            message: error?.error?.message ?? error?.message,
          });
          scrollToError();
        });
    },

    submitForm() {
      const { practitioner, travel, claims } = this.store.formFields;
      apiService
        .submitNitaopForm(
          { practitioner, travel, claims, rates: this.store.rates },
          this.captchaStore,
          declarations.nitaop
        )
        .then((response) => {
          this.isLoading = false;
          const returnCode = response.data.returnCode;

          // "Normal" submission errors
          if (returnCode === "-1" || returnCode === "failure") {
            this.isAPIValidationErrorShown = true;
            logService.logError(this.captchaStore.applicationUuid, {
              event: `submission failure (submitForm)`,
              response: response.data,
            });
            return scrollToError();
          }

          // Anything else is unexpected
          if (returnCode !== "success") {
            this.isSystemUnavailable = true;
            logService.logError(this.captchaStore.applicationUuid, {
              event: `submission failure (submitForm bad response)`,
              response: response.data,
            });
            return scrollToError();
          }

          // Happy path - Submission success
          this.store.updateFormField("review", "referenceNumber", response.data.refNumber);
          logService.logInfo(this.captchaStore.applicationUuid, {
            event: "submission success (submitForm)",
            response: response.data,
          });
          return this.complete();
        })
        .catch((error) => {
          // all other errors, eg. if the server is down
          this.isLoading = false;
          this.isSystemUnavailable = true;
          logService.logError(this.captchaStore.applicationUuid, {
            event: "HTTP error (submitForm schema error or other unexpected problem)",
            status: error.response?.status,
          });
          scrollToError();
        });
    },

    complete() {
      // Render the submission complete page
      const toPath = routes.NITAOP_SUBMISSION.path;
      pageStateService.setPageComplete(toPath);
      pageStateService.visitPage(toPath);
      this.$router.push(toPath);
      scrollTo(0);
    },

    handleCheckBoxChange(e) {
      this.v$.review.isDeclarationAccuracy.$touch();
      this.store.updateFormField("review", "isDeclarationAccuracy", e.target.checked);
    },
    handleAPIValidationReset() {
      this.isAPIValidationErrorShown = false;
      this.isSystemUnavailable = false;
    },
  },
};
</script>
