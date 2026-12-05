<template>
  <!--
    Home page, built with tasteskill (design-taste-frontend). Kind: product (phone accessories shop).
    Deal: hero product, moment photo-chapters, rhythm dark-band, close close-word, buttons arrow.
    Palette and type: the client's own (black and gold logo; Cairo and IBM Plex Sans Arabic), in place of the dealt ones.
    Every section is a direct child of <main> (the page renders several roots), one screen under the site's sticky header.
  -->

  <!-- 1. Hero: the h1 and its side, then the store's own photograph down to the fold. -->
  <section class="hero hm hm-hero" data-enter aria-labelledby="hmTitle">
    <div class="wrap hm-col">
    <div class="hero-text hm-heroIn">
    <div class="hm-heroHead">
      <h1 id="hmTitle" data-enter-whole>{{ tp('Chargers, cases and earbuds for your phone') }}</h1>
      <div class="hm-heroSide">
        <p class="hm-lead">{{ heroLead }}</p>
        <div class="hm-actions">
          <button v-if="isStaff" class="btn btn--primary hm-btn" type="button" @click="goPrimary">
            {{ t('home.staffCta') }}
          </button>
          <RouterLink v-else class="btn btn--primary hm-btn" :to="{ name: 'products' }">{{ tp('Shop accessories') }}</RouterLink>
          <RouterLink v-if="!isStaff" class="btn btn--secondary hm-arrow" :to="{ name: 'products', query: { offers: '1' } }">
            {{ tp('See the offers') }}<AppIcon name="arrow" :size="16" class="hm-arrowIcon" />
          </RouterLink>
        </div>
        <p class="hm-facts">
          <span>{{ tp('Returns within 7 days of delivery') }}</span>
          <span>{{ tp('Same or next day delivery in {city}').replace('{city}', localCity) }}</span>
        </p>
      </div>
    </div>
    <figure class="hero__stage hm-heroPic">
      <img
        :src="siteHeroUrl"
        :srcset="`${heroSmall} 800w, ${siteHeroUrl} 1600w`"
        sizes="(max-width: 1279px) 100vw, 1240px"
        :alt="tp('Phones on a blue table')"
        width="1600"
        height="1068"
        fetchpriority="high"
      />
    </figure>
    </div>
    </div>
  </section>

  <!-- 2. The range: the photo-chapters moment, one chapter for each section of the shop. -->
  <section
    v-if="chapters.length >= 2"
    :key="chapterKey"
    ref="rangeEl"
    class="hm hm-range"
    data-moment="photo-chapters"
    aria-labelledby="hmRange"
  >
    <div class="wrap mo-ph">
      <div class="mo-ph__head">
        <h2 id="hmRange">{{ tp('Four sections in the shop') }}</h2>
        <p class="hm-lead">{{ tp('Every price is shown in riyals before you add it to the cart.') }}</p>
      </div>
      <ol class="mo-ph__list">
        <li v-for="c in chapters" :key="c.key" class="mo-ph__ch">
          <figure class="mo-ph__pic">
            <img :src="c.photo" :srcset="c.srcset" sizes="(max-width: 767px) 170vw, (max-width: 1279px) 100vw, 1240px" :alt="c.pic.name" width="1600" height="1200" loading="lazy" />
          </figure>
          <h3>{{ c.label }}</h3>
          <p>{{ c.line }}</p>
          <RouterLink class="hm-arrow hm-arrow--plain" :to="{ name: 'products', query: { cat: c.key } }">
            {{ tp('Shop {section}').replace('{section}', c.label) }}<AppIcon name="arrow" :size="16" class="hm-arrowIcon" />
          </RouterLink>
        </li>
      </ol>
    </div>
  </section>

  <!-- 3. The dark band: offers, else best sellers, else one product from each section. -->
  <section v-if="band.items.length" class="hm hm-band" aria-labelledby="hmBand">
    <div class="wrap hm-col">
    <div class="hm-bandHead">
      <div>
        <h2 id="hmBand">{{ tp(band.title) }}</h2>
        <p class="hm-lead">{{ tp(band.lead) }}</p>
      </div>
      <RouterLink class="hm-arrow hm-arrow--plain" :to="band.to">
        {{ tp('See all products') }}<AppIcon name="arrow" :size="16" class="hm-arrowIcon" />
      </RouterLink>
    </div>
    <div class="hm-grid">
      <ProductCard v-for="p in band.items" :key="p.productID" :product="p" />
    </div>
    </div>
  </section>

  <!-- 4. Order tracking: the steps in words, and the order card as the account shows it. -->
  <section class="hm hm-track" aria-labelledby="hmTrack">
    <div class="wrap hm-split">
      <div class="hm-trackText">
        <h2 id="hmTrack">{{ tp('Follow your order from your account') }}</h2>
        <p>{{ tp('Every order goes through four steps: placed, processing, shipped, delivered. We add the tracking number when the parcel goes to the courier.') }}</p>
        <RouterLink class="btn btn--primary hm-btn" :to="ordersLink">{{ tp('Open my orders') }}</RouterLink>
      </div>
      <div class="hm-order" role="img" :aria-label="tp('An order in your account, at the shipped step')" data-ui>
        <div class="hm-orderTop">
          <span class="hm-orderTitle">{{ tp('Your order') }}</span>
          <span class="hm-orderState">{{ statusLabel('Shipped') }}</span>
        </div>
        <div v-if="trackItem" class="hm-orderItem">
          <img :src="sized(trackItem, 200)" alt="" width="96" height="96" loading="lazy" />
          <span class="hm-orderName" dir="auto">{{ trackItem.name }}</span>
          <span class="hm-orderPrice" dir="ltr">{{ format(trackItem.price) }}</span>
        </div>
        <dl v-if="trackItem" class="hm-orderRows">
          <div><dt>{{ tp('Payment') }}</dt><dd>{{ tp('Cash on delivery') }}</dd></div>
          <div><dt>{{ tp('Total') }}</dt><dd dir="ltr">{{ format(trackItem.price) }}</dd></div>
        </dl>
        <ol class="hm-steps">
          <li v-for="(s, i) in steps" :key="s" :class="{ done: i <= 2, now: i === 2 }">
            <span class="hm-stepDot"><AppIcon v-if="i < 2" name="check" :size="14" /></span>
            <span>{{ statusLabel(s) }}</span>
          </li>
        </ol>
        <p class="hm-orderNote">{{ tp('The tracking number shows here once the courier has the parcel.') }}</p>
      </div>
    </div>
  </section>

  <!-- 5. Questions before ordering: plain answers, the one admission (card is test mode). -->
  <section class="hm hm-faq" aria-labelledby="hmFaq">
    <div class="wrap hm-faqGrid">
      <div class="hm-faqHead">
        <h2 id="hmFaq">{{ tp('Questions before you order') }}</h2>
        <p class="hm-lead">{{ tp('The full terms are on the delivery and returns pages.') }}</p>
        <RouterLink class="hm-arrow hm-arrow--plain" :to="{ name: 'policy', params: { kind: 'returns' } }">
          {{ tp('Read the returns policy') }}<AppIcon name="arrow" :size="16" class="hm-arrowIcon" />
        </RouterLink>
      </div>
      <dl class="hm-faqList">
        <div v-for="f in faq" :key="f.q" class="hm-q">
          <dt><AppIcon :name="f.icon" :size="20" class="hm-qIcon" />{{ f.q }}</dt>
          <dd>{{ f.a }}</dd>
        </div>
      </dl>
    </div>
  </section>

  <!-- 6. Close: one line, the main action, the shop's name set large. -->
  <section class="hm hm-close" aria-labelledby="hmClose">
    <div class="wrap hm-col">
    <div class="hm-closeHead">
      <div class="hm-closeText">
      <h2 id="hmClose">{{ tp('Every accessory on one page') }}</h2>
      <div class="hm-actions">
        <RouterLink class="btn btn--primary hm-btn" :to="{ name: 'products' }">{{ tp('Shop accessories') }}</RouterLink>
        <RouterLink v-if="!auth.token" class="btn btn--secondary hm-arrow" :to="{ name: 'register' }">
          {{ tp('Create an account') }}<AppIcon name="arrow" :size="16" class="hm-arrowIcon" />
        </RouterLink>
      </div>
      </div>
      <img class="hm-logo" :src="siteLogoUrl" :alt="tp('Al-Wakeel Al-Shamel')" width="724" height="595" loading="lazy" />
    </div>
    <p class="hm-word" aria-hidden="true">{{ tp('Al-Wakeel Al-Shamel') }}</p>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { productImageUrl, siteHeroUrl, siteLogoUrl } from '../utils/images'
