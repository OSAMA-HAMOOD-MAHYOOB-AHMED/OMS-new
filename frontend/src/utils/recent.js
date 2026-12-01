import { ref } from 'vue'

// Products this browser opened recently (newest first), like "Recently viewed" on big stores.
const KEY = 'oms_recent'
const MAX = 12

function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

export const recentIds = ref(read())

export function addRecent(productID) {
  if (!productID) return
  recentIds.value = [productID, ...recentIds.value.filter((x) => x !== productID)].slice(0, MAX)
  localStorage.setItem(KEY, JSON.stringify(recentIds.value))
}

export function clearRecent() {
  recentIds.value = []
  localStorage.removeItem(KEY)
}

// Recent searches for the search box.
const SKEY = 'oms_searches'
export const recentSearches = ref(
  (() => {
    try {
      const v = JSON.parse(localStorage.getItem(SKEY) || '[]')
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []
    } catch {
      return []
    }
  })(),
)

export function addSearch(text) {
  const q = String(text || '').trim()
  if (!q) return
  recentSearches.value = [q, ...recentSearches.value.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)
  localStorage.setItem(SKEY, JSON.stringify(recentSearches.value))
}

export function clearSearches() {
  recentSearches.value = []
  localStorage.removeItem(SKEY)
}
