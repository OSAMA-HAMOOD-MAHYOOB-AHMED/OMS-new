import { ref } from 'vue'

// "Recently viewed" products and recent searches, kept in this browser separately for each account.
// Visitors who are not signed in get neither, so nobody sees what another person on this device opened.
const AUTH_KEY = 'oms_auth'
const MAX_RECENT = 12
const MAX_SEARCHES = 6
const recentKey = (owner) => `oms_recent:${owner}`
const searchKey = (owner) => `oms_searches:${owner}`

function readList(key, max) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, max) : []
  } catch {
    return []
  }
}

/** The signed-in account's email from the saved sign-in (avoids importing the auth store). */
function signedInEmail() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')
    return saved?.token && saved?.email ? String(saved.email).toLowerCase() : null
  } catch {
    return null
  }
}

try {
  // Older versions kept one shared list for everyone using this browser.
  localStorage.removeItem('oms_recent')
  localStorage.removeItem('oms_searches')
} catch {
  /* storage unavailable */
}

let owner = signedInEmail()
export const recentIds = ref(owner ? readList(recentKey(owner), MAX_RECENT) : [])
export const recentSearches = ref(owner ? readList(searchKey(owner), MAX_SEARCHES) : [])

/** Load the lists of whoever is signed in now (null after signing out). Called by the auth store. */
export function switchRecent(email) {
  owner = email ? String(email).toLowerCase() : null
  recentIds.value = owner ? readList(recentKey(owner), MAX_RECENT) : []
  recentSearches.value = owner ? readList(searchKey(owner), MAX_SEARCHES) : []
}

export function addRecent(productID) {
  if (!productID || !owner) return
  recentIds.value = [productID, ...recentIds.value.filter((x) => x !== productID)].slice(0, MAX_RECENT)
  localStorage.setItem(recentKey(owner), JSON.stringify(recentIds.value))
}

export function clearRecent() {
  recentIds.value = []
  if (owner) localStorage.removeItem(recentKey(owner))
}

export function addSearch(text) {
  const q = String(text || '').trim()
  if (!q || !owner) return
  recentSearches.value = [q, ...recentSearches.value.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX_SEARCHES)
  localStorage.setItem(searchKey(owner), JSON.stringify(recentSearches.value))
}

export function clearSearches() {
  recentSearches.value = []
  if (owner) localStorage.removeItem(searchKey(owner))
}