import { discountPercent, isOnSale } from '../utils/pricing'
import { loadSettings } from '../stores/settings'
import { delivery, loadDelivery } from '../stores/delivery'
import { useI18n } from '../i18n'
import { formatSar as format } from '../composables/useCurrency'
import AppIcon from '../components/AppIcon.vue'
import ProductCard from '../components/ProductCard.vue'
import { groupVariants } from '../utils/variants'
import { loadCategories } from '../stores/categories'

const { t, tp, locale, statusLabel, categoryGroup } = useI18n()
const router = useRouter()
const auth = useAuthStore()
auth.hydrate()

// The motion layer and the moments are the kit's own files, served as they are from public/assets.
const KIT = '/assets/'

const products = ref([])
const isStaff = computed(() => !!auth.token && auth.role !== 'Customer')
const inStock = (p) => Number(p.stockLevel) > 0
const hasPhoto = (p) => /^(https?:|\/api\/)/.test(String(p.imageUrl || ''))

const localCity = computed(() => {
  const d = delivery.value
  if (locale.value === 'ar') return d?.localCityAr || 'جدة'
  return d?.localCity || 'Jeddah'
})

// Brands named in the lead are read from the catalogue, never typed in.
const GENERIC = new Set(['Fast', 'Wireless', 'Phone', 'Power', 'QA', 'USB', 'USB-C', 'Clear', 'Magnetic', 'Case', 'Charger', 'Cable'])
function brandOf(p) {
  const w = String(p.name || '').trim().split(/\s+/)[0] || ''
  return /^[A-Z][A-Za-z0-9-]+$/.test(w) && !GENERIC.has(w) ? w : ''
}
function brandsOf(list, n) {
  const seen = []
  for (const p of list) {
    const b = brandOf(p)
    if (b && !seen.includes(b)) seen.push(b)
    if (seen.length >= n) break
  }
  return seen
}
function joinList(items) {
  if (locale.value === 'ar') return items.length > 1 ? `${items.slice(0, -1).join(' و')} و${items[items.length - 1]}` : items[0] || ''
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || ''
}

