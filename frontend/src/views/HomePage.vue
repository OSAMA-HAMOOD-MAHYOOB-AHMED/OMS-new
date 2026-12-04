<template>
  <div class="home">
    <!-- Slider: the welcome slide plus offers / discount code / delivery slides. -->
    <section
      class="slider"
      :aria-label="tp('Highlights')"
      aria-roledescription="carousel"
      @mouseenter="paused = true"
      @mouseleave="paused = false"
      @focusin="paused = true"
      @focusout="paused = false"
    >
      <Transition name="slide" mode="out-in">
        <div :key="current.key" class="hero" role="group" aria-roledescription="slide" :aria-label="`${slide + 1} / ${slides.length}`">
          <div class="heroText">
            <component :is="slide === 0 ? 'h1' : 'h2'" class="h1">
              {{ current.title1 }}<br v-if="current.title2" />
              <span v-if="current.title2" class="gold">{{ current.title2 }}</span>
            </component>
            <p class="sub">{{ current.sub }}</p>
            <div class="cta">
              <button v-if="current.key === 'welcome'" class="goldBtn" type="button" @click="goPrimary">
                {{ isStaff ? t('home.staffCta') : t('home.shopNow') }}
              </button>
              <RouterLink v-else class="goldBtn" :to="current.to">{{ current.cta }}</RouterLink>
              <RouterLink v-if="current.key === 'welcome' && !auth.token" class="outlineBtn" :to="{ name: 'register' }">
                {{ t('home.createAccount') }}
              </RouterLink>
            </div>
          </div>
          <div class="heroMedia">
            <img :src="current.image" alt="" />
          </div>
        </div>
      </Transition>

      <template v-if="slides.length > 1">
        <button class="arrow prev" type="button" :aria-label="tp('Previous slide')" @click="go(slide - 1)">
          <AppIcon name="chevron" :size="20" :style="isRtl ? '' : 'transform: scaleX(-1)'" />
        </button>
        <button class="arrow next" type="button" :aria-label="tp('Next slide')" @click="go(slide + 1)">
          <AppIcon name="chevron" :size="20" :style="isRtl ? 'transform: scaleX(-1)' : ''" />
        </button>
        <div class="dots">
          <button
            v-for="(sl, i) in slides"
            :key="sl.key"
            type="button"
            class="dotBtn"
            :class="{ on: i === slide }"
            :aria-label="`${tp('Slide')} ${i + 1}`"
            :aria-current="i === slide ? 'true' : undefined"
            @click="go(i)"
          />
        </div>
      </template>
    </section>

    <section class="section" aria-labelledby="catsTitle">
      <h2 id="catsTitle" class="sectionTitle">{{ t('home.browseCats') }}</h2>
      <div class="cats">
        <RouterLink v-for="c in shopCategories" :key="c.name" class="cat" :to="{ name: 'products', query: { cat: c.name } }">
          <span class="catIcon"><AppIcon :name="categoryIcon(c.name)" :size="20" /></span>
          <span class="catText">
            <span class="catName">{{ categoryLabel(c.name) }}</span>
            <span class="catCount">{{ countLabel(c.productCount) }}</span>
          </span>
        </RouterLink>
      </div>
    </section>

    <section v-if="products.length" class="section" aria-labelledby="offersTitle">
      <div class="sectionHead">
        <h2 id="offersTitle" class="sectionTitle">{{ tp('Offers') }}</h2>
        <RouterLink class="more" :to="{ name: 'products', query: { offers: '1' } }">{{ t('common.viewAll') }}</RouterLink>
      </div>
      <div v-if="offers.length" class="grid">
        <ProductCard v-for="p in offers" :key="p.productID" :product="p" />
      </div>
      <div v-else class="noOffers">
        <span class="noOffersIcon"><AppIcon name="percent" :size="20" /></span>
        <div class="noOffersText">
          <strong>{{ tp('No offers right now') }}</strong>
          <span>{{ tp('New offers are added here. Meanwhile, check our discount codes.') }}</span>
        </div>
        <RouterLink class="noOffersBtn" :to="{ name: 'vouchers' }">{{ tp('Vouchers') }}</RouterLink>
      </div>
    </section>

    <section v-if="featured.length" class="section" aria-labelledby="featuredTitle">
      <div class="sectionHead">
        <h2 id="featuredTitle" class="sectionTitle">{{ t('home.featured') }}</h2>
        <RouterLink class="more" :to="{ name: 'products' }">{{ t('common.viewAll') }}</RouterLink>
      </div>
      <div class="grid">
        <ProductCard v-for="p in featured" :key="p.productID" :product="p" />
      </div>
    </section>

    <section v-if="recentlyViewed.length" class="section" aria-labelledby="recentTitle">
      <div class="sectionHead">
        <h2 id="recentTitle" class="sectionTitle">{{ tp('Recently viewed') }}</h2>
        <RouterLink v-if="auth.token && auth.role === 'Customer'" class="more" to="/favourites">{{ tp('My favourites') }}</RouterLink>
      </div>
      <div class="grid">
        <ProductCard v-for="p in recentlyViewed" :key="p.productID" :product="p" />
      </div>
    </section>

    <section v-for="row in categoryRows" :key="row.name" class="section" :aria-label="categoryLabel(row.name)">
      <div class="sectionHead">
        <h2 class="sectionTitle">{{ categoryLabel(row.name) }}</h2>
        <RouterLink class="more" :to="{ name: 'products', query: { cat: row.name } }">{{ t('common.viewAll') }}</RouterLink>
      </div>
      <div class="grid">
        <ProductCard v-for="p in row.items" :key="p.productID" :product="p" />
      </div>
    </section>

    <section class="why">
      <div v-for="w in why" :key="w.title" class="whyItem">
        <span class="whyIcon"><AppIcon :name="w.icon" :size="20" /></span>
        <span class="whyText">
          <span class="whyTitle">{{ t(w.title) }}</span>
          <span class="whyBody">{{ t(w.body) }}</span>
        </span>
      </div>
    </section>

    <section v-if="!auth.token" class="ctaBand">
      <div>
        <h2 class="ctaTitle">{{ t('home.ctaTitle') }}</h2>
        <p class="ctaSub">{{ t('home.ctaSub') }}</p>
      </div>
      <RouterLink class="goldBtn" :to="{ name: 'register' }">{{ t('home.createAccount') }}</RouterLink>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { productImageUrl, siteHeroUrl } from '../utils/images'
