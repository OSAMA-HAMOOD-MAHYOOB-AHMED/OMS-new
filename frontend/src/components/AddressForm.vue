<template>
  <Teleport to="body">
    <div class="backdrop" role="presentation" @click.self="$emit('close')">
      <form class="dialog" role="dialog" aria-modal="true" :aria-label="title" novalidate @submit.prevent="save">
        <div class="head">
          <h2 class="title">{{ title }}</h2>
          <button class="close" type="button" :aria-label="tp('Close')" @click="$emit('close')"><AppIcon name="close" :size="18" /></button>
        </div>

        <div class="grid">
          <label class="field">
            <span>{{ tp('Address name') }}</span>
            <input v-model.trim="f.label" maxlength="60" :placeholder="tp('Home, work…')" />
          </label>
          <label class="field">
            <span>{{ tp('City') }} *</span>
            <select v-model="f.city">
              <option value="" disabled>{{ tp('Choose the city') }}</option>
              <option v-for="c in cities" :key="c.en" :value="c.en">{{ locale === 'ar' ? c.ar : c.en }}</option>
            </select>
          </label>
          <label class="field">
            <span>{{ tp('Recipient name') }} *</span>
            <input v-model.trim="f.recipient" maxlength="120" autocomplete="name" />
          </label>
          <label class="field">
            <span>{{ tp('Mobile number') }} *</span>
            <input v-model.trim="f.phone" dir="ltr" inputmode="tel" maxlength="20" placeholder="05XXXXXXXX" autocomplete="tel" />
          </label>
          <label class="field">
            <span>{{ tp('District') }}</span>
            <input v-model.trim="f.district" maxlength="120" :placeholder="tp('e.g. Al Rawdah')" />
          </label>
          <label class="field">
            <span>{{ tp('Street') }}</span>
            <input v-model.trim="f.street" maxlength="200" />
          </label>
          <label class="field wide">
            <span>{{ tp('More details') }}</span>
            <input v-model.trim="f.details" maxlength="300" :placeholder="tp('Building, floor, apartment, landmark')" />
          </label>
        </div>

        <AddressMap v-model:lat="f.lat" v-model:lng="f.lng" @error="(m) => (error = m)" />

        <label class="check">
          <input v-model="f.isDefault" type="checkbox" />
          {{ tp('Use as my default address') }}
        </label>

        <p v-if="error" class="error" role="alert">{{ tp(error) }}</p>
        <div class="btns">
          <button class="ghost" type="button" @click="$emit('close')">{{ tp('Cancel') }}</button>
          <button class="primary" type="submit" :disabled="saving">{{ saving ? tp('Saving…') : tp('Save address') }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import AddressMap from './AddressMap.vue'
import { api } from '../api/client'
import { delivery, loadDelivery } from '../stores/delivery'
import { useI18n } from '../i18n'

const props = defineProps({ address: { type: Object, default: null } })
const emit = defineEmits(['close', 'saved'])
const { tp, locale } = useI18n()

const a = props.address
const f = reactive({
  label: a?.label || '',
  recipient: a?.recipient || '',
  phone: a?.phone || '',
  city: a?.city || '',
  district: a?.district || '',
  street: a?.street || '',
  details: a?.details || '',
  lat: a?.lat ?? null,
  lng: a?.lng ?? null,
  isDefault: !!a?.isDefault,
})
const title = computed(() => (a ? tp('Edit address') : tp('New address')))
const cities = computed(() => delivery.value?.cities || [])
const saving = ref(false)
const error = ref(null)

async function save() {
  error.value = null
  saving.value = true
  try {
    const body = { ...f }
    const res = a ? await api.put(`/api/addresses/${a.addressId}`, body) : await api.post('/api/addresses', body)
    emit('saved', res.data)
  } catch (e) {
    error.value = (typeof e?.response?.data === 'string' && e.response.data) || 'Could not save the address.'
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  loadDelivery()
  document.body.style.overflow = 'hidden'
})
onUnmounted(() => {
  document.body.style.overflow = ''
})
</script>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 1300;
  background: rgba(20, 20, 20, 0.55);
  display: grid;
  place-items: center;
  padding: 16px;
}
.dialog {
  width: min(640px, 100%);
  max-height: calc(100svh - 32px);
  overflow: auto;
  background: #fff;
  border-radius: 18px;
  padding: 20px;
  display: grid;
  gap: 14px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.title {
  margin: 0;
  font-family: var(--font-head);
  font-size: 20px;
}
.close {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
.field {
  display: grid;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
}
.field.wide {
  grid-column: 1 / -1;
}
.field input,
.field select {
  height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 0 12px;
  font: inherit;
  font-weight: 400;
  background: #fff;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.error {
  margin: 0;
  color: var(--danger);
  font-size: 14px;
}
.btns {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
.ghost,
.primary {
  height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ghost {
  border: 1px solid var(--border-strong);
  background: #fff;
}
.primary {
  border: 0;
  background: var(--ink);
  color: #fff;
}
.primary:disabled {
  opacity: 0.6;
}
@media (max-width: 560px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