const heroLead = computed(() => {
  const brands = brandsOf(products.value, 3)
  const pay = tp('Pay cash on delivery and follow your order from your account.')
  return brands.length >= 2 ? `${tp('Brands like {brands}.').replace('{brands}', joinList(brands))} ${pay}` : pay
})

// A large frame wants a larger copy of the same catalogue photograph (the photo service resizes by its w=).
const heroSmall = '/images/hero-800.jpg'
const sized = (p, w) => productImageUrl(p).replace(/([?&])w=\d+/, `$1w=${w}`)
const big = (p) => sized(p, 1600)
const srcsetOf = (p) => (/[?&]w=\d+/.test(productImageUrl(p)) ? [600, 1000, 1600].map((w) => `${sized(p, w)} ${w}w`).join(', ') : undefined)

// ----- The range: one chapter for each section of the shop -----
const GROUPS = ['chargers', 'earphones', 'cases', 'powerbanks']
function countLine(n) {
  if (locale.value !== 'ar') return n === 1 ? '1 product' : `${n} products`
  if (n === 1) return 'منتج واحد'
  if (n === 2) return 'منتجان'
  if (n <= 10) return `${n} منتجات`
  return `${n} منتجًا`
}
const chapters = computed(() =>
  GROUPS.map((g) => {
    const items = products.value.filter((p) => categoryGroup(p.category) === g)
    if (!items.length) return null
    const pic = items.find((p) => inStock(p) && hasPhoto(p)) || items.find(hasPhoto) || items[0]
    const from = Math.min(...items.map((p) => Number(p.price) || Infinity))
    const brands = brandsOf(items, 3)
    const parts = [`${countLine(items.length)}، ${tp('from')} ${format(from)}.`]
    if (locale.value !== 'ar') parts[0] = `${countLine(items.length)}, ${tp('from')} ${format(from)}.`
    if (brands.length) parts.push(`${tp('Brands')}: ${joinList(brands)}.`)
    return { key: g, label: t(`cats.${g}`), pic, photo: big(pic), srcset: srcsetOf(pic), line: parts.join(' ') }
  }).filter(Boolean),
)
const chapterKey = computed(() => `${locale.value}:${chapters.value.map((c) => c.pic.productID).join(',')}`)
const used = computed(() => new Set(chapters.value.map((c) => c.pic.productID)))