import { discountPercent, isOnSale } from '../utils/pricing'
import { loadSettings, localized } from '../stores/settings'
import { useI18n } from '../i18n'
import AppIcon from '../components/AppIcon.vue'
import ProductCard from '../components/ProductCard.vue'
import { recentIds } from '../utils/recent'
import { groupVariants } from '../utils/variants'
import { loadCategories, shopCategories } from '../stores/categories'

const { t, tp, isRtl, locale, categoryLabel, categoryIcon } = useI18n()

// "1 منتجات" reads wrong in Arabic: use the singular, the dual and the plural forms.
function countLabel(n) {
  const c = Number(n) || 0
  if (locale.value !== 'ar') return c === 1 ? '1 product' : `${c} products`
  if (c === 1) return 'منتج واحد'
  if (c === 2) return 'منتجان'
  if (c >= 3 && c <= 10) return `${c} منتجات`
  return `${c} منتجًا`
}
const router = useRouter()
const auth = useAuthStore()
auth.hydrate()

const products = ref([])

const why = [
  { icon: 'cash', title: 'home.whyCod', body: 'home.whyCodText' },
  { icon: 'shield', title: 'home.whyCard', body: 'home.whyCardText' },
  { icon: 'truck', title: 'home.whyTrack', body: 'home.whyTrackText' },
  { icon: 'chat', title: 'home.whyHelp', body: 'home.whyHelpText' },
]

const isStaff = computed(() => !!auth.token && auth.role !== 'Customer')

// One in-stock product from each category first, then fill up to 8.
const featured = computed(() => {
  const inStock = products.value.filter((p) => Number(p.stockLevel) > 0)
  const picked = []
  for (const c of shopCategories.value) {
    const p = inStock.find((x) => x.category === c.name && !picked.includes(x))
    if (p && picked.length < 8) picked.push(p)
  }
  for (const p of inStock) {
    if (picked.length >= 8) break
    if (!picked.includes(p)) picked.push(p)
  }
  return picked
})

// ----- Offers and category rows -----
// Products this visitor opened lately (stored in the browser).
const recentlyViewed = computed(() => {
  const byId = new Map(products.value.map((p) => [p.productID, p]))
  return recentIds.value.map((id) => byId.get(id)).filter(Boolean).slice(0, 4)
})

