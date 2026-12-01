import { ref } from 'vue'
import { api } from '../api/client'

// The whole product list, loaded once and shared (search suggestions, favourites, recently viewed).
export const catalog = ref([])
let loading = null
let loadedAt = 0

export function loadCatalog(force = false) {
  // Refresh after 5 minutes so prices and stock don't go stale on a long visit.
  if (loading && !force && Date.now() - loadedAt < 5 * 60_000) return loading
  loadedAt = Date.now()
  loading = api
    .get('/api/products')
    .then((res) => {
      if (Array.isArray(res.data)) catalog.value = res.data
    })
    .catch(() => {
      loading = null
    })
  return loading
}

export function productsByIds(ids) {
  const byId = new Map(catalog.value.map((p) => [p.productID, p]))
  return ids.map((id) => byId.get(id)).filter(Boolean)
}
