<template>
  <div class="mapBlock">
    <div class="mapHead">
      <span>{{ tp('Location on the map (optional)') }}</span>
      <button class="linkBtn" type="button" @click="locate">
        <AppIcon name="pin" :size="16" />{{ tp('Use my location') }}
      </button>
    </div>
    <div ref="mapEl" class="map" />
    <p class="hint">{{ lat ? tp('Pin placed. Drag it or tap the map to move it.') : tp('Tap the map to place a pin at your door.') }}</p>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import AppIcon from './AppIcon.vue'
import { useI18n } from '../i18n'

/** The optional map pin of a delivery address (used at checkout and at sign-up). */
const lat = defineModel('lat', { type: Number, default: null })
const lng = defineModel('lng', { type: Number, default: null })
const emit = defineEmits(['error'])
const { tp } = useI18n()

const mapEl = ref(null)
let map = null
let marker = null

// Jeddah by default; the pin is optional.
const JEDDAH = [21.5433, 39.1728]

function setPin(la, ln, pan = true) {
  // Use local values: a model's new value only reads back after the parent updates.
  const at = [Math.round(la * 1e6) / 1e6, Math.round(ln * 1e6) / 1e6]
  lat.value = at[0]
  lng.value = at[1]
  const icon = L.divIcon({ className: 'pinIcon', html: '<span></span>', iconSize: [28, 28], iconAnchor: [14, 28] })
  if (!marker) {
    marker = L.marker(at, { draggable: true, icon }).addTo(map)
    marker.on('dragend', () => {
      const p = marker.getLatLng()
      setPin(p.lat, p.lng, false)
    })
  } else marker.setLatLng(at)
  if (pan) map.setView(at, Math.max(map.getZoom(), 16))
}

function locate() {
  if (!navigator.geolocation) return
  navigator.geolocation.getCurrentPosition(
    (pos) => setPin(pos.coords.latitude, pos.coords.longitude),
    () => emit('error', 'Could not get your location. Tap the map instead.'),
    { enableHighAccuracy: true, timeout: 10000 },
  )
}

onMounted(async () => {
  await nextTick()
  const has = lat.value != null && lng.value != null
  map = L.map(mapEl.value, { zoomControl: true, attributionControl: true }).setView(has ? [lat.value, lng.value] : JEDDAH, has ? 16 : 12)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  }).addTo(map)
  if (has) setPin(lat.value, lng.value, false)
  map.on('click', (e) => setPin(e.latlng.lat, e.latlng.lng, false))
})
onUnmounted(() => map?.remove())
</script>

<style scoped>
.mapBlock {
  display: grid;
  gap: 6px;
}
.mapHead {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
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
  min-height: 44px;
  border: 0;
  background: none;
  color: var(--gold-text);
  font: inherit;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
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
</style>