const offers = computed(() =>
  products.value
    .filter((p) => isOnSale(p) && Number(p.stockLevel) > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a))
    .slice(0, 4),
)
const categoryRows = computed(() =>
  shopCategories.value
    .map((c) => ({ name: c.name, items: products.value.filter((p) => p.category === c.name && Number(p.stockLevel) > 0).slice(0, 4) }))
    .filter((row) => row.items.length >= 2),
)

// ----- Slider -----
const slide = ref(0)
const paused = ref(false)
const slides = computed(() => {
  const list = [
    { key: 'welcome', title1: t('home.title1'), title2: t('home.title2'), sub: t('home.sub'), image: siteHeroUrl },
  ]
  const best = offers.value[0]
  if (best) {
    list.push({
      key: 'offers',
      title1: tp('Deals up to'),
      title2: `${discountPercent(best)}% ${tp('off')}`,
      sub: tp('Limited-time prices on selected accessories'),
      cta: tp('Shop offers'),
      to: { name: 'products', query: { offers: '1' } },
      image: productImageUrl(best),
    })
  }
  const promo = localized('promo')
  if (promo) {
    list.push({
      key: 'promo',
      title1: promo,
      title2: '',
      sub: tp('Enter the code in your cart before you check out'),
      cta: t('home.shopNow'),
      to: { name: 'products' },
      image: productImageUrl(products.value.find((p) => Number(p.stockLevel) > 0) || {}),
    })
  }
  list.push({
    key: 'delivery',
    title1: tp('Pay on delivery,'),
    title2: tp('delivered to your door'),
    sub: tp('Order today and track every step from your account'),
    cta: t('home.shopNow'),
    to: { name: 'products' },
    image: productImageUrl(products.value.find((p) => p.category && /charg/i.test(p.category)) || products.value[0] || {}),
  })
  return list
})
const current = computed(() => slides.value[Math.min(slide.value, slides.value.length - 1)])
function go(i) {
  const n = slides.value.length
  slide.value = ((i % n) + n) % n
}
let timer = null
onMounted(() => {
  timer = setInterval(() => {
    // Respect people who prefer less motion, and stop while hovered or focused.
    if (!paused.value && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) go(slide.value + 1)
  }, 6000)
})
onUnmounted(() => clearInterval(timer))

async function loadProducts() {
  try {
    const res = await api.get('/api/products')
    if (Array.isArray(res.data)) products.value = groupVariants(res.data)
  } catch {
    // The home page still works without the product strip.
  }
}

function goPrimary() {
  if (!auth.token || auth.role === 'Customer') return router.push({ name: 'products' })
  if (auth.role === 'Warehouse Manager') return router.push({ name: 'warehouseDashboard' })
  if (auth.role === 'Retail Salesperson') return router.push({ name: 'salesDashboard' })
  if (auth.role === 'Admin') return router.push({ name: 'adminDashboard' })
  return router.push({ name: 'home' })
}

onMounted(() => {
  loadProducts()
  loadCategories()
  loadSettings()
})
</script>

<style scoped>
/*
 * Home page, polished with unslop by Damir Sokolovsky (@heydamir, CC BY 4.0).
 * Direction: a well-kept shop counter. Black shelves and brass for the hero and the closing band,
 * quiet light surfaces everywhere else, gold only on the main action and the headline.
 * Spacing on a 4px grid; radii: controls 10, cards 16, large panels 20.
 */
.home {
  display: flex;
  flex-direction: column;
  gap: 48px;
}

