<template>
  <section class="page">
    <div class="head">
      <h1 class="h1">{{ offersOnly ? tp('Offers') : activeCat === 'all' ? t('products.title') : activeTitle }}</h1>
      <p v-if="!loading && !error" class="count">{{ t('products.found', { n: filtered.length }) }}</p>
    </div>

    <div class="toolbar">
      <div class="chips" role="group" :aria-label="t('shell.menu')">
        <button :class="['chip', { active: activeCat === 'all' && !offersOnly }]" type="button" @click="setCat('all')">{{ t('cats.all') }}</button>
        <button :class="['chip', 'offerChip', { active: offersOnly }]" type="button" @click="setOffers">
          <AppIcon name="percent" :size="15" />{{ tp('Offers') }}
        </button>
        <button v-for="c in shopCategories" :key="c.name" :class="['chip', { active: activeCat === c.name }]" type="button" @click="setCat(c.name)">
          {{ categoryLabel(c.name) }}
        </button>
      </div>
      <div class="controls">
        <!-- Customers and guests search from the header; staff without it get a search here. -->
        <div v-if="!headerSearch" class="search">
          <AppIcon name="search" :size="18" class="searchIcon" />
          <label class="srOnly" for="productSearch">{{ t('shell.searchLabel') }}</label>
          <input id="productSearch" v-model.trim="q" class="searchInput" type="search" :placeholder="t('shell.searchPlaceholder')" />
        </div>
        <button class="filterBtn" :class="{ active: filterCount > 0 }" type="button" :aria-expanded="showFilter ? 'true' : 'false'" @click="showFilter = !showFilter">
          <AppIcon name="filter" :size="18" />
          {{ t('products.filters') }}
          <span v-if="filterCount > 0" class="filterBadge">{{ filterCount }}</span>
        </button>
        <label class="sortWrap">
          <span class="srOnly">{{ t('products.sortBy') }}</span>
          <select v-model="sortBy" class="select">
            <option value="">{{ t('products.sortDefault') }}</option>
            <option value="newest">{{ tp('Newest') }}</option>
            <option value="popular">{{ tp('Best selling') }}</option>
            <option value="rating">{{ tp('Top rated') }}</option>
            <option value="price-asc">{{ t('products.priceAsc') }}</option>
            <option value="price-desc">{{ t('products.priceDesc') }}</option>
            <option value="name-asc">{{ t('products.nameAsc') }}</option>
          </select>
        </label>
        <div class="density" role="group" :aria-label="tp('Columns')">
          <button v-for="n in [3, 4]" :key="n" type="button" :class="{ on: columns === n }" :aria-label="`${n} ${tp('Columns')}`" :aria-pressed="columns === n ? 'true' : 'false'" @click="columns = n">
            <span v-for="i in n" :key="i" class="bar" />
          </button>
        </div>
      </div>
    </div>

    <div v-if="headerSearch && q" class="queryLine">
      <span>{{ tp('Results for') }}</span>
      <span class="queryChip">
        <bdi class="queryText">{{ q }}</bdi>
        <button type="button" class="clearQuery" :aria-label="tp('Clear search')" @click="clearQuery">
          <AppIcon name="close" :size="14" />
        </button>
      </span>
    </div>

    <div v-if="showFilter" class="filterPanel">
      <div class="filterGrid">
        <div class="filterSection">
          <div class="filterLabel">{{ t('products.priceRange') }}</div>
          <div class="priceRow">
            <input v-model.number="minPrice" class="priceInput" type="number" :placeholder="t('products.min', { cur: currencyCode })" min="0" />
            <span class="priceSep">—</span>
            <input v-model.number="maxPrice" class="priceInput" type="number" :placeholder="t('products.max', { cur: currencyCode })" min="0" />
          </div>
        </div>

        <div class="filterSection">
          <div class="filterLabel">{{ t('products.availability') }}</div>
          <label class="toggleRow">
            <input v-model="inStockOnly" type="checkbox" class="toggleCheck" />
            <span class="toggleTrack" :class="{ on: inStockOnly }"><span class="toggleThumb" /></span>
            {{ t('products.inStockOnly') }}
          </label>
        </div>

        <div class="filterSection">
          <div class="filterLabel">{{ tp('My phone') }}</div>
          <select v-model="myPhone" class="phoneSelect" :aria-label="tp('My phone')">
            <option value="">{{ tp('Any phone') }}</option>
            <optgroup v-for="(models, brand) in phones" :key="brand" :label="brand">
              <option v-for="m in models" :key="m" :value="m">{{ m }}</option>
            </optgroup>
          </select>
        </div>

        <div class="filterSection">
          <div class="filterLabel">{{ tp('Rating') }}</div>
          <div class="ratingOpts">
            <button
              v-for="r in [4, 3]"
              :key="r"
              type="button"
              class="ratingOpt"
              :class="{ on: minRating === r }"
              :aria-pressed="minRating === r ? 'true' : 'false'"
              @click="minRating = minRating === r ? 0 : r"
            >
              <span class="ratingStar" dir="ltr">{{ r }}<AppIcon name="star" :size="14" /></span>{{ tp('& up') }}
            </button>
          </div>
        </div>
      </div>

      <div v-if="filterCount > 0" class="filterFooter">
        <button class="clearBtn" type="button" @click="clearFilters">{{ t('products.clear') }}</button>
        <span class="filterResult">{{ t('products.found', { n: filtered.length }) }}</span>
      </div>
    </div>

    <div v-if="loading" class="grid" aria-busy="true">
      <div v-for="n in 8" :key="n" class="skeleton" />
    </div>
    <div v-else-if="error" class="errorBox">
      <p class="error">{{ error }}</p>
      <button class="retry" type="button" @click="load()">{{ t('common.retry') }}</button>
    </div>
    <p v-else-if="!filtered.length" class="empty">
      {{ offersOnly ? tp('No offers right now. New offers are added here. Meanwhile, check our discount codes.') : t('products.empty') }}
      <RouterLink v-if="offersOnly" :to="{ name: 'vouchers' }">{{ tp('Vouchers') }}</RouterLink>
    </p>

    <template v-else>
      <div class="grid" :class="`cols${columns}`">
        <ProductCard v-for="p in paged" :key="p.productID" :product="p" />
      </div>

      <div v-if="filtered.length > 12" class="pageFoot">
        <span class="resultCount">{{ tp('Showing') }} <span dir="ltr">{{ firstShown }}–{{ lastShown }}</span> {{ tp('of') }} {{ filtered.length }}</span>
        <nav v-if="pageCount > 1" class="pager" :aria-label="tp('Pages')">
          <button type="button" class="pageBtn" :disabled="page === 1" :aria-label="tp('Previous page')" @click="goPage(page - 1)">
            <AppIcon name="chevron" :size="16" :style="isRtl ? '' : 'transform: scaleX(-1)'" />
          </button>
          <button v-for="n in pageCount" :key="n" type="button" class="pageBtn" :class="{ on: n === page }" :aria-current="n === page ? 'page' : undefined" @click="goPage(n)">
            {{ n }}
          </button>
          <button type="button" class="pageBtn" :disabled="page === pageCount" :aria-label="tp('Next page')" @click="goPage(page + 1)">
            <AppIcon name="chevron" :size="16" :style="isRtl ? 'transform: scaleX(-1)' : ''" />
          </button>
        </nav>
        <label class="perPage">
          <span class="srOnly">{{ tp('Per page') }}</span>
          <select v-model.number="perPage" class="select">
            <option v-for="n in [12, 24, 48]" :key="n" :value="n">{{ n }} / {{ tp('page') }}</option>
          </select>
        </label>
      </div>
    </template>
    <p v-if="loading && loadingMessage" class="muted">{{ loadingMessage }}</p>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api/client'