// ----- The band: offers, else best sellers, else one product from each section -----
const band = computed(() => {
  const free = products.value.filter((p) => inStock(p) && !used.value.has(p.productID))
  const offers = free.filter(isOnSale).sort((a, b) => discountPercent(b) - discountPercent(a))
  if (offers.length >= 2)
    return { title: 'Offers on now', lead: 'The old price is crossed out next to the new one.', items: offers.slice(0, 4), to: { name: 'products', query: { offers: '1' } } }
  const sold = free.filter((p) => Number(p.soldCount) > 0).sort((a, b) => Number(b.soldCount) - Number(a.soldCount))
  if (sold.length >= 4)
    return { title: 'Most ordered', lead: 'Counted from the orders placed on this site.', items: sold.slice(0, 4), to: { name: 'products' } }
  const picks = []
  for (const g of GROUPS) {
    const p = free.find((x) => categoryGroup(x.category) === g && hasPhoto(x))
    if (p) picks.push(p)
  }
  return { title: 'One from each section', lead: 'All four are in stock and ready to order.', items: picks, to: { name: 'products' } }
})

// ----- Tracking -----
const steps = ['Placed', 'Processing', 'Shipped', 'Delivered']
const trackItem = computed(() => {
  const taken = new Set([...used.value, ...band.value.items.map((p) => p.productID)])
  return products.value.find((p) => hasPhoto(p) && !taken.has(p.productID)) || null
})
const ordersLink = computed(() => (auth.token ? { name: 'customerOrders' } : { name: 'login', query: { next: '/customer/orders' } }))

// ----- Questions -----
const faq = computed(() => [
  { icon: 'cash', q: tp('How do I pay?'), a: tp('Cash on delivery. The card form on the site is in test mode for now and takes no real payment.') },
  {
    icon: 'truck',
    q: tp('When does my order arrive?'),
    a: tp('In {city}: the same or the next day. Other cities in Saudi Arabia: 2 to 5 business days.').replace('{city}', localCity.value),
  },
  { icon: 'refresh', q: tp('Can I return a product?'), a: tp('Yes, within 7 days of receiving it. Request the return from My orders and choose a reason.') },
  { icon: 'user', q: tp('Do I need an account to order?'), a: tp('Yes. Sign up with your email, and confirm it from the link we send before your first order.') },
])

function goPrimary() {
  if (auth.role === 'Warehouse Manager') return router.push({ name: 'warehouseDashboard' })
  if (auth.role === 'Retail Salesperson') return router.push({ name: 'salesDashboard' })
  if (auth.role === 'Admin') return router.push({ name: 'adminDashboard' })
  return router.push({ name: 'products' })
}

async function loadProducts() {
  try {
    const res = await api.get('/api/products')
    if (Array.isArray(res.data)) products.value = groupVariants(res.data)
  } catch {
    // The hero, tracking and questions still stand without the catalogue.
  }
}

// ----- Screens: one section per screen under the site's sticky header -----
const html = document.documentElement
let ro = null
function measure() {
  const top = document.querySelector('.stickyTop')
  const bar = document.querySelector('.bottomBar')
  const h = top ? Math.round(top.getBoundingClientRect().height) : 0
  const b = bar && getComputedStyle(bar).display !== 'none' ? Math.round(bar.getBoundingClientRect().height) : 0
  html.style.setProperty('--hdr', `${h}px`)
  html.style.setProperty('--hm-bar', `${b}px`)
}

