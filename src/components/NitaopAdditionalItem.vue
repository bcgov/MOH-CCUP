<template>
  <div class="claim-row">
    <div class="claim-lead">
      <InputComponent
        :id="`additional-item-description-${index}`"
        :label="`Additional item ${index + 1} description`"
        :cypress-id="`additional-item-description-${index}`"
        class-name="claim-field"
        :model-value="propData.description"
        :maxlength="'100'"
        :required="true"
        :input-style="mediumStyles"
        @input="update('description', $event)"
        @blur="v$.propData.description.$touch()"
      />
    </div>
    <CurrencyInput
      :id="`additional-item-amount-${index}`"
      :label="`Additional item ${index + 1} amount`"
      :cypress-id="`additional-item-amount-${index}`"
      class-name="claim-field"
      :model-value="propData.amount"
      :required="true"
      :is-cents-enabled="true"
      :is-empty-cents-appended="true"
      :input-style="smallStyles"
      @input="update('amount', $event)"
      @blur="v$.propData.amount.$touch()"
    />
    <ButtonComponent
      :cypress-id="`delete-additional-item-${index}`"
      class="claim-button"
      label="Delete"
      :aria-label="`Delete additional item ${index + 1}`"
      :color="'white'"
      @click="deleteRow()"
    />
  </div>
  <FieldError :show="errors.length > 0">
    Additional item {{ index + 1 }}: {{ errors.join(" and ") }}.
  </FieldError>
</template>

<script setup>
import { ButtonComponent, CurrencyInput, InputComponent } from "common-lib-vue";
import FieldError from "@/components/FieldError.vue";
import { useNitaopStore } from "@/stores/nitaopStore";
import { mediumStyles, smallStyles } from "@/constants/input-styles";
import { useVuelidate } from "@vuelidate/core";
import { required } from "@vuelidate/validators";
import { numberRangeValidator } from "@/helpers/validators.js";
</script>

<script>
const amountRangeValidator = numberRangeValidator(0, 999.99, 2);

export default {
  name: "NitaopAdditionalItem",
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
      const { description, amount } = this.v$.propData;
      const errors = [];
      if (description.$error) {
        errors.push("description is required");
      }
      if (amount.$error) {
        errors.push(
          this.propData.amount ? "amount must be from $0.00 to $999.99" : "amount is required"
        );
      }
      return errors;
    },
  },
  validations() {
    return {
      propData: {
        description: { required },
        amount: { amountRangeValidator },
      },
    };
  },
  methods: {
    //the Delete button is gone after the delete, so move focus to the Add button instead of losing it
    async deleteRow() {
      this.store.deleteAdditionalItem(this.index);
      await this.$nextTick();
      document.querySelector('[data-cy="add-additional-item"]')?.focus();
    },
    //CurrencyInput emits undefined when it is blurred empty
    update(fieldName, value) {
      this.store.updateAdditionalItem(this.index, fieldName, value ?? "");
    },
  },
};
</script>