import { formatApiError, isRetryableApiError, sleep } from '../utils/apiError'
import { useCurrency } from '../composables/useCurrency'
import { useI18n } from '../i18n'
import AppIcon from '../components/AppIcon.vue'
import ProductCard from '../components/ProductCard.vue'
import { isOnSale } from '../utils/pricing'
import { fitsPhone, groupVariants, myPhone, phoneModels } from '../utils/variants'
import { loadCategories, shopCategories } from '../stores/categories'
import { useAuthStore } from '../stores/auth'

const { t, tp, isRtl, categoryGroup, categoryLabel, productName } = useI18n()
const { currencyCode, rate } = useCurrency()
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
// The header search is shown to guests and customers; the page has its own only for staff.
const headerSearch = computed(() => !auth.token || auth.role === 'Customer')

// Older links used category groups (?cat=chargers); keep them working.
const groupKeys = ['chargers', 'powerbanks', 'earphones', 'cases']
loadCategories()

const products = ref([])
const loading = ref(false)
const loadingMessage = ref('')
const error = ref(null)

const q = ref(String(route.query.q || ''))
const activeCat = ref(String(route.query.cat || 'all'))
const showFilter = ref(false)
const minPrice = ref(null)
const maxPrice = ref(null)
const sortBy = ref('')
const inStockOnly = ref(false)
const minRating = ref(0)
const offersOnly = ref(route.query.offers === '1')
const page = ref(1)
const perPage = ref(12)
const columns = ref(Number(localStorage.getItem('oms_shop_cols')) === 3 ? 3 : 4)
watch(columns, (n) => localStorage.setItem('oms_shop_cols', String(n)))

