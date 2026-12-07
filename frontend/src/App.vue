<template>
  <div class="layout" :class="{ admin: isAdminShell }">
    <header v-if="isAdminShell" class="adminTopbar">
      <div class="adminBrand" @click="$router.push({ name: 'adminDashboard' })">
        <img class="adminLogo" :src="siteLogoUrl" :alt="t('shell.name')" />
        <div class="adminBrandText">
          <div class="adminBrandTitle">{{ t('shell.adminPanel') }}</div>
          <div class="adminBrandSub">{{ t('shell.name') }}</div>
        </div>
      </div>


      <div v-if="adminNavOpen" class="drawerBackdrop" aria-hidden="true" @click="closeNav" />
      <nav id="adminDrawer" class="adminNav" :class="{ open: adminNavOpen }" :aria-label="t('shell.menu')">
        <div class="drawerHead dark">
          <span class="drawerTitle">{{ t('shell.adminPanel') }}</span>
          <button class="drawerClose" type="button" :aria-label="t('shell.closeMenu')" @click="closeNav">
            <AppIcon name="close" />
          </button>
        </div>
        <RouterLink class="adminLink" :class="{ active: isActive('adminDashboard') }" to="/admin/dashboard" @click="closeNav">
          {{ t('shell.adminDashboard') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminProducts') }" to="/admin/products" @click="closeNav">
          {{ t('shell.adminProducts') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminOrders') }" to="/admin/orders" @click="closeNav">
          {{ t('shell.adminOrders') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminCustomers') }" to="/admin/customers" @click="closeNav">
          {{ t('shell.adminCustomers') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminReports') }" to="/admin/reports" @click="closeNav">
          {{ t('shell.adminReports') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminCoupons') }" to="/admin/coupons" @click="closeNav">
          {{ tp('Discount codes') }}
        </RouterLink>
        <RouterLink class="adminLink" :class="{ active: isActive('adminSettings') }" to="/admin/settings" @click="closeNav">
          {{ tp('Store settings') }}
        </RouterLink>
      </nav>

      <div class="adminActions">
        <button class="adminLang" type="button" :aria-label="t('shell.switchLanguage')" @click="toggleLocale">
          <AppIcon name="globe" :size="18" />
          {{ t('shell.otherLanguage') }}
        </button>
        <div v-if="isAuthed" class="adminEmail">{{ auth.email }}</div>
        <button v-if="isAuthed" class="adminLogout" type="button" @click="logout">{{ t('shell.logout') }}</button>
        <RouterLink v-else class="adminLogout" to="/login">{{ t('shell.login') }}</RouterLink>
      </div>
      <!-- At the end of the first row (left in Arabic, right in English), like the shop's ☰. -->
      <button
        class="menuBtn adminMenuBtn"
        type="button"
        :aria-expanded="adminNavOpen ? 'true' : 'false'"
        aria-controls="adminDrawer"
        :aria-label="t('shell.menu')"
        @click="adminNavOpen = !adminNavOpen"
      >
        <AppIcon name="menu" />
      </button>
    </header>

    <template v-else>
      <!-- The promo strip and the header stay pinned together while the page scrolls.
           On a product page on phones the header is one slim row (logo, cart, menu) so the product has the screen. -->
      <div class="stickyTop nav" :class="{ productPage: route.name === 'productDetails' }">
      <div v-if="showShopChrome && !authPage" class="promo">{{ localized('promo') || t('shell.promo') }}</div>

      <header class="topbar">
        <div class="topRow" :class="{ signedIn: isAuthed && !authPage, searching: searchOpen }">
          <RouterLink class="brand" :to="{ name: 'home' }">
            <img class="logo" :src="siteLogoUrl" :alt="t('shell.name')" />
            <span class="title">{{ t('shell.name') }}</span>
          </RouterLink>

          <!-- On phones the box stays folded behind the search icon in the actions, and opens on a tap. -->
          <div v-if="showShopChrome && !authPage" id="siteSearchWrap" class="searchWrap" :class="{ open: searchOpen }">
            <form class="search" role="search" @submit.prevent="submitSearch">
              <input
                id="siteSearch"
                aria-labelledby="siteSearchBtn"
                ref="searchInput"
                v-model.trim="searchText"
                type="search"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-controls="searchSuggest"
                :aria-expanded="suggestOpen ? 'true' : 'false'"
                :aria-activedescendant="activeSuggest >= 0 ? `sugg-${activeSuggest}` : undefined"
                :placeholder="t('shell.searchPlaceholder')"
                @focus="openSuggest"
                @click="openSuggest"
                @blur="suggestOpen = false"
                @keydown="onSearchKey"
              />
              <button id="siteSearchBtn" type="submit" class="searchBtn">
                <AppIcon name="search" />
                <span class="searchBtnText">{{ t('shell.search') }}</span>
              </button>
            </form>

            <!-- Suggestions while typing; recent searches and categories before typing. -->
            <div v-if="suggestOpen" id="searchSuggest" class="suggest" role="listbox" :aria-label="tp('Search suggestions')">
              <template v-if="!searchText">
                <template v-if="recentSearches.length">
                  <div class="suggHead">
                    <span><AppIcon name="history" :size="16" />{{ tp('Recent searches') }}</span>
                    <button type="button" class="suggClear" @mousedown.prevent="clearSearches">{{ tp('Clear') }}</button>
                  </div>
                  <div class="suggChips">
                    <button v-for="s in recentSearches" :key="s" type="button" class="suggChip" dir="auto" @mousedown.prevent="pickText(s)">{{ s }}</button>
                  </div>
                </template>
                <div class="suggHead">
                  <span><AppIcon name="grid" :size="16" />{{ tp('Shop by category') }}</span>
                </div>
                <div class="suggChips">
                  <button v-for="c in shopCats" :key="c.name" type="button" class="suggChip" @mousedown.prevent="pickCategory(c.name)">
                    {{ categoryLabel(c.name) }}
                  </button>
                </div>
              </template>
              <template v-else>
                <button
                  v-for="(p, i) in suggestions"
                  :id="`sugg-${i}`"
                  :key="p.productID"
                  type="button"
                  role="option"
                  class="suggItem"
                  :class="{ on: i === activeSuggest }"
                  :aria-selected="i === activeSuggest ? 'true' : 'false'"
                  @mousedown.prevent="pickProduct(p)"
                >
                  <img :src="productImageUrl(p)" alt="" loading="lazy" />
                  <span class="suggText">
                    <span class="suggName" dir="auto">{{ productName(p) }}</span>
                    <span class="suggCat">{{ categoryLabel(p.category) }}</span>
                  </span>
                  <span class="suggPrice" dir="ltr">{{ formatSar(p.price) }}</span>
                </button>
                <p v-if="!suggestions.length" class="suggNone">{{ tp('No matching products') }}</p>
                <button type="button" class="suggAll" @mousedown.prevent="submitSearch">
                  <AppIcon name="search" :size="16" />
                  <span>{{ tp('See all results for') }} “<bdi>{{ searchText }}</bdi>”</span>
                </button>
              </template>
            </div>
          </div>

          <div class="actions">
            <button class="ghostLink" :class="{ hidePhone: !authPage }" type="button" :aria-label="t('shell.switchLanguage')" @click="toggleLocale">
              <AppIcon name="globe" />
              <span class="hideSm">{{ t('shell.otherLanguage') }}</span>
            </button>

            <button
              v-if="showShopChrome && !authPage"
              ref="searchToggle"
              class="iconLink searchToggle"
              type="button"
              aria-controls="siteSearchWrap"
              :aria-expanded="searchOpen ? 'true' : 'false'"
              :aria-label="searchOpen ? tp('Close search') : t('shell.search')"
              :title="searchOpen ? tp('Close search') : t('shell.search')"
              @click="toggleSearch"
            >
              <AppIcon :name="searchOpen ? 'close' : 'search'" />
            </button>

            <!-- Sign-in pages keep only the logo, the language switch and a way back to the store. -->
            <RouterLink v-if="authPage" class="ghostLink" to="/">
              <AppIcon name="home" />
              <span class="hideSm">{{ tp('Back to the store') }}</span>
            </RouterLink>

            <template v-if="!isAuthed && !authPage">
              <RouterLink class="ghostLink hideSm" to="/register">{{ t('shell.signup') }}</RouterLink>
              <RouterLink class="ghostLink" to="/login" :aria-label="t('shell.login')">
                <AppIcon name="user" />
                <span class="loginText">{{ t('shell.login') }}</span>
              </RouterLink>
            </template>

            <template v-else-if="isAuthed">
              <RouterLink v-if="role === 'Customer'" class="iconLink hidePhone" to="/favourites" :aria-label="tp('My favourites')" :title="tp('My favourites')">
                <AppIcon name="heart" />
                <span v-if="favouriteIds.length" class="countBadge">{{ favouriteIds.length }}</span>
              </RouterLink>
              <RouterLink v-if="role === 'Customer'" class="iconLink" to="/notifications" :aria-label="tp('Notifications')" :title="tp('Notifications')">
                <AppIcon name="bell" />
                <span v-if="unreadCount" class="countBadge alert">{{ unreadCount > 9 ? '9+' : unreadCount }}</span>
              </RouterLink>
              <RouterLink v-if="role === 'Customer'" class="ghostLink hidePhone" to="/profile" :aria-label="t('shell.account')">
                <AppIcon name="user" />
                <span class="hideSm">{{ t('shell.account') }}</span>
              </RouterLink>
              <RouterLink v-if="role === 'Customer'" class="darkBtn" to="/cart" :aria-label="t('shell.cartLabel', { n: cartCount })">
                <AppIcon name="cart" />
                <span class="hideSm">{{ t('shell.cart') }}</span>
                <span class="badge">{{ cartCount }}</span>
              </RouterLink>
              <button class="ghostLink hidePhone" type="button" :aria-label="t('shell.logout')" @click="logout">
                <AppIcon name="logout" />
                <span class="hideSm">{{ t('shell.logout') }}</span>
              </button>
            </template>

            <button
              v-if="!authPage"
              class="menuBtn"
              type="button"
              :aria-expanded="navOpen ? 'true' : 'false'"
              aria-controls="siteDrawer"
              :aria-label="t('shell.menu')"
              @click="navOpen = !navOpen"
            >
              <AppIcon name="menu" />
            </button>
          </div>
        </div>

        <div v-if="navOpen && !authPage" class="drawerBackdrop" aria-hidden="true" @click="closeNav" />
        <nav v-if="!authPage" id="siteDrawer" class="siteNav" :class="{ open: navOpen }" :aria-label="t('shell.menu')">
          <div class="drawerHead">
            <img class="drawerLogo" :src="siteLogoUrl" alt="" />
            <span class="drawerTitle">{{ t('shell.name') }}</span>
            <button class="drawerClose" type="button" :aria-label="t('shell.closeMenu')" @click="closeNav">
              <AppIcon name="close" />
            </button>
          </div>
          <RouterLink class="pill" :class="{ on: route.name === 'home' }" to="/" @click="closeNav">{{ t('shell.home') }}</RouterLink>

          <!-- Products and Offers both open /products (Offers adds ?offers=1), and the router ignores the
               query when it marks the active link, so it would light up both. `on` decides instead. -->
          <RouterLink
            v-if="showShopChrome"
            class="pill"
            :class="{ on: (route.name === 'products' && route.query.offers !== '1') || route.name === 'productDetails' }"
            to="/products"
            active-class=""
            exact-active-class=""
            @click="closeNav"
          >
            {{ t('shell.products') }}
          </RouterLink>

          <RouterLink
            v-if="showShopChrome"
            class="pill"
            :class="{ on: route.name === 'products' && route.query.offers === '1' }"
            :to="{ name: 'products', query: { offers: '1' } }"
            active-class=""
            exact-active-class=""
            @click="closeNav"
          >
            {{ tp('Offers') }}
          </RouterLink>

          <RouterLink v-if="showShopChrome" class="pill" :class="{ on: route.name === 'vouchers' }" to="/vouchers" @click="closeNav">
            {{ tp('Vouchers') }}
          </RouterLink>

          <template v-if="isAuthed && role === 'Customer'">
            <RouterLink class="pill" to="/customer/orders" @click="closeNav">{{ t('shell.orders') }}</RouterLink>
            <RouterLink class="pill" :class="{ on: route.name === 'favourites' }" to="/favourites" @click="closeNav">{{ tp('My favourites') }}</RouterLink>
          </template>

          <template v-else-if="isAuthed && role === 'Retail Salesperson'">
            <RouterLink class="pill" to="/dashboard/sales" @click="closeNav">{{ t('shell.sales') }}</RouterLink>
            <RouterLink class="pill" to="/sales/orders" @click="closeNav">{{ t('shell.salesOrders') }}</RouterLink>
            <RouterLink class="pill" to="/profile" @click="closeNav">{{ t('shell.profile') }}</RouterLink>
          </template>

          <template v-else-if="isAuthed && role === 'Warehouse Manager'">
            <RouterLink class="pill" to="/dashboard/warehouse" @click="closeNav">{{ t('shell.dashboard') }}</RouterLink>
            <RouterLink class="pill" to="/warehouse/inventory" @click="closeNav">{{ t('shell.inventory') }}</RouterLink>
            <RouterLink class="pill" to="/products" @click="closeNav">{{ t('shell.products') }}</RouterLink>
            <RouterLink class="pill" to="/profile" @click="closeNav">{{ t('shell.profile') }}</RouterLink>
          </template>

          <div class="drawerFoot">
            <RouterLink v-if="isAuthed && role === 'Customer'" class="pill drawerOnly" to="/profile" @click="closeNav">
              <AppIcon name="user" :size="18" />{{ t('shell.account') }}
            </RouterLink>
            <RouterLink v-if="!isAuthed" class="pill drawerOnly" to="/register" @click="closeNav">
              <AppIcon name="user" :size="18" />{{ t('shell.signup') }}
            </RouterLink>
            <button class="pill drawerOnly" type="button" @click="toggleLocale">
              <AppIcon name="globe" :size="18" />{{ t('shell.otherLanguage') }}
            </button>
            <button v-if="isAuthed" class="pill drawerOnly" type="button" @click="logout">
              <AppIcon name="logout" :size="18" />{{ t('shell.logout') }}
            </button>
            <div v-if="socialLinks.length" class="drawerSocials drawerOnly">
              <a
                v-for="s in socialLinks"
                :key="s.name"
                :href="s.url"
                target="_blank"
                rel="noopener"
                :aria-label="s.name"
                :title="s.name"
              >
                <AppIcon :name="s.icon" :size="19" />
              </a>
            </div>
          </div>
        </nav>
      </header>
      </div>
    </template>

    <main class="content" :class="{ wide: isAdminShell }">
      <RouterView />
    </main>

    <footer v-if="!isAdminShell" class="footer">
      <div class="wrap">
        <div class="footerInner">
          <div class="footerCol">
            <img class="footerLogo" :src="siteLogoUrl" :alt="t('shell.name')" />
            <p class="footerAbout">{{ t('shell.footerAbout') }}</p>
          </div>
          <nav class="footerCol" :aria-label="t('shell.footerShop')">
            <span class="footerHead">{{ t('shell.footerShop') }}</span>
            <RouterLink :to="{ name: 'products' }">{{ tp('See all products') }}</RouterLink>
            <RouterLink v-for="c in shopCats" :key="c.name" :to="{ name: 'products', query: { cat: c.name } }">{{ categoryLabel(c.name) }}</RouterLink>
          </nav>
          <nav class="footerCol" :aria-label="t('shell.footerAccount')">
            <span class="footerHead">{{ t('shell.footerAccount') }}</span>
            <template v-if="isAuthed && role === 'Customer'">
              <RouterLink to="/customer/orders">{{ t('shell.orders') }}</RouterLink>
              <RouterLink to="/favourites">{{ tp('My favourites') }}</RouterLink>
              <RouterLink to="/notifications">{{ tp('Notifications') }}</RouterLink>
              <RouterLink to="/cart">{{ t('shell.cart') }}</RouterLink>
              <RouterLink to="/profile">{{ t('shell.profile') }}</RouterLink>
            </template>
            <template v-else-if="!isAuthed">
              <RouterLink to="/login">{{ t('shell.login') }}</RouterLink>
              <RouterLink to="/register">{{ t('shell.signup') }}</RouterLink>
            </template>
            <RouterLink v-else to="/profile">{{ t('shell.profile') }}</RouterLink>
          </nav>
          <nav class="footerCol" :aria-label="tp('Help')">
            <span class="footerHead">{{ tp('Help') }}</span>
            <RouterLink :to="{ name: 'products', query: { offers: '1' } }">{{ tp('Offers') }}</RouterLink>
            <RouterLink :to="{ name: 'vouchers' }">{{ tp('Vouchers') }}</RouterLink>
            <RouterLink :to="{ name: 'contact' }">{{ tp('Contact us') }}</RouterLink>
            <RouterLink :to="{ name: 'policy', params: { kind: 'returns' } }">{{ tp('Return and exchange policy') }}</RouterLink>
            <RouterLink :to="{ name: 'policy', params: { kind: 'shipping' } }">{{ tp('Shipping policy') }}</RouterLink>
            <RouterLink :to="{ name: 'policy', params: { kind: 'terms' } }">{{ tp('Terms and conditions') }}</RouterLink>
            <RouterLink :to="{ name: 'privacy' }">{{ tp('Privacy policy') }}</RouterLink>
            <a v-if="whatsappLink" :href="whatsappLink" target="_blank" rel="noopener">WhatsApp</a>
          </nav>
        </div>
        <!-- Legal details and social accounts (Store settings). -->
        <div v-if="settings.crNumber || settings.businessCenterUrl || socialLinks.length" class="footerLegal">
          <span v-if="settings.crNumber">{{ tp('Commercial registration') }}: <bdi dir="ltr">{{ settings.crNumber }}</bdi></span>
          <a v-if="settings.businessCenterUrl" :href="settings.businessCenterUrl" target="_blank" rel="noopener" class="verified">
            <AppIcon name="shield" :size="16" />{{ tp('Authenticated by the Saudi Business Center') }}
          </a>
          <span v-if="socialLinks.length" class="socials">
            <a
              v-for="s in socialLinks"
              :key="s.name"
              class="social"
              :href="s.url"
              target="_blank"
              rel="noopener"
              :aria-label="s.name"
              :title="s.name"
            >
              <AppIcon :name="s.icon" :size="18" />
              <span class="socialName">{{ s.name }}</span>
            </a>
          </span>
        </div>
        <div class="footerBottom">
          <span>{{ t('shell.rights', { year: new Date().getFullYear() }) }}</span>
          <span>{{ t('shell.developedBy') }}</span>
        </div>
      </div>
    </footer>

    <ChatBot
      v-if="!isAdminShell && !navOpen && route.name !== 'login' && route.name !== 'register'"
      ref="chatBot"
      :raised="showBottomBar"
    />

    <!-- WhatsApp: shown once the admin adds the number in Store settings. -->
    <a
      v-if="whatsappLink && !isAdminShell && !navOpen"
      class="waFab"
      :class="{ raised: showBottomBar }"
      :href="whatsappLink"
      target="_blank"
      rel="noopener"
      :aria-label="tp('Chat on WhatsApp')"
    >
      <AppIcon name="whatsapp" :size="28" :stroke="1.7" />
    </a>

    <!-- Phone bottom bar for shoppers. -->
    <!-- Hidden while the menu is open so it never covers the menu's last items. -->
    <nav v-if="showBottomBar && !navOpen" class="bottomBar" :aria-label="tp('Quick links')">
      <RouterLink :to="{ name: 'home' }" :class="{ on: route.name === 'home' }">
        <AppIcon name="home" :size="22" /><span>{{ t('shell.home') }}</span>
      </RouterLink>
      <RouterLink :to="{ name: 'products', query: { offers: '1' } }" :class="{ on: route.name === 'products' && route.query.offers === '1' }">
        <AppIcon name="percent" :size="22" /><span>{{ tp('Offers') }}</span>
      </RouterLink>
      <RouterLink :to="{ name: 'products' }" :class="{ on: (route.name === 'products' && route.query.offers !== '1') || route.name === 'productDetails' }">
        <AppIcon name="grid" :size="22" /><span>{{ t('shell.products') }}</span>
      </RouterLink>
      <RouterLink :to="isAuthed ? '/cart' : '/login'" :class="{ on: route.name === 'cart' }">
        <span class="bbIcon"><AppIcon name="cart" :size="22" /><span v-if="cartCount" class="bbBadge">{{ cartCount }}</span></span>
        <span>{{ t('shell.cart') }}</span>
      </RouterLink>
      <RouterLink :to="isAuthed ? '/profile' : '/login'" :class="{ on: route.name === 'profile' || route.name === 'login' }">
        <AppIcon name="user" :size="22" /><span>{{ t('shell.account') }}</span>
      </RouterLink>
      <!-- On phones the chat opens from the bar, so no round button floats over the page's text. -->
      <button v-if="chatBot" type="button" :class="{ on: chatBot.isOpen }" :aria-expanded="chatBot.isOpen ? 'true' : 'false'" @click="chatBot.toggle()">
        <span class="bbIcon"><AppIcon name="chat" :size="22" /><span v-if="chatBot.unread" class="bbBadge">{{ chatBot.unread }}</span></span>
        <span>{{ tp('Assistant') }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useCartStore } from './stores/cart'
import { productImageUrl, siteLogoUrl } from './utils/images'
import { formatSar } from './composables/useCurrency'
import { catalog, loadCatalog } from './stores/catalog'
import { favouriteIds, startShopper, stopShopper, unreadCount } from './stores/shopper'
import { addSearch, clearSearches, recentSearches } from './utils/recent'
import { locale, useI18n } from './i18n'
import { applyPageMeta, pageTitle } from './utils/pageMeta'
import { loadCategories, shopCategories } from './stores/categories'
import { loadSettings, localized, settings, whatsappLink } from './stores/settings'
import ChatBot from './components/ChatBot.vue'
import AppIcon from './components/AppIcon.vue'

const { t, tp, toggleLocale, categoryLabel, productName } = useI18n()

const auth = useAuthStore()
auth.hydrate()

const cart = useCartStore()
cart.hydrate()

const route = useRoute()
const router = useRouter()

const isAuthed = computed(() => !!auth.token)
const role = computed(() => auth.role)

// Category menu comes from the admin-managed list (only categories that have products).
loadCategories()
loadSettings()
const shopCats = shopCategories

// Social links from Store settings: a handle or a full link both work.
const socialLinks = computed(() => {
  const s = settings.value
  const handle = (v) => String(v || '').trim().replace(/^@/, '')
  const link = (v, base) => (/^https?:\/\//.test(v) ? v : base + handle(v))
  return [
    ['Instagram', 'instagram', s.instagram, 'https://instagram.com/'],
    ['Snapchat', 'snapchat', s.snapchat, 'https://snapchat.com/add/'],
    ['TikTok', 'tiktok', s.tiktok, 'https://tiktok.com/@'],
    ['X', 'x', s.x, 'https://x.com/'],
  ]
    .filter(([, , v]) => handle(v))
    .map(([name, icon, v, base]) => ({ name, icon, url: link(String(v).trim(), base) }))
})

const isAdminShell = computed(() => {
  if (!isAuthed.value) return false
  return role.value === 'Admin'
})

// Search bar, category pills and the promo strip are for shoppers (guests and customers).
const showShopChrome = computed(() => !isAuthed.value || role.value === 'Customer')
// Sign-in, sign-up and password pages: a simple header so nothing distracts from the form.
const authPage = computed(() =>
  ['login', 'register', 'forgotPassword', 'resetPassword', 'verifyEmailPending'].includes(route.name),
)
const showBottomBar = computed(
  () => showShopChrome.value && !isAdminShell.value && !['login', 'register', 'checkoutVerify'].includes(route.name),
)

const chatBot = ref(null)

const cartCount = computed(() => cart.items.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0))

const navOpen = ref(false)
const adminNavOpen = ref(false)
const searchText = ref('')

function closeNav() {
  navOpen.value = false
  adminNavOpen.value = false
}

// While a drawer is open: stop the page behind it from scrolling, and let Escape close it.
watch([navOpen, adminNavOpen], ([a, b]) => {
  document.body.style.overflow = a || b ? 'hidden' : ''
})

function onKey(e) {
  if (e.key === 'Escape' && (navOpen.value || adminNavOpen.value)) closeNav()
}
// The pinned header's height as --hdr on <html>: the page keeps a focused link or a jumped-to heading
// clear of it (style.css: scroll-padding-top).
let hdrObserver = null
function measureHeader() {
  const top = document.querySelector('.stickyTop, .adminTopbar')
  document.documentElement.style.setProperty('--hdr', `${top ? Math.round(top.getBoundingClientRect().height) : 0}px`)
}
onMounted(() => {
  window.addEventListener('keydown', onKey)
  measureHeader()
  if ('ResizeObserver' in window) {
    hdrObserver = new ResizeObserver(measureHeader)
    hdrObserver.observe(document.querySelector('#app') || document.body)
  }
})
watch(() => route.name, () => nextTick(measureHeader))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
  hdrObserver?.disconnect()
})

function isActive(name) {
  return route.name === name
}

// Phones: the search box opens from the icon in the header and closes again after a search.
const searchOpen = ref(false)
const searchToggle = ref(null)
function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (searchOpen.value) nextTick(() => searchInput.value?.focus())
}

function submitSearch() {
  const q = searchText.value
  addSearch(q)
  searchOpen.value = false
  suggestOpen.value = false
  searchInput.value?.blur()
  router.push({ name: 'products', query: q ? { q } : {} }).catch(() => {})
}

// ----- Search suggestions -----
const searchInput = ref(null)
const suggestOpen = ref(false)
const activeSuggest = ref(-1)

function openSuggest() {
  suggestOpen.value = true
  loadCatalog()
}

const suggestions = computed(() => {
  const words = searchText.value.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return catalog.value
    .filter((p) => {
      const hay = `${p.name} ${p.nameAr || ''} ${p.category} ${categoryLabel(p.category)} ${p.productID}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => Number(b.stockLevel > 0) - Number(a.stockLevel > 0) || (b.soldCount || 0) - (a.soldCount || 0))
    .slice(0, 6)
})
watch(searchText, () => {
  activeSuggest.value = -1
  if (document.activeElement === searchInput.value) suggestOpen.value = true
})

function onSearchKey(e) {
  if (e.key === 'Escape') {
    suggestOpen.value = false
    if (searchOpen.value) {
      searchOpen.value = false
      searchToggle.value?.focus()
    }
    return
  }
  const n = suggestions.value.length
  if (!n || !suggestOpen.value) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    activeSuggest.value = (activeSuggest.value + 1) % n
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    activeSuggest.value = activeSuggest.value <= 0 ? n - 1 : activeSuggest.value - 1
  } else if (e.key === 'Enter' && activeSuggest.value >= 0) {
    e.preventDefault()
    pickProduct(suggestions.value[activeSuggest.value])
  }
}

function pickProduct(p) {
  addSearch(searchText.value)
  suggestOpen.value = false
  searchInput.value?.blur()
  router.push({ name: 'productDetails', params: { id: p.productID } }).catch(() => {})
}
function pickText(s) {
  searchText.value = s
  submitSearch()
}
function pickCategory(name) {
  suggestOpen.value = false
  searchInput.value?.blur()
  router.push({ name: 'products', query: { cat: name } }).catch(() => {})
}

// Favourites and notifications belong to the signed-in customer.
watch(
  () => [auth.token, auth.role],
  ([token, r]) => (token && r === 'Customer' ? startShopper() : stopShopper()),
  { immediate: true },
)

watch(
  () => route.fullPath,
  (now, before) => {
    closeNav()
    searchOpen.value = false
    if (route.path !== String(before || '').split(/[?#]/)[0]) pageTitle.value = ''
    if (route.name === 'products') searchText.value = String(route.query.q || '')
  },
)

// The tab title and meta description follow the page and the language (utils/pageMeta.js).
watch([() => route.name, () => route.params.kind, locale, pageTitle], () => applyPageMeta(route), { immediate: true })

watch(
  () => auth.token,
  (token, prevToken) => {
    if (!prevToken || token) return

    if (route.name === 'login' || route.name === 'register') return
    router.replace({ name: 'login', query: { next: route.fullPath } }).catch(() => {})
  },
  { flush: 'post' },
)

async function logout() {
  const wasAdmin = role.value === 'Admin'
  const current = route.fullPath

  auth.logout()

  // After logout, don't leave the user on an authenticated-only screen.
  if (wasAdmin) {
    await router.replace({ name: 'login' }).catch(() => {})
    return
  }

  if (route.name === 'login' || route.name === 'register') return

  await router.replace({ name: 'login', query: { next: current } }).catch(() => {})
}
</script>

<style scoped>
.layout {
  min-height: 100svh;
  display: flex;
  flex-direction: column;
}

.srOnly {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.promo {
  background: var(--ink);
  color: #e9d9b8;
  font-size: 13px;
  text-align: center;
  padding: 8px 16px;
}

.stickyTop {
  position: sticky;
  top: 0;
  z-index: 20;
}
.topbar {
  background: rgba(255, 255, 255, 0.96);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border);
}
.topRow {
  width: min(1240px, calc(100% - 32px));
  margin: 0 auto;
  padding: 14px 0 10px;
  display: flex;
  align-items: center;
  gap: 18px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
  color: var(--ink);
  flex-shrink: 0;
}
.logo {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  object-fit: contain;
  background: #fff;
  border: 1px solid var(--border);
}
.title {
  font-family: var(--font-head);
  font-weight: 600;
  font-size: 19px;
  color: var(--ink);
}

.search {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  background: var(--sand-2);
  border: 1px solid var(--border-strong);
  border-radius: 14px;
  overflow: hidden;
}
.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  height: 46px;
  padding: 0 16px;
  font-size: 15px;
  color: var(--ink);
  outline: none;
}
/* A clear ring the moment the field takes focus (inset, as the box clips its children). */
.search input:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: -2px;
}
.searchBtn {
  height: 46px;
  padding: 0 16px;
  border: 0;
  background: transparent;
  color: var(--gold-light);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.searchBtn:hover {
  background: #26221c;
}

.actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-inline-start: auto;
}
.ghostLink {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  border: 0;
  background: transparent;
  color: var(--ink);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.ghostLink:hover {
  background: var(--sand-2);
}
.darkBtn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 16px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.darkBtn:hover {
  background: #2a2620;
}
.badge {
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: var(--gold);
  color: var(--ink);
  font-size: 12px;
  font-weight: 700;
  display: grid;
  place-items: center;
}

.siteNav {
  width: min(1240px, calc(100% - 32px));
  margin: 0 auto;
  padding: 0 0 12px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.pill {
  padding: 7px 16px;
  border-radius: 999px;
  background: var(--sand-2);
  color: var(--ink);
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
}
.pill:hover {
  background: var(--sand);
}
.pill.on,
.pill.router-link-exact-active {
  background: var(--ink);
  color: #fff;
}

.content {
  width: min(1240px, calc(100% - 32px));
  margin: 0 auto;
  padding: 24px 0 48px;
  flex: 1;
}
.content.wide {
  width: min(1280px, calc(100% - 32px));
}

/* Drawer pieces only show on phones */
.drawerHead,
.drawerFoot,
.drawerBackdrop {
  display: none;
}

/* Footer */
.footer {
  background: var(--ink);
  color: #cfc7b8;
  margin-top: 24px;
}
/* One container for the footer, on the same margins as the header and the page. */
.footer .wrap {
  width: min(1240px, calc(100% - 32px));
  margin: 0 auto;
}
.footerInner {
  padding: 44px 0 28px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 28px;
}
.footerCol {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14px;
}
.footerCol a {
  color: #cfc7b8;
  text-decoration: none;
}
.footerCol a:hover {
  color: var(--gold-light);
}
.footerLogo {
  width: 68px;
  height: 68px;
  border-radius: 16px;
  object-fit: contain;
  background: #fff;
}
.footerAbout {
  margin: 0;
  line-height: 1.8;
  max-width: 320px;
}
.footerHead {
  color: #fff;
  font-weight: 600;
  font-size: 15px;
}
.footerLegal {
  padding: 8px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 22px;
  font-size: 13px;
  color: #cfc7b8;
}
.footerLegal a {
  color: #e9d9b8;
  text-decoration: none;
}
.verified {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
/* Social accounts: icon and name on wide screens, round icons only on phones. */
.drawerSocials {
  display: none;
}
@media (max-width: 768px) {
  .drawerSocials {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding-top: 6px;
  }
  .drawerSocials a {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    border: 1px solid var(--border);
    color: var(--ink);
  }
}
.socials {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px 20px;
}
/* Social accounts: plain links (icon and name), like the rest of the footer. */
.social {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}
.footerLegal a.social:hover {
  color: var(--gold-light);
}
.footerLegal .verified {
  min-height: 44px;
}
.footerBottom {
  padding: 16px 0 28px;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: #a39a8a;
}

/* Admin shell */
.layout.admin {
  background: var(--bg);
}
.adminTopbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  /* the bar's content on the same lines as the admin pages below it (1280px, centred) */
  padding: 12px max(16px, calc((100% - 1280px) / 2));
  background: var(--admin-bg);
  color: var(--admin-text);
  border-bottom: 1px solid #2e2a24;
}
/* Laptops and tablets: the seven admin links take a row of their own under the brand and actions,
   so they never break onto two lines (phones use the drawer). */
@media (min-width: 769px) and (max-width: 1360px) {
  .adminTopbar {
    flex-wrap: wrap;
    row-gap: 4px;
  }
  .adminNav {
    order: 3;
    flex-basis: 100%;
    justify-content: flex-start;
    flex-wrap: nowrap;
  }
}
.adminBrand {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
  min-width: 220px;
}
.adminLogo {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  object-fit: contain;
  background: #fff;
}
.adminBrandTitle {
  font-family: var(--font-head);
  font-weight: 600;
  color: #fff;
}
.adminBrandSub {
  font-size: 12px;
  color: var(--admin-muted);
}
.adminNav {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
}
.adminLink {
  text-decoration: none;
  color: var(--admin-muted);
  padding: 9px 14px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 14px;
}
.adminLink:hover {
  color: #fff;
}
/* The page you are on: gold words on a gold underline (no filled pill, so the panel keeps one button look). */
.adminLink.active {
  color: var(--gold-light);
  box-shadow: inset 0 -2px 0 var(--gold);
  border-radius: 0;
}
.adminActions {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: flex-end;
  min-width: 240px;
}
.adminEmail {
  font-size: 12px;
  color: var(--admin-muted);
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.adminLang,
.adminLogout {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  text-decoration: none;
  background: transparent;
  color: var(--admin-text);
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  font-weight: 600;
  font-size: 13px;
  border: 0;
}
.adminLang:hover,
.adminLogout:hover {
  background: #26221c;
}

.menuBtn {
  display: none;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--ink);
  cursor: pointer;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.adminMenuBtn {
  border-color: #3a342b;
  background: #26221c;
  color: #fff;
}

@media (max-width: 900px) {
  .topRow {
    flex-wrap: wrap;
  }
  .searchWrap {
    order: 3;
    flex-basis: 100%;
  }
}

@media (max-width: 768px) {
  .hidePhone {
    display: none;
  }
  /* the search box folds behind the search icon */
  .searchWrap {
    display: none;
  }
  .searchWrap.open {
    display: block;
  }
}
.searchToggle {
  border: 0;
  background: transparent;
  cursor: pointer;
}
@media (min-width: 769px) {
  .actions .searchToggle {
    display: none;
  }
}

/* Mid-size screens: header buttons show icons only so the search box keeps its room. */
@media (min-width: 769px) and (max-width: 1180px) {
  .actions .hideSm {
    display: none;
  }
  .actions .ghostLink,
  .actions .darkBtn {
    padding: 0 10px;
  }
}

/* Search suggestions */
.searchWrap {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
}
.searchWrap .search {
  width: 100%;
}
.suggest {
  position: absolute;
  top: calc(100% + 6px);
  inset-inline: 0;
  z-index: 30;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 16px;
  box-shadow: 0 18px 40px rgba(20, 20, 20, 0.16);
  padding: 8px;
  max-height: min(70vh, 520px);
  overflow: auto;
}
.suggHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 8px 6px;
  color: var(--muted);
  font-size: 13px;
  font-weight: 600;
}
.suggHead span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.suggClear {
  border: 0;
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  cursor: pointer;
}
.suggChips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 8px 8px;
}
.suggChip {
  border: 1px solid var(--border);
  background: var(--sand-2);
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 13px;
  color: var(--ink);
  cursor: pointer;
}
.suggChip:hover {
  border-color: var(--gold);
}
.suggItem {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px;
  border: 0;
  border-radius: 12px;
  background: none;
  text-align: start;
  cursor: pointer;
  color: var(--ink);
}
.suggItem:hover,
.suggItem.on {
  background: var(--sand-2);
}
.suggItem img {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  object-fit: cover;
  border: 1px solid var(--border);
  flex-shrink: 0;
}
.suggText {
  display: grid;
  flex: 1;
  min-width: 0;
}
.suggName {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.suggCat {
  font-size: 12px;
  color: var(--gold-text);
}
.suggPrice {
  font-weight: 700;
  font-size: 14px;
  white-space: nowrap;
}
.suggNone {
  margin: 0;
  padding: 10px 8px;
  color: var(--muted);
  font-size: 14px;
}
.suggAll {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  padding: 10px 8px;
  border: 0;
  border-top: 1px solid var(--border);
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  text-align: start;
}

/* Favourites and notifications in the header */
.iconLink {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: var(--ink);
  text-decoration: none;
}
.iconLink:hover {
  background: var(--sand-2);
}
.countBadge {
  position: absolute;
  top: 3px;
  inset-inline-end: 1px;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 10px;
  background: var(--gold);
  color: var(--ink);
  font-size: 11px;
  line-height: 1;
  font-weight: 700;
  display: grid;
  place-items: center;
  border: 2px solid #fff;
}
.countBadge.alert {
  background: var(--danger);
  color: #fff;
}

@media (max-width: 768px) {
  .hideSm {
    display: none;
  }
  /* backdrop-filter would trap the fixed sidebar inside the header, so drop the blur on phones. */
  .topbar {
    backdrop-filter: none;
    background: #fff;
  }
  .adminTopbar {
    flex-wrap: wrap;
    padding: 10px 12px;
    gap: 10px;
  }
  .adminBrand {
    min-width: 0;
    flex: 1 1 auto;
  }
  .adminBrandSub,
  .adminEmail {
    display: none;
  }
  .adminActions {
    min-width: 0;
    gap: 6px;
    /* Second row on phones, so the ☰ stays on the first row next to the title. */
    order: 3;
    width: 100%;
  }
  .adminMenuBtn {
    order: 2;
  }
  .menuBtn {
    display: inline-flex;
  }
  /* The pinned strip stays slim on phones. */
  .promo {
    font-size: 12px;
    line-height: 1.5;
    padding: 6px 12px;
  }
  /* Phone menu: a narrow sidebar. The ☰ sits at the end of the header (left in Arabic, right in
     English), so the menu slides in from that same side. inset-inline-end follows the text direction. */
  .siteNav,
  .adminNav {
    position: fixed;
    top: 0;
    bottom: 0;
    z-index: 60;
    width: min(260px, 72vw);
    margin: 0;
    padding: 0 14px 24px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    gap: 6px;
    overflow-y: auto;
    background: #fff;
    box-shadow: 0 0 40px rgba(20, 20, 20, 0.25);
    /* Parked just off-screen on the end side. */
    inset-inline-start: auto;
    inset-inline-end: calc(-1 * min(260px, 72vw) - 48px);
    visibility: hidden;
    transition: inset-inline-end 0.25s ease, visibility 0.25s;
  }
  .adminNav {
    background: var(--admin-bg);
  }
  .siteNav.open,
  .adminNav.open {
    inset-inline-end: 0;
    visibility: visible;
  }
  .drawerHead {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 0 14px;
    margin-bottom: 6px;
    border-bottom: 1px solid var(--border);
    position: sticky;
    top: 0;
    background: inherit;
  }
  .drawerHead.dark {
    border-bottom-color: #2e2a24;
  }
  .drawerLogo {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    object-fit: contain;
    border: 1px solid var(--border);
    background: #fff;
  }
  .drawerTitle {
    flex: 1;
    font-family: var(--font-head);
    font-weight: 600;
    font-size: 17px;
    color: var(--ink);
  }
  .drawerHead.dark .drawerTitle {
    color: #fff;
  }
  .drawerClose {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: #fff;
    color: var(--ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .drawerHead.dark .drawerClose {
    background: #26221c;
    border-color: #3a342b;
    color: #fff;
  }
  .drawerFoot {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: auto;
    padding-top: 12px;
    border-top: 1px solid var(--border);
  }
  .drawerBackdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 55;
    background: rgba(20, 20, 20, 0.45);
  }
  .pill,
  .adminLink {
    display: flex;
    align-items: center;
    gap: 10px;
    text-align: start;
    border-radius: 12px;
    padding: 13px 14px;
    font-size: 15px;
    border: 0;
    cursor: pointer;
    font-family: inherit;
  }
  .logo {
    width: 44px;
    height: 44px;
  }
  .title {
    font-size: 16px;
  }
  .content,
  .content.wide {
    width: calc(100% - 24px);
    padding: 16px 0 32px;
  }
}
/* ----- WhatsApp button ----- */
.waFab {
  position: fixed;
  bottom: 24px;
  inset-inline-start: 24px;
  z-index: 999;
  width: 58px;
  height: 58px;
  border-radius: 999px;
  background: #1f9e55;
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 20px rgba(20, 20, 20, 0.3);
  transition: transform 0.2s;
}
.waFab:hover {
  transform: scale(1.06);
}

/* ----- Phone bottom bar ----- */
.bottomBar {
  display: none;
}
@media (max-width: 768px) {
  .bottomBar {
    position: fixed;
    inset-inline: 0;
    bottom: 0;
    z-index: 900;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    background: #fff;
    border-top: 1px solid var(--border);
    padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
    box-shadow: 0 -4px 18px rgba(20, 20, 20, 0.06);
  }
  .bottomBar a,
  .bottomBar button {
    border: 0;
    background: none;
    font-family: inherit;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 4px 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--muted);
    text-decoration: none;
  }
  .bottomBar a.on,
  .bottomBar button.on {
    color: var(--ink);
  }
  .bottomBar .on :deep(.appIcon) {
    color: var(--gold-text);
  }
  .bbIcon {
    position: relative;
    display: inline-flex;
  }
  .bbBadge {
    position: absolute;
    top: -6px;
    inset-inline-end: -10px;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--ink);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
  .footer {
    padding-bottom: 72px;
  }
  .footer .wrap {
    width: calc(100% - 24px);
  }
  /* Phones: the logo and about text on their own row, then Shop, My account and Help side by side. */
  .footerInner {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px 12px;
  }
  .footerInner > .footerCol:first-child {
    grid-column: 1 / -1;
  }
  .footerCol {
    gap: 0;
    font-size: 13px;
  }
  .footerHead {
    margin-bottom: 4px;
  }
  .footerCol a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .waFab {
    width: 50px;
    height: 50px;
    bottom: 14px;
    inset-inline-start: 12px;
  }
  .waFab.raised {
    bottom: 82px;
  }
}
/* ===== Luxury black & gold ===== */
.promo {
  background: var(--gold);
  color: var(--ink);
  font-weight: 600;
}
.topbar {
  background: #0f0e0c;
  backdrop-filter: none;
  border-bottom: 1px solid #262219;
}
.title {
  color: #fff;
}
.logo {
  border-color: #2b261e;
}
.search {
  background: #1b1915;
  border-color: #3a342b;
}
.search input {
  color: #fff;
}
.search input::placeholder {
  color: #8f8675;
}
.ghostLink,
.iconLink {
  color: #f1ead9;
}
.ghostLink:hover,
.iconLink:hover {
  background: #1f1c17;
}
/* The cart in the header reads like the other header links (icon, word, count), so the page's own buttons
   stay the site's one button pair. */
.darkBtn {
  background: transparent;
  color: #f1ead9;
}
.darkBtn:hover {
  background: #1f1c17;
}
.badge {
  background: var(--gold);
  color: var(--ink);
}
.countBadge {
  border-color: #0f0e0c;
}
.menuBtn {
  background: #1b1915;
  border-color: #3a342b;
  color: #fff;
}
@media (min-width: 769px) {
  .siteNav {
    padding: 0;
    gap: 2px;
  }
  .pill {
    background: transparent;
    color: #d8cdb6;
    border-radius: 0;
    padding: 11px 14px 12px;
    border-bottom: 2px solid transparent;
  }
  /* .siteNav raises these over the motion layer's light hover fill (motion.css, a.pill:hover),
     which made the light text unreadable on the dark bar. */
  .siteNav .pill:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: transparent;
    border-bottom-color: rgba(212, 178, 122, 0.5);
    color: #fff;
  }
  .siteNav .pill:active {
    background: rgba(255, 255, 255, 0.1);
    color: var(--gold-light);
  }
  .siteNav .pill:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }
  .siteNav .pill.on,
  .siteNav .pill.router-link-exact-active {
    background: transparent;
    color: var(--gold-light);
    border-bottom-color: var(--gold);
  }
  .siteNav .pill.on:hover,
  .siteNav .pill.router-link-exact-active:hover {
    background: rgba(255, 255, 255, 0.06);
  }
}
.footer {
  border-top: 3px solid var(--gold);
}
/* Phones: logo, notifications, cart and menu fit on one row (language, account and sign out are in the menu). */
@media (max-width: 768px) {
  .actions .hidePhone {
    display: none;
  }
  .topRow {
    gap: 10px;
  }
  .logo {
    width: 40px;
    height: 40px;
    border-radius: 10px;
  }
  .brand {
    gap: 8px;
  }
  .title {
    font-size: 16px;
  }
  .actions {
    gap: 4px;
  }
  .darkBtn {
    padding: 0 10px;
    gap: 6px;
  }
  /* the header sits on the same 12px margin as the page */
  .topRow {
    width: calc(100% - 24px);
  }
}
/* Phones: Sign in shows as its icon, and the store's name sets on two short lines beside the logo,
   so the logo, name, search, notifications, cart and menu stay on one row. */
@media (max-width: 480px) {
  .loginText {
    display: none;
  }
  .title {
    max-width: 4.6em;
    font-size: 15px;
    line-height: 1.15;
  }
}
@media (max-width: 768px) {
  .productPage .promo,
  .productPage .searchWrap {
    display: none;
  }
  .productPage .searchWrap.open {
    display: block;
  }
  .productPage .topRow {
    flex-wrap: nowrap;
    padding: 10px 0;
  }
  .productPage .topRow.searching {
    flex-wrap: wrap;
  }
}
@media (max-width: 768px) {
  .bottomBar {
    background: #0f0e0c;
    border-top-color: #262219;
  }
  .bottomBar a,
  .bottomBar button {
    color: #a89d87;
  }
  .bottomBar a.on,
  .bottomBar button.on {
    color: #fff;
  }
  .bottomBar .on :deep(.appIcon) {
    color: var(--gold-light);
  }
}
</style>