// ----- The kit: motion layer and the photo-chapters moment -----
function linkCss(href) {
  if (document.querySelector(`link[href="${href}"]`)) return
  const l = document.createElement('link')
  l.rel = 'stylesheet'
  l.href = href
  document.head.appendChild(l)
}
const rangeEl = ref(null)
let moments = null
async function mountRange() {
  await nextTick()
  const el = rangeEl.value
  if (!el || el.__momentP) return
  try {
    window.__momentsManual = true
    moments ||= await import(/* @vite-ignore */ `${KIT}moments/moments.js`)
    await moments.mount(el)
  } catch (e) {
    console.warn('home: the range stays still', e)
  }
}
function destroyRange() {
  try {
    rangeEl.value?.__moment?.destroy?.()
  } catch {
    /* the section is being replaced anyway */
  }
}
watch(chapterKey, () => {
  destroyRange()
  mountRange()
}, { flush: 'pre' })

onMounted(async () => {
  measure()
  const top = document.querySelector('.stickyTop')
  if (top && 'ResizeObserver' in window) {
    ro = new ResizeObserver(measure)
    ro.observe(top)
  }
  window.addEventListener('resize', measure)
  linkCss(`${KIT}motion/motion.css`)
  import(/* @vite-ignore */ `${KIT}motion/motion.js`)
    .then((m) => m.init())
    .catch(() => {})
  loadCategories()
  loadSettings()
  loadDelivery()
  await loadProducts()
  mountRange()
})
onUnmounted(() => {
  destroyRange()
  ro?.disconnect()
  window.removeEventListener('resize', measure)
})
</script>

<style scoped>
/*
 * One system for the page: the kit's spacing and type tokens, set on every section from the brand's own
 * values (black and gold, Cairo and IBM Plex Sans Arabic). Headings at 500, no letter spacing on Arabic.
 * One screen is the viewport under the site's sticky header (--hdr, measured on mount).
 */
.hm {
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 24px;
  --s-6: 32px;
  --s-7: 48px;
  --s-8: 64px;
  --r-md: 14px;
  --r-lg: 22px;
  --font-text: var(--font-body);
  --font-display: var(--font-head);
  --display-weight: 500;
  --display-tracking: 0;
  --t-small: 14px;
  --t-lead: 19px;
  --t-h3: 26px;
  --nav: var(--hdr, 0px);
  --bar: var(--hm-bar, 0px);
  --action: var(--ink);
  --action-ink: #fff;
  --card: #fff;
  --line-strong: var(--border-strong);
  --screen: calc(100vh - var(--hdr, 0px));
  --screen: calc(100svh - var(--hdr, 0px));
  --hm-text: #4d473e; /* body text at 8:1 on the ground */
  box-sizing: border-box;
  min-height: var(--screen);
  padding-block: var(--s-8);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--s-6);
  color: var(--hm-text);
}
/* a focus ring in ink: the gold one is too faint on the light ground */
.hm a:focus-visible,
.hm button:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 3px;
}
.wrap {
  width: 100%;
}
.hm-col {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: inherit;
}
.hm h1,
.hm h2 {
  margin: 0;
  font-family: var(--font-head);
  font-weight: 500;
  color: var(--ink);
  letter-spacing: 0;
}
.hm h2 {
  font-size: clamp(28px, 2.6vw, 40px);
  line-height: 1.3;
  max-width: 22ch;
}
.hm-lead {
  margin: 0;
  font-size: var(--t-lead);
  line-height: 1.7;
  color: var(--hm-text);
  max-width: 40ch;
}

/* ----- Buttons: one solid action, the second as a text link with an arrow ----- */
.hm-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--s-5);
}
.btn {
  font: inherit;
  cursor: pointer;
  text-decoration: none;
}
.hm-btn {
  height: 48px;
  padding: 0 28px;
  border: 0;
  border-radius: 12px;
  background: var(--action);
  color: var(--action-ink);
  font-size: 16px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}
