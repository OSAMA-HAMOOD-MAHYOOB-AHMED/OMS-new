<template>
  <div class="cell">
    <div class="line">
      <strong>{{ tp(methodName(order.shipMethod)) }}</strong>
      <span class="muted"> · {{ order.shipFee > 0 ? format(order.shipFee) : tp('Free') }}</span>
    </div>
    <div v-if="order.shipAddress" class="addr" dir="auto">{{ order.shipAddress }}</div>
    <div v-if="order.shipPhone" class="muted"><bdi dir="ltr">{{ order.shipPhone }}</bdi></div>

    <!-- Staff add the courier's tracking number once the parcel is handed over. -->
    <div v-if="order.shipMethod !== 'pickup'" class="track">
      <template v-if="!editing">
        <span v-if="order.trackingNumber" class="mono">{{ order.carrier }} {{ order.trackingNumber }}</span>
        <button type="button" class="textLink" @click="editing = true">
          {{ order.trackingNumber ? tp('Edit') : tp('Add tracking number') }}
        </button>
      </template>
      <form v-else class="editor" @submit.prevent="save">
        <select v-model="carrier" :aria-label="tp('Carrier')">
          <option v-for="c in CARRIERS" :key="c" :value="c">{{ tp(c) }}</option>
        </select>
        <input v-model.trim="number" dir="ltr" maxlength="80" :placeholder="tp('Tracking number')" />
        <button type="submit" class="save" :disabled="saving">{{ tp('Save') }}</button>
        <button type="button" class="textLink" @click="editing = false">{{ tp('Cancel') }}</button>
      </form>
      <span v-if="error" class="err">{{ tp(error) }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { api } from '../api/client'
import { useCurrency } from '../composables/useCurrency'
import { useI18n } from '../i18n'

const props = defineProps({ order: { type: Object, required: true } })
const emit = defineEmits(['updated'])
const { tp } = useI18n()
const { format } = useCurrency()

const CARRIERS = ['Store delivery', 'SMSA', 'Aramex', 'SPL (Saudi Post)', 'J&T Express', 'Other']
const editing = ref(false)
const saving = ref(false)
const error = ref(null)
const carrier = ref(props.order.carrier || 'Store delivery')
const number = ref(props.order.trackingNumber || '')

function methodName(m) {
  if (m === 'pickup') return 'Pick up from the shop'
  if (m === 'delivery') return 'Home delivery'
  return 'Standard delivery'
}

async function save() {
  saving.value = true
  error.value = null
  try {
    await api.patch(`/api/admin/orders/${encodeURIComponent(props.order.orderID)}/tracking`, {
      carrier: carrier.value,
      trackingNumber: number.value,
    })
    emit('updated', { carrier: carrier.value, trackingNumber: number.value || null })
    editing.value = false
  } catch (e) {
    error.value = (typeof e?.response?.data === 'string' && e.response.data) || 'Could not save.'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.cell {
  display: grid;
  gap: 3px;
  font-size: 13px;
  min-width: 200px;
  max-width: 280px;
}
.muted {
  color: var(--muted);
}
.addr {
  color: var(--text);
  line-height: 1.5;
}
.track {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}
.mono {
  font-family: ui-monospace, Consolas, monospace;
}
.textLink {
  border: 0;
  background: none;
  padding: 0;
  color: var(--gold-text);
  font-weight: 600;
  cursor: pointer;
  font-size: 12px;
}
.editor {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.editor select,
.editor input {
  height: 32px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  padding: 0 8px;
  font: inherit;
  font-size: 12px;
}
.editor input {
  width: 130px;
}
.save {
  height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 8px;
  background: var(--ink);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.err {
  color: var(--danger);
  font-size: 12px;
}
</style>
