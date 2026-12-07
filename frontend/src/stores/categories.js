// The store's category list (managed by the admin), shared by the header, home and product pages.
import { computed, ref } from 'vue'
import { api } from '../api/client'

// The last list is kept in the browser, so menus and the footer show it at once while the API
// (slow to wake up on the free hosting plan) answers in the background.
const CACHE_KEY = 'oms_categories_v1'

function readCache() {
  try {
    const list = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    return Array.isArray(list) ? list.filter((c) => c && typeof c.name === 'string') : []
  } catch {
    return []
  }
}

export const categories = ref(readCache())
let pending = null

export function loadCategories(force = false) {
  if (pending && !force) return pending
  pending = api
    .get('/api/categories')
    .then((res) => {
      if (Array.isArray(res.data)) {
        categories.value = res.data
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(res.data.map((c) => ({ name: c.name, nameAr: c.nameAr, productCount: c.productCount }))))
        } catch {
          /* storage full or blocked: the list still works for this visit */
        }
      }
      return categories.value
    })
    .catch(() => categories.value)
  return pending
}

/** Categories that currently have products (what shoppers should see). */
export const shopCategories = computed(() => categories.value.filter((c) => c.productCount > 0))