.hm-arrow {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  color: var(--ink);
  font-size: 16px;
  font-weight: 500;
  text-decoration: none;
  background: none;
  border: 0;
  padding: 0;
  height: auto;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 6px;
  text-decoration-color: transparent;
  position: relative;
  transition: text-decoration-color 0.15s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.hm-arrow::before {
  content: '';
  position: absolute;
  inset: -10px -4px;
}
.hm-arrow:hover,
.hm-arrow:focus-visible {
  text-decoration-color: currentColor;
}
.hm-arrowIcon {
  flex: none;
  transition: transform 0.15s cubic-bezier(0.2, 0.8, 0.2, 1);
}
/* the arrow points the way the line reads: left in Arabic */
[dir='rtl'] .hm-arrowIcon {
  transform: scaleX(-1);
}
.hm-arrow:hover .hm-arrowIcon {
  transform: translateX(3px);
}
[dir='rtl'] .hm-arrow:hover .hm-arrowIcon {
  transform: scaleX(-1) translateX(3px);
}

/* ----- 1. Hero ----- */
.hm-hero {
  justify-content: flex-start;
}
.hm-hero .hm-col {
  justify-content: flex-start;
}
.hm-heroIn {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: inherit;
}
.hm-hero {
  padding-block: var(--s-7) calc(var(--s-5) + var(--bar));
  gap: var(--s-6);
}
.hm-heroHead {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--s-5);
  row-gap: var(--s-5);
  align-items: start;
}
.hm-hero h1 {
  grid-column: 1 / span 6;
  font-size: clamp(36px, 4.2vw, 60px);
  line-height: 1.25;
}
.hm-heroSide {
  grid-column: 7 / span 6;
  display: grid;
  gap: var(--s-5);
}
.hm-heroSide .hm-lead {
  font-size: 17px;
}
.hm-facts {
  margin: 0;
  display: grid;
  gap: var(--s-1);
  font-size: var(--t-small);
  color: var(--hm-text);
}
.hm-heroPic {
  position: relative;
  flex: 1 1 auto;
  min-height: min(220px, 24vh);
  margin: 0;
  border-radius: var(--r-lg);
  overflow: hidden;
  background: #cfe3e6;
}
.hm-heroPic img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 60%;
  display: block;
}

/* ----- 2. Range (the moment's own CSS lays it out; this only sets the brand's type) ----- */
.hm-range .hm-lead {
  font-size: 17px;
}

/* ----- 3. Dark band: the ground runs edge to edge behind the wrap ----- */
.hm-band {
  position: relative;
  isolation: isolate;
  gap: var(--s-6);
}
.hm-band::before {
  content: '';
  position: absolute;
  inset: 0 calc(50% - 50vw);
  background: #0f0e0c;
  z-index: -1;
}
.hm-band h2 {
  color: #f3eee4;
}
.hm-band .hm-lead {
  color: #b9ad94;
  font-size: 17px;
}
.hm-band .hm-arrow {
  color: #f3eee4;
}
.hm-bandHead {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--s-5);
  flex-wrap: wrap;
}
.hm-bandHead > div {
  display: grid;
  gap: var(--s-3);
}
.hm-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--s-5);
}
/* the whole name shows here (four cards, room for it), so nothing is clipped under the stock line */
.hm-grid :deep(.name) {
  display: block;
  -webkit-line-clamp: unset;
  overflow: visible;
}
.hm-grid :deep(.add) {
  height: 48px;
}
.hm-grid :deep(.sold) {
  color: var(--text);
}

