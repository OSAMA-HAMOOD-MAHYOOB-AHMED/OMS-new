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

        <div class="mapBlock">
          <div class="mapHead">
            <span>{{ tp('Location on the map (optional)') }}</span>
            <button class="linkBtn" type="button" @click="locate">
              <AppIcon name="pin" :size="16" />{{ tp('Use my location') }}
            </button>
          </div>
          <div ref="mapEl" class="map" />
          <p class="hint">{{ f.lat ? tp('Pin placed. Drag it or tap the map to move it.') : tp('Tap the map to place a pin at your door.') }}</p>
        </div>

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
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AppIcon from './AppIcon.vue'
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
const mapEl = ref(null)
let map = null
let marker = null

// Jeddah by default; the pin is optional.
const JEDDAH = [21.5433, 39.1728]

function setPin(lat, lng, pan = true) {
  f.lat = Math.round(lat * 1e6) / 1e6
  f.lng = Math.round(lng * 1e6) / 1e6
  const icon = L.divIcon({ className: 'pinIcon', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] })
  if (!marker) {
    marker = L.marker([f.lat, f.lng], { draggable: true, icon }).addTo(map)
    marker.on('dragend', () => {
      const p = marker.getLatLng()
      setPin(p.lat, p.lng, false)
    })
  } else marker.setLatLng([f.lat, f.lng])
  if (pan) map.setView([f.lat, f.lng], Math.max(map.getZoom(), 16))
}

function locate() {
  if (!navigator.geolocation) return
  navigator.geolocation.getCurrentPosition(
    (pos) => setPin(pos.coords.latitude, pos.coords.longitude),
    () => (error.value = 'Could not get your location. Tap the map instead.'),
    { enableHighAccuracy: true, timeout: 10000 },
  )
}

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

onMounted(async () => {
  loadDelivery()
  document.body.style.overflow = 'hidden'
  await nextTick()
  map = L.map(mapEl.value, { zoomControl: true, attributionControl: true }).setView(f.lat ? [f.lat, f.lng] : JEDDAH, f.lat ? 16 : 12)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  }).addTo(map)
  if (f.lat) setPin(f.lat, f.lng, false)
  map.on('click', (e) => setPin(e.latlng.lat, e.latlng.lng, false))
})
onUnmounted(() => {
  document.body.style.overflow = ''
  map?.remove()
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
.mapBlock {
  display: grid;
  gap: 6px;
}
.mapHead {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
}
.map {
  height: 240px;
  border-radius: 12px;
  border: 1px solid var(--border);
  z-index: 0;
}
.hint {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}
.linkBtn {
  border: 0;
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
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
:deep(.pinIcon span) {
  display: block;
  width: 28px;
  height: 28px;
  border-radius: 50% 50% 50% 0;
  background: var(--ink);
  border: 3px solid var(--gold);
  transform: rotate(-45deg);
  box-sizing: border-box;
}
@media (max-width: 560px) {
  .grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