// Keep the page in sync with the header search and category links.
watch(
  () => [route.query.q, route.query.cat],
  ([qq, cat]) => {
    q.value = String(qq || '')
    activeCat.value = String(cat || 'all')
  },
)
watch(
  () => route.query.offers,
  (v) => (offersOnly.value = v === '1'),
)

function clearQuery() {
  const query = { ...route.query }
  delete query.q
  router.replace({ name: 'products', query }).catch(() => {})
}

function setOffers() {
  const query = { ...route.query }
  delete query.cat
  if (offersOnly.value) delete query.offers
  else query.offers = '1'
  router.replace({ name: 'products', query }).catch(() => {})
}

function setCat(c) {
  const query = { ...route.query }
  delete query.offers
  if (c === 'all') delete query.cat
  else query.cat = c
  router.replace({ name: 'products', query }).catch(() => {})
}

const activeTitle = computed(() =>
  groupKeys.includes(activeCat.value) ? t(`cats.${activeCat.value}`) : categoryLabel(activeCat.value),
)

function inActiveCategory(p) {
  if (activeCat.value === 'all') return true
  if (groupKeys.includes(activeCat.value)) return categoryGroup(p.category) === activeCat.value
  return p.category === activeCat.value
}

const filterCount = computed(() => {
  let n = 0
  if (minPrice.value !== null && minPrice.value !== '') n++
  if (maxPrice.value !== null && maxPrice.value !== '') n++
  if (inStockOnly.value) n++
  if (minRating.value) n++
  if (myPhone.value) n++
  return n
})

function clearFilters() {
  minPrice.value = null
  maxPrice.value = null
  inStockOnly.value = false
  minRating.value = 0
  myPhone.value = ''
}

const filtered = computed(() => {
  const needle = q.value.toLowerCase()
  let result = products.value.filter((p) => {
    if (!inActiveCategory(p)) return false
    if (needle) {
      const hay = `${p.name} ${p.nameAr || ''} ${p.category} ${p.productID} ${categoryLabel(p.category)}`.toLowerCase()
      if (!hay.includes(needle)) return false
    }
    if (inStockOnly.value && p.stockLevel <= 0) return false
    if (minRating.value && (Number(p.rating) || 0) < minRating.value) return false
    if (!fitsPhone(p, myPhone.value)) return false
    if (offersOnly.value && !isOnSale(p)) return false
    const price = Number(p.price)
    const r = rate.value || 1
    if (minPrice.value !== null && minPrice.value !== '' && price < Number(minPrice.value) / r) return false
    if (maxPrice.value !== null && maxPrice.value !== '' && price > Number(maxPrice.value) / r) return false
    return true
  })
  // Options of one product (models, colours) show as a single card.
  result = groupVariants(result)
  if (sortBy.value === 'price-asc') result = [...result].sort((a, b) => Number(a.price) - Number(b.price))
  else if (sortBy.value === 'price-desc') result = [...result].sort((a, b) => Number(b.price) - Number(a.price))
  else if (sortBy.value === 'name-asc') result = [...result].sort((a, b) => productName(a).localeCompare(productName(b)))
  else if (sortBy.value === 'newest') result = [...result].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  else if (sortBy.value === 'popular') result = [...result].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
  else if (sortBy.value === 'rating')
    result = [...result].sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0))
  return result
})