/* ----- Hero slider ----- */
.slider {
  position: relative;
}
.hero {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.slider .hero {
  min-height: 420px;
}
.heroText {
  flex: 1 1 460px;
  min-width: 0;
  min-height: 380px;
  padding: 48px;
  border-radius: 20px;
  background: #0f0e0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 16px;
}
.h1 {
  margin: 0;
  color: #f3eee4;
  font-weight: 600;
  font-size: clamp(30px, 3.6vw, 44px);
  line-height: 1.35;
}
.gold {
  color: var(--gold-light);
}
.sub {
  margin: 0;
  color: #b9ad94;
  font-size: 18px;
  line-height: 1.7;
  max-width: 34rem;
}
.cta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 8px;
}
.goldBtn {
  height: 48px;
  padding: 0 24px;
  border: 0;
  border-radius: 10px;
  background: var(--gold);
  color: var(--ink);
  font-size: 16px;
  font-weight: 600;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), transform 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.goldBtn:hover {
  background: var(--gold-light);
}
.goldBtn:active {
  transform: scale(0.98);
}
.outlineBtn {
  height: 48px;
  padding: 0 20px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #f3eee4;
  font-size: 16px;
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  transition: border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.outlineBtn:hover {
  border-color: rgba(255, 255, 255, 0.32);
  background: rgba(255, 255, 255, 0.04);
}
.heroMedia {
  flex: 1 1 460px;
  min-width: 0;
  min-height: 380px;
  border-radius: 20px;
  overflow: hidden;
  background: #dce9ec;
}
.heroMedia img {
  width: 100%;
  height: 100%;
  min-height: 380px;
  object-fit: cover;
  display: block;
}
.arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 14, 12, 0.6);
  color: #fff;
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 2;
  transition: background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.arrow:hover {
  background: rgba(15, 14, 12, 0.8);
}
.arrow.prev {
  inset-inline-start: 12px;
}
.arrow.next {
  inset-inline-end: 12px;
}
.dots {
  position: absolute;
  bottom: 16px;
  inset-inline-start: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 2;
}
[dir='rtl'] .dots {
  transform: translateX(50%);
}
/* The current slide is a longer bar; it switches without animating its width. */
.dotBtn {
  width: 8px;
  height: 8px;
  border-radius: 4px;
  border: 0;
  padding: 0;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: background-color 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.dotBtn.on {
  width: 24px;
  background: var(--gold);
}
.slide-enter-active,
.slide-leave-active {
  transition: opacity 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.slide-enter-from,
.slide-leave-to {
  opacity: 0;
}

/* ----- Sections ----- */
.section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  scroll-margin-top: 150px; /* clear the sticky header when jumped to */
}
.sectionHead {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.sectionTitle {
  margin: 0;
  color: var(--ink);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.35;
}
.more {
  color: var(--text);
  font-size: 15px;
  font-weight: 500;
  text-decoration: none;
  transition: color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.more:hover {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}

/* Categories: quiet light cards, the icon in the text colour. */
.cats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 12px;
}
.cat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  text-decoration: none;
  color: var(--ink);
  transition: border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.cat:hover {
  border-color: var(--border-strong);
  background: #fdfbf7;
}
.catIcon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--ink);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.catText {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.catName {
  font-weight: 600;
  font-size: 16px;
  color: var(--ink);
}
.catCount {
  font-size: 13px;
  color: var(--muted);
}

/* No offers yet: a quiet note, not another black block. */
.noOffers {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 20px 24px;
  border-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
}
.noOffersIcon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--ink);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.noOffersText {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 200px;
}
.noOffersText strong {
  color: var(--ink);
  font-size: 16px;
  font-weight: 600;
}
.noOffersText span {
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
}
.noOffersBtn {
  height: 40px;
  padding: 0 16px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  background: var(--surface);
  color: var(--ink);
  font-weight: 500;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  transition: border-color 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.noOffersBtn:hover {
  border-color: var(--ink);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: 20px;
}

/* Why shop here: one quiet row, titles readable on the light cards. */
.why {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
}
.whyItem {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 20px;
  border-radius: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
}
.whyIcon {
  color: var(--ink);
  flex-shrink: 0;
  margin-top: 2px;
}
.whyText {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.whyTitle {
  color: var(--ink);
  font-weight: 600;
  font-size: 16px;
}
.whyBody {
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
}

/* Closing band: the second and last dark moment on the page. */
.ctaBand {
  background: #0f0e0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 20px;
  padding: 32px 40px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.ctaTitle {
  margin: 0;
  color: #f3eee4;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.35;
}
.ctaSub {
  margin: 8px 0 0;
  color: #b9ad94;
  font-size: 15px;
  line-height: 1.6;
}

@media (max-width: 700px) {
  .arrow {
    display: none;
  }
  .slider .hero {
    min-height: 0;
  }
}
@media (max-width: 560px) {
  .home {
    gap: 32px;
  }
  .heroText {
    min-height: 0;
    padding: 28px 20px 32px;
    gap: 12px;
  }
  .h1 {
    font-size: 28px;
  }
  .sub {
    font-size: 16px;
  }
  .heroMedia,
  .heroMedia img {
    min-height: 200px;
  }
  .sectionTitle {
    font-size: 20px;
  }
  .cats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cat {
    padding: 12px;
    gap: 8px;
  }
  .catIcon {
    width: 36px;
    height: 36px;
  }
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .ctaBand {
    padding: 24px 20px;
  }
}
</style>
