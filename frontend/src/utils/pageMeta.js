// The browser tab title and the meta description for every page, in the reader's language.
// App.vue applies them on every route and language change; a page that knows a better title
// (a product page: the product's name) sets `pageTitle`, which is cleared on the next route.
import { ref } from 'vue'
import { t, tp } from '../i18n'

export const pageTitle = ref('')

const SITE_DESCRIPTION =
  'Phone accessories in Saudi Arabia: chargers, earbuds, cases and power banks from Anker, Samsung and Belkin. Pay cash on delivery, and return within 7 days of delivery.'

// route name → [title, description]; a missing description falls back to the site's.
const PAGES = {
  home: ['Chargers, cases and earbuds for your phone', SITE_DESCRIPTION],
  products: ['All accessories', 'Every charger, earbud, case and power bank in the shop, with its price in riyals and whether it is in stock.'],
  contact: ['Contact us', 'Reach the shop by WhatsApp, phone or email about a product, an order or a return.'],
  vouchers: ['Vouchers', 'Discount codes you can use at checkout.'],
  privacy: ['Privacy policy'],
  favourites: ['My favourites'],
  notifications: ['Notifications'],
  login: ['Sign in'],
  register: ['Create account'],
  forgotPassword: ['Forgot your password?'],
  resetPassword: ['Choose a new password'],
  verifyEmail: ['Verify your email'],
  verifyEmailPending: ['Verify your email'],
  cart: ['Shopping Cart'],
  checkoutVerify: ['Payment'],
  checkoutConfirmation: ['Order placed successfully'],
  checkoutInvoice: ['Your invoice'],
  customerOrders: ['My orders'],
  profile: ['My Profile'],
  salesDashboard: ['Sales dashboard'],
  salesOrders: ['Order Management'],
  warehouseDashboard: ['Warehouse dashboard'],
  warehouseInventory: ['Inventory'],
  adminDashboard: ['Dashboard Overview'],
  adminProducts: ['Product Management'],
  adminCustomers: ['Customer Management'],
  adminOrders: ['Order Management'],
  adminReports: ['Sales Report'],
  adminCoupons: ['Discount codes'],
  adminSettings: ['Store settings'],
}

const POLICY_TITLES = {
  returns: 'Return and exchange policy',
  shipping: 'Shipping policy',
  terms: 'Terms and conditions',
}

function setDescription(text) {
  let tag = document.querySelector('meta[name="description"]')
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', 'description')
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', text)
}

export function applyPageMeta(route) {
  const name = String(route.name || '')
  const [title, description] =
    name === 'policy' ? [POLICY_TITLES[route.params.kind] || 'Terms and conditions'] : PAGES[name] || []
  const shop = t('shell.name')
  const own = pageTitle.value || (title ? tp(title) : '')
  document.title = own ? `${own} — ${shop}` : shop
  setDescription(tp(description || SITE_DESCRIPTION))
}