// ----- Pages -----
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / perPage.value)))
const paged = computed(() => filtered.value.slice((page.value - 1) * perPage.value, page.value * perPage.value))
const firstShown = computed(() => (filtered.value.length ? (page.value - 1) * perPage.value + 1 : 0))
const lastShown = computed(() => Math.min(page.value * perPage.value, filtered.value.length))
function goPage(n) {
  page.value = Math.min(Math.max(1, n), pageCount.value)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
// Any change to what is shown starts again from page 1.
watch([q, activeCat, offersOnly, minPrice, maxPrice, inStockOnly, minRating, myPhone, sortBy, perPage], () => (page.value = 1))
const phones = computed(() => phoneModels(products.value))
// A phone chosen earlier opens the filter panel so the customer sees why the list is shorter.
if (myPhone.value) showFilter.value = true

async function load(attempt = 0) {
  loading.value = true
  loadingMessage.value = attempt > 0 ? t('common.wakingUp') : ''
  error.value = null
  try {
    const res = await api.get('/api/products')
    if (!Array.isArray(res.data)) {
      throw new Error('Unexpected API response while loading products.')
    }
    products.value = res.data
  } catch (e) {
    if (attempt < 2 && isRetryableApiError(e)) {
      loadingMessage.value = t('common.wakingUp')
      await sleep(4000)
      return load(attempt + 1)
    }
    error.value = formatApiError(e) || t('products.loadFailed')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.phoneSelect {
  height: 44px;
  min-width: 200px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 0 10px;
  font: inherit;
  background: #fff;
}
.ratingOpts {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ratingOpt {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--ink);
  font-size: 14px;
  cursor: pointer;
}
.ratingOpt.on {
  border-color: var(--gold);
  background: var(--sand-2);
  font-weight: 600;
}
.ratingStar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--gold-text);
  font-weight: 600;
}
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.srOnly {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
/* The title and how many products match, on one line. */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 14px;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 600;
}
.count {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
}

/* Categories on the start side; filters, sort and columns on the end side. */
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
/* What the shopper searched for in the header, with a way to clear it. */
.queryLine {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  color: var(--text);
  font-size: 15px;
}
.queryChip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding-inline: 12px 4px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--ink);
  font-weight: 600;
  max-width: 100%;
}
.queryText {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.clearQuery {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}
.clearQuery:hover {
  background: var(--sand);
  color: var(--ink);
}
.search {
  flex: 1 1 260px;
  max-width: 420px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 0 14px;
  background: #fff;
  height: 44px;
}
.searchIcon {
  color: var(--muted);
}
.searchInput {
  border: 0;
  outline: none;
  width: 100%;
  font-size: 15px;
  color: var(--ink);
  background: transparent;
}
.filterBtn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 16px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--ink);
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.filterBtn.active {
  border-color: var(--ink);
}
.filterBadge {
  background: var(--gold);
  color: var(--ink);
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  padding: 1px 7px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* Filters wear the site's secondary button (white, a hairline, radius 12); the chosen one the primary (ink). */
.chip {
  min-height: 44px;
  padding: 0 16px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  cursor: pointer;
}
.chip:hover {
  background: var(--sand-2);
}
.chip.active {
  background: var(--ink);
  border-color: transparent;
  color: #fff;
}

.filterPanel {
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
  padding: 18px;
  display: grid;
  gap: 14px;
}
.filterGrid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 18px;
}
.filterSection {
  display: grid;
  gap: 8px;
  align-content: start;
}
.filterLabel {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}
.priceRow {
  display: flex;
  align-items: center;
  gap: 8px;
}
.priceInput {
  flex: 1;
  height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 0 12px;
  color: var(--ink);
  width: 0;
}
.priceSep {
  color: var(--muted);
}
.toggleRow {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  font-weight: 500;
  color: var(--ink);
  user-select: none;
}
.toggleCheck {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
}
.toggleTrack {
  width: 42px;
  height: 24px;
  border-radius: 999px;
  background: var(--border-strong);
  display: flex;
  align-items: center;
  padding: 2px;
  transition: background 0.2s;
  flex-shrink: 0;
}
.toggleTrack.on {
  background: var(--ink);
}
.toggleThumb {
  width: 20px;
  height: 20px;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  transition: transform 0.2s;
}
/* flex-end follows the text direction, so the switch works in Arabic and English. */
.toggleTrack.on {
  justify-content: flex-end;
}
.toggleCheck:focus-visible + .toggleTrack {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}
.filterFooter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
.clearBtn {
  min-height: 44px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--ink);
  padding: 0 16px;
  border-radius: 12px;
  font-weight: 500;
  font-size: 14px;
  cursor: pointer;
}
.clearBtn:hover {
  background: var(--sand-2);
}
.filterResult {
  font-size: 13px;
  color: var(--text);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr));
  gap: 20px;
}
.skeleton {
  height: 380px;
  border-radius: 18px;
  background: linear-gradient(90deg, #f1ece2 25%, #f8f4ec 37%, #f1ece2 63%);
  background-size: 400% 100%;
  animation: shimmer 1.4s ease infinite;
}
@keyframes shimmer {
  0% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0 50%;
  }
}
.muted,
.empty {
  color: var(--text);
}
.empty {
  padding: 40px 0;
  text-align: center;
}
.errorBox {
  display: grid;
  gap: 10px;
}
.error {
  margin: 0;
  color: var(--danger);
  background: rgba(154, 42, 22, 0.06);
  border: 1px solid rgba(154, 42, 22, 0.2);
  padding: 10px 12px;
  border-radius: 12px;
}
.retry {
  justify-self: start;
  min-height: 44px;
  border: 0;
  background: var(--ink);
  color: #fff;
  padding: 0 16px;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 560px) {
  .h1 {
    font-size: 28px;
  }
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .skeleton {
    height: 280px;
  }
}
/* ----- Offers, results bar, pages ----- */
.offerChip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--danger);
}
.offerChip.active {
  color: #fff;
}
/* Under the grid: what is shown, the pages, and how many a page. */
.pageFoot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
}
.resultCount {
  color: var(--muted);
  font-size: 14px;
}
.select {
  height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: #fff;
  padding: 0 12px;
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  cursor: pointer;
}
.density {
  display: inline-flex;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  overflow: hidden;
}
.density button {
  height: 42px;
  padding: 0 12px;
  border: 0;
  background: #fff;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  cursor: pointer;
}
.density button.on {
  background: var(--sand);
}
.density .bar {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: var(--muted);
}
.density button.on .bar {
  background: var(--ink);
}
.grid.cols3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.grid.cols4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.pager {
  display: flex;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}
.pageBtn {
  min-width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #fff;
  font-weight: 600;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.pageBtn.on {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}
.pageBtn:disabled {
  opacity: 0.4;
  cursor: default;
}
@media (max-width: 1100px) {
  .grid.cols4 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 820px) {
  .grid.cols3,
  .grid.cols4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .density {
    display: none;
  }
  /* Phones and tablets: the categories in one row that scrolls sideways, to the screen's edges,
     then filters and sort side by side, so the first products show on the first screen. */
  .toolbar {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  .chips {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    margin-inline: -12px;
    padding-inline: 12px;
    scroll-padding-inline: 12px;
  }
  .chips::-webkit-scrollbar {
    display: none;
  }
  .chip {
    flex: 0 0 auto;
    white-space: nowrap;
  }
  .controls {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .controls .search {
    grid-column: 1 / -1;
    max-width: none;
  }
  .filterBtn {
    justify-content: center;
  }
  .sortWrap,
  .sortWrap .select {
    width: 100%;
  }
  .pageFoot {
    justify-content: center;
  }
}
</style>