/* ----- 4. Tracking: the words and the order card side by side ----- */
.hm-split {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--s-5);
  row-gap: var(--s-7);
  align-items: start;
}
.hm-trackText {
  grid-column: 1 / span 5;
  display: grid;
  gap: var(--s-5);
  justify-items: start;
}
.hm-trackText p {
  margin: 0;
  font-size: 17px;
  line-height: 1.8;
  max-width: 40ch;
}
.hm-order {
  grid-column: 7 / span 6;
  display: grid;
  gap: var(--s-5);
  padding: 40px;
  border-radius: var(--r-lg);
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 24px 48px -32px rgba(20, 20, 20, 0.28);
}
.hm-orderTop {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--s-3);
}
.hm-orderTitle {
  font-family: var(--font-head);
  font-weight: 500;
  font-size: 20px;
  color: var(--ink);
}
.hm-orderState {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  font-size: 14px;
  font-weight: 500;
  color: var(--gold-text);
}
.hm-orderState::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--gold);
}
.hm-orderRows {
  margin: 0;
  display: grid;
  gap: var(--s-2);
  font-size: 15px;
}
.hm-orderRows div {
  display: flex;
  justify-content: space-between;
  gap: var(--s-3);
}
.hm-orderRows dt {
  color: var(--text);
}
.hm-orderRows dd {
  margin: 0;
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}
.hm-orderItem {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--s-4);
  padding: var(--s-4);
  border-radius: var(--r-md);
  background: var(--bg);
}
.hm-orderItem img {
  width: 96px;
  height: 96px;
  border-radius: 10px;
  object-fit: cover;
  display: block;
}
.hm-orderName {
  color: var(--ink);
  font-weight: 500;
  font-size: 15px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.hm-orderPrice {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  font-size: 15px;
}
.hm-steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  position: relative;
}
/* the line between the dots: drawn as far as the current step */
.hm-steps::before,
.hm-steps::after {
  content: '';
  position: absolute;
  top: 11px;
  inset-inline-start: 12.5%;
  height: 2px;
  background: var(--border);
  width: 75%;
}
.hm-steps::after {
  background: var(--ink);
  width: 50%;
}
.hm-steps li {
  position: relative;
  z-index: 1;
  display: grid;
  justify-items: center;
  gap: var(--s-2);
  font-size: 13px;
  color: var(--muted);
  text-align: center;
}
.hm-steps li.done {
  color: var(--ink);
}
.hm-stepDot {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--surface);
  border: 2px solid var(--border-strong);
  display: grid;
  place-items: center;
  box-sizing: border-box;
}
.hm-steps li.done .hm-stepDot {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}
.hm-steps li.now .hm-stepDot {
  background: var(--surface);
  border: 6px solid var(--ink);
}
.hm-orderNote {
  margin: 0;
  font-size: 13px;
  color: var(--text);
}

/* ----- 5. Questions ----- */
.hm-faqGrid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--s-5);
  row-gap: var(--s-6);
  align-items: start;
}
.hm-faqHead {
  grid-column: 1 / span 5;
  display: grid;
  gap: var(--s-4);
  justify-items: start;
}
.hm-faqHead .hm-lead {
  font-size: 17px;
}
.hm-faqList {
  grid-column: 7 / span 6;
  margin: 0;
  border-top: 1px solid var(--border-strong);
}
.hm-q {
  display: grid;
  gap: var(--s-2);
  padding: var(--s-5) 0;
  border-bottom: 1px solid var(--border-strong);
}
.hm-q dt {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  font-family: var(--font-head);
  font-weight: 500;
  font-size: 20px;
  line-height: 1.4;
  color: var(--ink);
}
.hm-qIcon {
  flex: none;
  color: var(--gold-text);
}
.hm-q dd {
  margin: 0;
  padding-inline-start: 32px;
  font-size: 16px;
  line-height: 1.8;
  max-width: 56ch;
}

/* ----- 6. Close: the shop's name set as large as the wrap allows ----- */
.hm-close {
  padding-block: var(--s-8) var(--s-6);
}
.hm-close .hm-col {
  justify-content: center;
  gap: var(--s-8);
}
.hm-logo {
  grid-column: 10 / span 3;
  width: 100%;
  height: auto;
  border-radius: var(--r-lg);
  display: block;
}
.hm-closeHead {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--s-5);
  align-items: center;
}
.hm-closeText h2 {
  max-width: none;
}
.hm-closeText {
  grid-column: 1 / span 8;
  display: grid;
  gap: var(--s-5);
  justify-items: start;
}
.hm-word {
  margin: 0;
  font-family: var(--font-head);
  font-weight: 500;
  /* the name fills the wrap and never past it (its width is about 6.4 times its size) */
  font-size: min(196px, calc((100vw - 40px) / 6.6));
  line-height: 1.05;
  color: var(--ink);
  white-space: nowrap;
  letter-spacing: 0;
}
/* the Latin name is longer: about ten times its size */
[dir='ltr'] .hm-word {
  font-size: min(136px, calc((100vw - 40px) / 10.4));
}

