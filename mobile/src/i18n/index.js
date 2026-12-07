// Arabic / English for the app. Layout direction is applied with the `direction` style on the
// root view (see App.js), so switching language is instant and needs no app restart.
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { cachedCategories } from '../api/categories'
import { appPhrases } from './appPhrases'
import { messages } from './messages'
import { arPhrases } from './phrases'

const AR = { ...arPhrases, ...appPhrases }
// Current language for tp(); kept in sync by LanguageProvider. Screens re-render on change
// because the navigation tree is remounted with the language as its key (App.js).
let currentLang = 'en'

/** The language the app is showing right now ('ar' or 'en'). */
export function currentLanguage() {
  return currentLang
}

/** A product's name in the language shown: its Arabic name if it has one, else the English name. */
export function productName(p) {
  if (!p) return ''
  return currentLang === 'ar' ? p.nameAr || p.name || '' : p.name || p.nameAr || ''
}

/** Translate an English UI phrase (screens, validation and server messages). */
export function tp(text) {
  if (currentLang !== 'ar' || text === null || text === undefined) return text
  const key = String(text)
  return AR[key] ?? AR[key.trim()] ?? patternPhrase(key, AR) ?? text
}

function lookup(table, key) {
  return key.split('.').reduce((node, part) => (node && typeof node === 'object' ? node[part] : undefined), table)
}

export function translate(lang, key, params) {
  let text = lookup(messages[lang], key)
  if (typeof text !== 'string') text = lookup(messages.en, key)
  if (typeof text !== 'string') return key
  if (params) text = text.replace(/\{(\w+)\}/g, (m, name) => (params[name] !== undefined ? String(params[name]) : m))
  return text
}

/** Catalog categories are not consistent ("Charger" vs "Chargers"), so group them by keyword. */
export function categoryGroup(category) {
  const c = String(category || '').toLowerCase()
  if (c.includes('power')) return 'powerbanks'
  if (c.includes('charg')) return 'chargers'
  if (c.includes('ear') || c.includes('head') || c.includes('buds')) return 'earphones'
  if (c.includes('case') || c.includes('cover')) return 'cases'
  return 'other'
}

const I18nContext = createContext(null)

export function LanguageProvider({ children }) {
  // The app always opens in Arabic; a switch to English lasts until the app is closed.
  const [lang, setLang] = useState('ar')
  const ready = true

  const setLanguage = useCallback((next) => {
    setLang(next === 'ar' ? 'ar' : 'en')
  }, [])

  currentLang = lang

  const value = useMemo(() => {
    const t = (key, params) => translate(lang, key, params)
    return {
      lang,
      ready,
      isRtl: lang === 'ar',
      t,
      tp,
      setLanguage,
      toggleLanguage: () => setLanguage(lang === 'ar' ? 'en' : 'ar'),
      // Pickup orders read "Preparing / Ready for pickup / Picked up" instead of shipping words.
      statusLabel: (status, pickup = false) => {
        if (pickup) {
          const pk = `pickupStatus.${String(status || '').trim()}`
          const ptext = t(pk)
          if (ptext !== pk) return ptext
        }
        const key = `status.${String(status || '').trim()}`
        const text = t(key)
        return text === key ? String(status || '') : text
      },
      // The admin's Arabic name for the category if set, else a built-in translation, else the name.
      categoryLabel: (category) => {
        const name = String(category || '')
        if (lang !== 'ar') return name
        const row = cachedCategories().find((c) => c.name === name)
        if (row?.nameAr) return row.nameAr
        const g = categoryGroup(name)
        return g === 'other' ? name : t(`cats.${g}`)
      },
      // Under `direction: 'rtl'` React Native treats Text textAlign 'left' as the start side,
      // so 'left' lines text up correctly in both languages. TextInput does not swap.
      textAlign: 'left',
      inputAlign: lang === 'ar' ? 'right' : 'left',
    }
  }, [lang, ready, setLanguage])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside LanguageProvider')
  return ctx
}

// Server messages that carry an id or number are matched by their start.
const PATTERNS = [[/^Insufficient stock for product /, 'Not enough stock for one of the items in your cart.']]
function patternPhrase(text, dict) {
  const hit = PATTERNS.find(([re]) => re.test(text))
  return hit ? dict[hit[1]] : undefined
}
