import { ref } from 'vue'
import { api } from '../api/client'
import { locale } from '../i18n'

// Delivery fees and cities (from Store settings) and the customer's saved addresses.
export const delivery = ref(null)
export const addresses = ref([])
let loading = null

export function loadDelivery(force = false) {
  if (loading && !force) return loading
  loading = api
    .get('/api/delivery')
    .then((res) => {
      delivery.value = res.data
    })
    .catch(() => {
      loading = null
    })
  return loading
}

export async function loadAddresses() {
  try {
    const res = await api.get('/api/addresses')
    addresses.value = Array.isArray(res.data) ? res.data : []
  } catch {
    addresses.value = []
  }
  return addresses.value
}

export function cityLabel(en) {
  const c = delivery.value?.cities?.find((x) => x.en === en)
  return c ? (locale.value === 'ar' ? c.ar : c.en) : en || ''
}

/** Same rule as the server: pickup is free, free above the threshold, else city fee. */
export function deliveryFee(method, city, subtotal) {
  const d = delivery.value
  if (!d || method === 'pickup') return 0
  if (d.freeOver > 0 && subtotal >= d.freeOver) return 0
  return city && city === d.localCity ? d.localFee : d.otherFee
}

export function addressLine(a) {
  return [a.street, a.district, cityLabel(a.city), a.details].filter(Boolean).join('، ')
}