/* ----- Tablet ----- */
@media (max-width: 1023px) {
  .hm-hero h1 {
    grid-column: 1 / -1;
  }
  .hm-heroSide {
    grid-column: 1 / -1;
  }
  .hm-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .hm-trackText,
  .hm-order {
    grid-column: 1 / -1;
  }
  .hm-faqHead,
  .hm-faqList {
    grid-column: 1 / -1;
  }
  /* a tall screen: the name on two lines, one word each, as large as the width allows */
  .hm-word {
    white-space: normal;
    font-size: min(260px, calc((100vw - 32px) / 3.5));
    line-height: 1.15;
  }
  [dir='ltr'] .hm-word {
    font-size: min(200px, calc((100vw - 32px) / 5.4));
  }
  .hm-closeText {
    grid-column: 1 / span 8;
  }
  .hm-logo {
    grid-column: 10 / span 3;
  }
}

/* ----- Small phones: one product card, its name has room ----- */
@media (max-width: 360px) {
  .hm-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .hm-grid > :nth-child(n + 2) {
    display: none;
  }
}

/* ----- Phone ----- */
@media (max-width: 639px) {
  .hm {
    padding-block: var(--s-7);
    gap: var(--s-5);
  }
  .hm-hero {
    padding-block: var(--s-5) calc(var(--s-4) + var(--bar));
    gap: var(--s-5);
  }
  .hm-hero h1 {
    font-size: 32px;
  }
  .hm-heroSide {
    grid-column: 1 / -1;
    gap: var(--s-4);
  }
  .hm-heroSide .hm-lead,
  .hm-lead {
    font-size: 16px;
  }
  .hm-heroPic {
    min-height: 200px;
  }
  .hm h2 {
    font-size: 26px;
  }
  .hm-order {
    padding: var(--s-5);
  }
  .hm-orderItem {
    grid-template-columns: 56px minmax(0, 1fr) auto;
  }
  .hm-orderItem img {
    width: 56px;
    height: 56px;
  }
  .hm-q dt {
    font-size: 17px;
  }
  .hm-q {
    padding: var(--s-4) 0;
  }
  /* one row of two on a phone, so the band stays one screen; the link opens the rest */
  .hm-grid > :nth-child(n + 3) {
    display: none;
  }
  .hm-q dd {
    padding-inline-start: 0;
  }
  .hm-close {
    padding-block: var(--s-7) calc(var(--s-5) + var(--bar));
  }
  .hm-logo {
    grid-column: 10 / span 3;
  }
  .hm-band {
    padding-bottom: calc(var(--s-7) + var(--bar));
  }
}
</style>

<style>
/* The page around the home's sections: no padding of its own, so each section owns its screen. */
main.content:has(> .hm-hero) {
  padding-top: 0;
  padding-bottom: 0;
}
/* The site's header is sticky in the flow (not laid over the page), so the range's pinned box starts under it.
   (html first: the moment's own sheet loads after this one with the same selector.) */
html main [data-moment='photo-chapters'][data-moment].is-live > .mo-ph {
  top: var(--hdr, 0px);
  height: calc(100vh - var(--hdr, 0px));
  height: calc(100svh - var(--hdr, 0px));
  padding-top: var(--s-6);
}
/* The moment's panel sits at the start corner of the photograph, so in Arabic on its right. */
[dir='rtl'] [data-moment='photo-chapters'].is-live .mo-ph__panel {
  left: auto;
  right: var(--s-5);
}
[data-moment='photo-chapters'] .mo-ph__ch h3 {
  letter-spacing: 0;
}
[data-moment='photo-chapters'] .mo-ph__words .hm-arrow {
  justify-self: start;
  margin-top: var(--s-2);
}
@media (max-width: 639px) {
  [dir='rtl'] [data-moment='photo-chapters'].is-live .mo-ph__panel {
    left: var(--s-3);
    right: var(--s-3);
  }
}
</style>
