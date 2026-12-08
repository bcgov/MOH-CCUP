<template>
  <div class="claim-row">
    <div class="claim-lead">
      <span
        class="claim-label"
        aria-hidden="true"
      >
        Hotel
      </span>
      <DigitInput
        :id="`accommodation-nights-${index}`"
        :label="`Additional accommodation ${index + 1} nights`"
        :cypress-id="`accommodation-nights-${index}`"
        class-name="claim-field"
        :model-value="propData.nights"
        :maxlength="'2'"
        :required="true"
        :input-style="extraSmallStyles"
        @input="update('nights', $event)"
        @blur="v$.propData.nights.$touch()"
      />
      <span
        class="claim-unit"
        aria-hidden="true"
      >
        nights X
      </span>
      <CurrencyInput
        :id="`accommodation-cost-${index}`"
        :label="`Additional accommodation ${index + 1} cost per night`"
        :cypress-id="`accommodation-cost-${index}`"
        class-name="claim-field"
        :model-value="propData.costPerNight"
        :required="true"
        :is-cents-enabled="true"
        :is-empty-cents-appended="true"
        :input-style="smallStyles"
        @input="update('costPerNight', $event)"
        @blur="v$.propData.costPerNight.$touch()"
      />
      <span
        class="claim-unit"
        aria-hidden="true"
      >
        / per night
      </span>
    </div>
    <CurrencyInput
      :id="`accommodation-total-${index}`"
      :label="`Additional accommodation ${index + 1} total`"
      class-name="claim-field"
      :model-value="total"
      :readonly="true"
      :input-style="smallStyles"
    />
    <ButtonComponent
      :cypress-id="`delete-accommodation-${index}`"
      class="claim-button"
      label="Delete"
      :aria-label="`Delete additional accommodation ${index + 1}`"
      :color="'white'"
      @click="deleteRow()"
    />
  </div>
  <FieldError :show="errors.length > 0">
    Additional accommodation {{ index + 1 }}: {{ errors.join(" and ") }}.
  </FieldError>
</template>

<script setup>
import { ButtonComponent, CurrencyInput, DigitInput } from "common-lib-vue";
import FieldError from "@/components/FieldError.vue";
import { useNitaopStore } from "@/stores/nitaopStore";
import { extraSmallStyles, smallStyles } from "@/constants/input-styles";
import { formatCents, multiplyToCents } from "@/helpers/money.js";
import { useVuelidate } from "@vuelidate/core";
import { numberRangeValidator } from "@/helpers/validators.js";
</script>

<script>
const nightsRangeValidator = numberRangeValidator(1, 99);
const costRangeValidator = numberRangeValidator(1, 999.99, 2);

export default {
  name: "NitaopAccommodation",
  props: {
    index: {
      type: Number,
      default: null,
    },
    propData: {
      type: Object,
      default: null,
    },
  },
  data() {
    return {
      v$: useVuelidate(),
      store: useNitaopStore(),
    };
  },
  computed: {
    //shown together as one message, so the row never shows two
    errors() {
      const { nights, costPerNight } = this.v$.propData;
      const errors = [];
      if (nights.$error) {
        errors.push("nights must be a whole number from 1 to 99");
      }
      if (costPerNight.$error) {
        errors.push("cost per night must be from $1.00 to $999.99");
      }
      return errors;
    },
    total() {
      return formatCents(multiplyToCents(this.propData.nights, this.propData.costPerNight));
    },
  },
  validations() {
    return {
      propData: {
        nights: { nightsRangeValidator },
        costPerNight: { costRangeValidator },
      },
    };
  },
  methods: {
    //the Delete button is gone after the delete, so move focus to the Add button instead of losing it
    async deleteRow() {
      this.store.deleteAccommodation(this.index);
      await this.$nextTick();
      document.querySelector('[data-cy="add-accommodation"]')?.focus();
    },
    //CurrencyInput emits undefined when it is blurred empty
    update(fieldName, value) {
      this.store.updateAccommodation(this.index, fieldName, value ?? "");
    },
  },
};
</script>
