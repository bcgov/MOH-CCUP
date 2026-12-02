<template>
  <PageContent>
    <main class="container pt-3 pt-sm-5 mb-5">
      <h1 class="mb-0">Get started</h1>
      <hr class="mt-0" />
      <h2>Welcome</h2>
      <p>
        Welcome to the Claims Correspondence Upload Portal. This form simplifies the submission of
        documents to support pre-authorizations and claims, including over-age claims.
      </p>
      <p>When uploading documents, ensure that:</p>
      <ul>
        <li>Each document is in one of the following formats: JPG, PNG, BMP, or PDF.</li>
        <li>
          Each file or image displays the entire document from corner to corner; is oriented
          correctly (not upside down or sideways); and is in focus and readable.
        </li>
      </ul>
      <p>
        If you have any questions or need assistance, please contact the HIBC practitioner claim
        support team. In Vancouver: (604) 456-6950. Elsewhere in B.C.: 1-866-456-6950.
      </p>
      <h2 class="mt-5 mb-0">Upload portal options</h2>
      <hr class="mt-0" />
      <p>Select the type of correspondence you would like to upload.</p>
      <UploadPortalOptions
        id="upload-portal-options"
        v-model="uploadPortalOptions"
        aria-labelledby="uploadPortalOptions"
        name="upload-portal-options"
        :required="true"
        :items="radioUploadPortalOptions"
        cypress-id="upload-portal-options"
        :model-value="uploadPortalOptions"
        @change="handleChangeField(v$.uploadPortalOptions, $event, formFieldParent, store)"
      />
      <div
        v-if="v$.uploadPortalOptions.$errors.length > 0"
        class="text-danger error"
        aria-live="assertive"
      >
        Select an upload portal option.
      </div>
    </main>
  </PageContent>
  <ContinueBar
    :button-label="'Continue'"
    :has-loader="isLoading"
    cypress-id="continue-bar"
    @continue="validatePage()"
  />
  <Teleport
    v-if="captchaStore.isShowConsentModal"
    to="#modal-target"
  >
    <ConsentModal @close="handleCloseConsentModal" />
  </Teleport>
</template>

<script setup>
import { PageContent, ContinueBar } from "common-lib-vue";
import { required } from "@vuelidate/validators";
import { useVuelidate } from "@vuelidate/core";
import { useCaptchaStore } from "@/stores/captchaStore";
import { handleChangeField } from "../helpers/handler.js";
import ConsentModal from "../components/ConsentModal.vue";
import { routes } from "@/router/index.js";
import pageStateService from "@/services/page-state-service.js";
import { scrollTo, scrollToError } from "@/helpers/scroll";
import UploadPortalOptions from "@/components/UploadPortalOptions.vue";
</script>

<script>
import { features } from "@/constants/features";

export default {
  name: "GetStarted",
  components: {},
  data() {
    return {
      v$: useVuelidate(),
      captchaStore: useCaptchaStore(),
      isLoading: false,
      uploadPortalOptions: null,
    };
  },
  computed: {
    radioUploadPortalOptions() {
      const options = [
        {
          id: "upload-portal-auth-in-prov",
          label:
            "Application for pre-authorization of payment: surgery for alteration of appearance (HLTH 2769):",
          value: "auth-in-prov",
          points: [
            [
              "The Medical Services Plan's payment of surgery for the alteration of appearance is determined in accordance with the Payment Schedule of the Medical Services Commission.",
            ],
            [
              "Surgery to alleviate significant physical symptoms or to restore or improve function to any area altered by disease, trauma or congenital deformity normally is a benefit under the Medical Services Plan. Surgery solely to alter or restore appearance is not a benefit of the Medical Services Plan except under the specific circumstances listed in the Preamble D.9 of the Payment Schedule of the Medical Services Commission.",
            ],
          ],
        },
        {
          id: "upload-portal-over-age-claims",
          label: "Request for approval of over-age claims (HLTH 2943):",
          value: "over-age-claims",
          points: [
            ["Use only for over-age claims (over 90 days) categorized as Submission Code A."],
            [
              "For more information on submission codes, visit ",
              {
                text: "gov.bc.ca//assets/gov/health/practitioner-pro/medical-services-plan/moa_7.pdf",
                url: "https://www2.gov.bc.ca//assets/gov/health/practitioner-pro/medical-services-plan/moa_7.pdf",
              },
            ],
            [
              "All claims billed are subject to standard processing and adjudication rules and regulations as specified below. Pursuant to section 27(3) of the Mediocre Protection Act, section 33 of the Medical and Health Care Services Regulation prescribes 90 days as the period of time within which a claim for payment must be submitted to the Medical Services Commission. Pursuant to section 27(5) of the Medicare Protection Act, the Commission may, at its discretion, pay claims submitted outside the prescribed period.",
            ],
          ],
        },
        {
          id: "upload-portal-pre-auth-and-claims",
          label: "Documents to support pre-authorization and claims",
          value: "pre-auth-and-claims",
          points: [
            [
              "If you are submitting a new HLTH 2769 or HLTH 2943 form with supporting documents, use the options above. Use this option to support a previous submission, including HLTH 2769 and HLTH 2943.",
            ],
            ["Submit documents for one Personal Health Number (PHN) at a time."],
            [
              "If you are submitting documents in response to a request letter from Health Insurance BC (HIBC): for the quickest processing, include all requested documents in your submission.",
            ],
          ],
        },
        {
          id: "upload-portal-nitaop",
          label:
            "Northern and isolation travel assistance outreach program (NITAOPS): Application for expenses (HLTH 2804):",
          value: "nitaop",
          points: [
            [
              "Before submitting an application, review the summary of requirements on pg. 2 of the print form ",
              {
                text: "https://www2.gov.bc.ca/assets/gov/health/forms/2804fil.pdf",
                url: "https://www2.gov.bc.ca/assets/gov/health/forms/2804fil.pdf",
              },
            ],
          ],
        },
      ];
      return features.nitaop ? options : options.filter((option) => option.value !== "nitaop");
    },
  },
  validations() {
    return {
      uploadPortalOptions: {
        required,
      },
    };
  },
  methods: {
    validatePage() {
      this.v$.$touch();
      if (!this.v$.$error) {
        this.nextPage();
      } else {
        scrollToError();
      }
    },
    nextPage() {
      var toPath;
      if (this.uploadPortalOptions === "pre-auth-and-claims") {
        toPath = routes.PRACTITIONER_INFO.path;
      } else if (this.uploadPortalOptions === "over-age-claims") {
        toPath = routes.OVER_AGE_PRACTITIONER_PAGE.path;
      } else if (this.uploadPortalOptions === "auth-in-prov") {
        toPath = routes.AUTH_IN_PROV_PATIENT_INFO.path;
      } else if (this.uploadPortalOptions === "nitaop") {
        toPath = routes.NITAOP_PRACTITIONER_INFO.path;
      }
      //Navigate to the corresponding page
      pageStateService.setPageComplete(toPath);
      pageStateService.visitPage(toPath);
      this.$router.push(toPath);
      scrollTo(0);
    },
    handleCloseConsentModal(value) {
      this.captchaStore.isShowConsentModal = !value;
    },
  },
};
</script>
