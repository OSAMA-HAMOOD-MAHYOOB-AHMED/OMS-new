import { ref, watch } from 'vue'

/**
 * Products that share a "variant group" are one product with options (e.g. a case in several
 * phone models or colours). Lists show one card per group: the first in-stock option, with a count.
 */
export function groupVariants(list) {
  const out = []
  const seen = new Map()
  for (const p of list) {
    const g = p.variantGroup
    if (!g) {
      out.push(p)
      continue
    }
    const at = seen.get(g)
    if (at === undefined) {
      seen.set(g, out.length)
      out.push({ ...p, optionCount: 1 })
    } else {
      const cur = out[at]
      const count = cur.optionCount + 1
      // Show an option that can be bought.
      out[at] = cur.stockLevel <= 0 && p.stockLevel > 0 ? { ...p, optionCount: count } : { ...cur, optionCount: count }
    }
  }
  return out
}

export function siblings(all, product) {
  if (!product?.variantGroup) return []
  return all.filter((p) => p.variantGroup === product.variantGroup)
}

// ----- "My phone": show what fits the customer's phone -----

export function compatibleList(p) {
  return String(p?.compatible || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export function fitsPhone(p, phone) {
  if (!phone) return true
  const list = compatibleList(p)
  return list.includes('*') || list.some((m) => m.toLowerCase() === phone.toLowerCase())
}

/** Phone models named by the catalog, grouped by brand. */
export function phoneModels(all) {
  const set = new Map()
  for (const p of all) for (const m of compatibleList(p)) if (m !== '*') set.set(m.toLowerCase(), m)
  const models = [...set.values()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const brand = (m) => (/^iphone/i.test(m) ? 'Apple' : /^galaxy/i.test(m) ? 'Samsung' : 'Other')
  const groups = {}
  for (const m of models) (groups[brand(m)] ||= []).push(m)
  return groups
}

const KEY = 'oms_myphone'
export const myPhone = ref(localStorage.getItem(KEY) || '')
watch(myPhone, (v) => (v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY)))
