import { useEffect, useState } from 'react'
import { api } from './client'

// Delivery fees and cities from Store settings (loaded once per app run).
let cache = null
let pending = null

export function loadDelivery() {
  if (cache) return Promise.resolve(cache)
  if (!pending)
    pending = api
      .get('/api/delivery')
      .then((res) => (cache = res.data))
      .catch(() => {
        pending = null
        return null
      })
  return pending
}

export function useDelivery() {
  const [data, setData] = useState(cache)
  useEffect(() => {
    let alive = true
    loadDelivery().then((d) => alive && d && setData(d))
    return () => {
      alive = false
    }
  }, [])
  return data
}

/** Same rule as the server: pickup is free, free above the threshold, else the city's fee. */
export function deliveryFee(cfg, method, city, subtotal) {
  if (!cfg || method === 'pickup') return 0
  if (cfg.freeOver > 0 && subtotal >= cfg.freeOver) return 0
  return city && city === cfg.localCity ? cfg.localFee : cfg.otherFee
}

export function cityName(cfg, en, lang) {
  const c = cfg?.cities?.find((x) => x.en === en)
  return c ? (lang === 'ar' ? c.ar : c.en) : en || ''
}

export function addressLine(cfg, a, lang) {
  return [a.street, a.district, cityName(cfg, a.city, lang), a.details].filter(Boolean).join(lang === 'ar' ? '، ' : ', ')
}
