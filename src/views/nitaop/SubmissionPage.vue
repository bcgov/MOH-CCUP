<template>
  <PageContent>
    <main class="container pt-3 pt-sm-5 mb-5">
      <div class="mb-0 row align-items-end">
        <div class="col-9">
          <h1 class="mb-0">Confirmation of submission</h1>
        </div>
        <PrintPage class="print-page mb-0" />
      </div>
      <hr class="mt-0" />
      <p class="heading">Date submitted: {{ submitDate }}</p>
      <ValidationMessage class="mb-5 heading">
        Your Northern &amp; isolation travel assistance outreach program (NITAOP) documents have
        been received.
        <br />
        Reference number is: {{ store.formFields.review.referenceNumber }}
      </ValidationMessage>

      <h2 class="mb-0">Next steps</h2>
      <hr class="mt-0" />
      <p class="heading">
        <a
          href="javascript:void(0)"
          @click="printPage()"
        >
          Print or save
        </a>
        this page for your records. This page is your confirmation of submission. You will not
        receive a confirmation email.
      </p>
      <p>
        If you have any questions, contact HIBC:
        <a
          href="https://www2.gov.bc.ca/gov/content/health/practitioner-professional-resources/msp/contact-us"
          target="_blank"
          rel="noopener noreferrer"
        >
          Northern &amp; isolation travel assistance outreach program (NITAOP)
        </a>
      </p>
      <p class="heading">Important.</p>
      <p>After printing or saving this page, please close the browser page.</p>
      <h2 class="mt-5 mb-0">
        Northern &amp; isolation travel assistance outreach program (NITAOP) information
      </h2>
      <hr class="mt-0" />
      <NitaopReviewTable :show-edit-buttons="false" />
      <h2 class="mt-5 mb-0">Declaration of accuracy and validity</h2>
      <hr class="mt-0" />
      <p>
        {{ declarationAccuracy }}
      </p>
      <p>
        {{ declarationValidity }}
      </p>
      <div class="declaration-name">
        <CheckboxComponent
          id="practitioner-declaration-accuracy"
          :model-value="store.formFields.review.isDeclarationAccuracy"
          :label="pracFullName"
          :disabled="true"
        />
      </div>
    </main>
  </PageContent>
</template>

<script setup>
import { PageContent, CheckboxComponent, ValidationMessage, PrintPage } from "common-lib-vue";
import { formatDateDisplay } from "@/helpers/date.js";
import logService from "@/services/log-service.js";
import pageStateService from "@/services/page-state-service.js";
import { nitaopRoutes, routes } from "@/router/index.js";
import { useCaptchaStore } from "@/stores/captchaStore";
import { useNitaopStore } from "@/stores/nitaopStore";
import NitaopReviewTable from "@/components/NitaopReviewTable.vue";

import { declarations } from "@/constants/declarations.js";
const declarationAccuracy = declarations.nitaop.declarationAccuracy;
const declarationValidity = declarations.nitaop.declarationValidity;
</script>

<script>
export default {
  name: "NitaopSubmissionPage",
  //Back or any other way off this page ends the application: it goes to Get Started with an empty
  //form and a new application id, so the same application id is never submitted twice
  beforeRouteLeave(to, from, next) {
    if (to.path !== routes.GET_STARTED.path) {
      return next({ path: routes.GET_STARTED.path, replace: true });
    }
    useNitaopStore().resetForm();
    useCaptchaStore().resetCaptchaToken();
    for (const { path } of nitaopRoutes) {
      pageStateService.setPageUnvisited(path);
      pageStateService.setPageIncomplete(path);
    }
    next();
  },
  data() {
    return {
      captchaStore: useCaptchaStore(),
      store: useNitaopStore(),
    };
  },
  computed: {
    pracFullName() {
      const { pracFirstName, pracLastName } = this.store.formFields.practitioner;
      return [pracFirstName, pracLastName].filter(Boolean).join(" ");
    },
    submitDate() {
      return formatDateDisplay(new Date());
    },
  },
  created() {
    logService.logNavigation(
      this.captchaStore.applicationUuid,
      routes.NITAOP_SUBMISSION.path,
      routes.NITAOP_SUBMISSION.title
    );
  },
  methods: {
    printPage() {
      window.print();
    },
  },
};
</script>

<style>
.heading {
  font-weight: bold;
}
</style>

<style scoped>
/* the lib greys out a disabled checkbox label (#aaa) and box (#bbb), and Bootstrap fades the
   label to opacity 0.5, which also fades the box and check drawn on it; together under 4.5:1 and 3:1 on white */
.declaration-name :deep([type="checkbox"]:disabled + label) {
  color: var(--bs-body-color);
  opacity: 1;
}
.declaration-name :deep([type="checkbox"]:disabled + label::before) {
  border-color: #606060;
}
.declaration-name :deep([type="checkbox"]:disabled:checked + label::after) {
  color: #606060;
}
</style>
