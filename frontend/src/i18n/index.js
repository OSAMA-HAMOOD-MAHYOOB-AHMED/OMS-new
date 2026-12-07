// Tiny i18n layer: Arabic (RTL) + English, no extra dependency.
// `t('home.title')` reads the active language and falls back to English, then the key.
import { computed, ref, watch } from 'vue'
import { messages } from './messages'
import { arPhrases } from './phrases'
import { categories } from '../stores/categories'

const STORAGE_KEY = 'oms_lang'

function initialLocale() {
  try {
    // A shared link can force a language: ?lang=ar or ?lang=en
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (fromUrl === 'ar' || fromUrl === 'en') return fromUrl
  } catch {
    /* not in a browser */
  }
  try {
    // A language picked in this tab is kept while browsing and on refresh.
    const picked = sessionStorage.getItem(STORAGE_KEY)
    if (picked === 'ar' || picked === 'en') return picked
  } catch {
    /* storage unavailable */
  }
  // Every new visit opens in Arabic; visitors can switch to English from the header.
  return 'ar'
}

export const locale = ref(initialLocale())
export const isRtl = computed(() => locale.value === 'ar')

function applyDocument(lang) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}
applyDocument(locale.value)
try {
  // Older versions kept the choice forever; visits now start in Arabic.
  localStorage.removeItem(STORAGE_KEY)
} catch {
  /* ignore */
}

watch(locale, (lang) => {
  applyDocument(lang)
  try {
    sessionStorage.setItem(STORAGE_KEY, lang)
  } catch {
    /* ignore */
  }
})

function lookup(table, key) {
  return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), table)
}

export function t(key, params) {
  let text = lookup(messages[locale.value], key)
  if (typeof text !== 'string') text = lookup(messages.en, key)
  if (typeof text !== 'string') return key
  if (params) {
    text = text.replace(/\{(\w+)\}/g, (m, name) => (params[name] !== undefined ? String(params[name]) : m))
  }
  return text
}

/** Translate an English UI phrase (templates, validation and server messages). */
export function tp(text) {
  if (locale.value !== 'ar' || text === null || text === undefined) return text
  const key = String(text)
  return arPhrases[key] ?? arPhrases[key.trim()] ?? patternPhrase(key, arPhrases) ?? text
}

export function setLocale(lang) {
  locale.value = lang === 'ar' ? 'ar' : 'en'
}

export function toggleLocale() {
  setLocale(locale.value === 'ar' ? 'en' : 'ar')
}

/** Pick up from the shop (no delivery). Works for customer orders and staff order rows. */
export function isPickupOrder(o) {
  return o?.shippingMethod === 'pickup' || o?.shipMethod === 'pickup' || o?.shippingService === 'Pick up from the shop'
}

/**
 * Order statuses come from the API in English; show them in the active language.
 * Pickup orders read "Preparing / Ready for pickup / Picked up" instead of shipping words.
 */
export function statusLabel(status, pickup = false) {
  if (pickup) {
    const pk = `pickupStatus.${String(status || '').trim()}`
    const ptext = t(pk)
    if (ptext !== pk) return ptext
  }
  const key = `status.${String(status || '').trim()}`
  const text = t(key)
  return text === key ? String(status || '') : text
}

/**
 * Product categories in the catalog are not consistent ("Charger" vs "Chargers"),
 * so group them by keyword. Returns chargers | powerbanks | earphones | cases | other.
 */
export function categoryGroup(category) {
  const c = String(category || '').toLowerCase()
  if (c.includes('power')) return 'powerbanks'
  if (c.includes('charg')) return 'chargers'
  if (c.includes('ear') || c.includes('head') || c.includes('buds')) return 'earphones'
  if (c.includes('case') || c.includes('cover')) return 'cases'
  return 'other'
}

/** A product's name in the active language: its Arabic name if it has one, else the English name. */
export function productName(p) {
  if (!p) return ''
  return locale.value === 'ar' ? p.nameAr || p.name || '' : p.name || p.nameAr || ''
}

/** Category name in the active language: the admin's Arabic name if set, else a built-in one. */
export function categoryLabel(category) {
  const name = String(category || '')
  const row = categories.value.find((c) => c.name === name)
  if (locale.value === 'ar') {
    if (row?.nameAr) return row.nameAr
    const group = categoryGroup(name)
    if (group !== 'other') return t(`cats.${group}`)
  }
  return name
}

const groupIcons = { chargers: 'bolt', powerbanks: 'battery', earphones: 'headphones', cases: 'phone' }

/** Icon for a category (known kinds get their own, anything new gets a generic one). */
export function categoryIcon(category) {
  return groupIcons[categoryGroup(category)] || 'grid'
}

export function useI18n() {
  return { t, tp, locale, isRtl, setLocale, toggleLocale, statusLabel, categoryGroup, categoryLabel, categoryIcon, productName }
}

// Server messages that carry an id or number are matched by their start.
const PATTERNS = [
  [/^Insufficient stock for product /, 'Not enough stock for one of the items in your cart.'],
  [/^This code needs a cart total of at least /, 'This code needs a higher cart total.'],
]
function patternPhrase(text, dict) {
  const hit = PATTERNS.find(([re]) => re.test(text))
  return hit ? dict[hit[1]] : undefined
}
