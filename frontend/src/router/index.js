import { createRouter, createWebHistory, START_LOCATION } from 'vue-router'
import { useAuthStore } from '../stores/auth'

import HomePage from '../views/HomePage.vue'
import LoginPage from '../views/LoginPage.vue'
import RegisterPage from '../views/RegisterPage.vue'
import VerifyEmailPage from '../views/VerifyEmailPage.vue'
import VerifyEmailPendingPage from '../views/VerifyEmailPendingPage.vue'
import ProductsPage from '../views/ProductsPage.vue'
import CartPage from '../views/CartPage.vue'
import PaymentVerificationPage from '../views/checkout/PaymentVerificationPage.vue'
import OrderConfirmationPage from '../views/checkout/OrderConfirmationPage.vue'
import OrderInvoicePage from '../views/checkout/OrderInvoicePage.vue'
import CustomerOrdersPage from '../views/CustomerOrdersPage.vue'
import ProfilePage from '../views/ProfilePage.vue'
import ProductDetailsPage from '../views/ProductDetailsPage.vue'
import WarehouseInventoryPage from '../views/WarehouseInventoryPage.vue'
import SalesDashboardPage from '../views/SalesDashboardPage.vue'
import WarehouseDashboardPage from '../views/WarehouseDashboardPage.vue'
import SalesOrdersPage from '../views/SalesOrdersPage.vue'
import AdminDashboardPage from '../views/admin/AdminDashboardPage.vue'
import AdminProductsPage from '../views/admin/AdminProductsPage.vue'
import AdminCustomersPage from '../views/admin/AdminCustomersPage.vue'
import AdminOrdersPage from '../views/admin/AdminOrdersPage.vue'
import AdminReportsPage from '../views/admin/AdminReportsPage.vue'
import ContactPage from '../views/ContactPage.vue'
import PasswordResetPage from '../views/PasswordResetPage.vue'
import PrivacyPage from '../views/PrivacyPage.vue'
import AdminCouponsPage from '../views/admin/AdminCouponsPage.vue'
import AdminSettingsPage from '../views/admin/AdminSettingsPage.vue'
import FavouritesPage from '../views/FavouritesPage.vue'
import NotificationsPage from '../views/NotificationsPage.vue'
import VouchersPage from '../views/VouchersPage.vue'
import PoliciesPage from '../views/PoliciesPage.vue'

const AUTH_STORAGE_KEY = 'oms_auth'

function roleHome(role) {
  if (role === 'Customer') return { name: 'products' }
  if (role === 'Retail Salesperson') return { name: 'salesDashboard' }
  if (role === 'Warehouse Manager') return { name: 'warehouseDashboard' }
  if (role === 'Admin') return { name: 'adminDashboard' }
  return { name: 'home' }
}

function readPersistedToken() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.token || null
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    return null
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  // A different page (e.g. another product from "You may also like") opens at the top; Back returns
  // to where you were; filter or search changes on the same page keep the scroll position.
  // A reload starts at the top: the router saves the old position on reload, but the products aren't
  // loaded yet then, so the short page would land on the footer.
  scrollBehavior(to, from, savedPosition) {
    if (from === START_LOCATION) return to.hash ? { el: to.hash } : { top: 0 }
    if (savedPosition) return savedPosition
    if (to.hash) return { el: to.hash }
    if (to.path !== from.path) return { top: 0 }
    return false
  },
  routes: [
    { path: '/', name: 'home', component: HomePage },
    { path: '/contact', name: 'contact', component: ContactPage },
    { path: '/forgot-password', name: 'forgotPassword', component: PasswordResetPage },
    { path: '/reset-password', name: 'resetPassword', component: PasswordResetPage },
    { path: '/privacy', name: 'privacy', component: PrivacyPage },
    { path: '/vouchers', name: 'vouchers', component: VouchersPage },
    { path: '/policies/:kind', name: 'policy', component: PoliciesPage },
    { path: '/favourites', name: 'favourites', component: FavouritesPage, meta: { auth: true, roles: ['Customer'] } },
    { path: '/notifications', name: 'notifications', component: NotificationsPage, meta: { auth: true, roles: ['Customer'] } },
    { path: '/login', name: 'login', component: LoginPage, meta: { guestOnly: true } },
    // Admins use the normal sign-in page; the old address still works.
    { path: '/admin/login', redirect: { name: 'login' } },
    { path: '/register', name: 'register', component: RegisterPage, meta: { guestOnly: true } },
    { path: '/verify-email', name: 'verifyEmail', component: VerifyEmailPage },
    { path: '/verify-email/pending', name: 'verifyEmailPending', component: VerifyEmailPendingPage },
    { path: '/products', name: 'products', component: ProductsPage, meta: { roles: ['Customer', 'Warehouse Manager'] } },
    { path: '/products/:id', name: 'productDetails', component: ProductDetailsPage, meta: { roles: ['Customer', 'Warehouse Manager'] } },
    { path: '/cart', name: 'cart', component: CartPage, meta: { auth: true, roles: ['Customer'], requiresEmailVerified: true } },
    {
      path: '/checkout/verify',
      name: 'checkoutVerify',
      component: PaymentVerificationPage,
      meta: { auth: true, roles: ['Customer'], requiresEmailVerified: true },
    },
    {
      path: '/checkout/confirmation/:orderId',
      name: 'checkoutConfirmation',
      component: OrderConfirmationPage,
      meta: { auth: true, roles: ['Customer'], requiresEmailVerified: true },
    },
    {
      path: '/checkout/invoice/:orderId',
      name: 'checkoutInvoice',
      component: OrderInvoicePage,
      meta: { auth: true, roles: ['Customer'], requiresEmailVerified: true },
    },
    { path: '/customer/orders', name: 'customerOrders', component: CustomerOrdersPage, meta: { auth: true, roles: ['Customer'], requiresEmailVerified: true } },
    { path: '/profile', name: 'profile', component: ProfilePage, meta: { auth: true } },
    { path: '/warehouse/inventory', name: 'warehouseInventory', component: WarehouseInventoryPage, meta: { auth: true, roles: ['Warehouse Manager'] } },
    { path: '/dashboard/sales', name: 'salesDashboard', component: SalesDashboardPage, meta: { auth: true, roles: ['Retail Salesperson'] } },
    { path: '/sales/orders', name: 'salesOrders', component: SalesOrdersPage, meta: { auth: true, roles: ['Retail Salesperson'] } },
    { path: '/dashboard/warehouse', name: 'warehouseDashboard', component: WarehouseDashboardPage, meta: { auth: true, roles: ['Warehouse Manager'] } },

    { path: '/admin/dashboard', name: 'adminDashboard', component: AdminDashboardPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/products', name: 'adminProducts', component: AdminProductsPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/customers', name: 'adminCustomers', component: AdminCustomersPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/orders', name: 'adminOrders', component: AdminOrdersPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/reports', name: 'adminReports', component: AdminReportsPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/coupons', name: 'adminCoupons', component: AdminCouponsPage, meta: { auth: true, roles: ['Admin'] } },
    { path: '/admin/settings', name: 'adminSettings', component: AdminSettingsPage, meta: { auth: true, roles: ['Admin'] } },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (!auth.token && localStorage.getItem(AUTH_STORAGE_KEY)) auth.hydrate()

  // If persistence was cleared but in-memory auth state is stale, reset so guest routes
  // (like /login) don't incorrectly bounce authenticated users away during logout.
  const persistedToken = readPersistedToken()
  if (auth.token && !persistedToken) auth.clear()

  if (to.meta.guestOnly && auth.token) return roleHome(auth.role)

  if (to.meta.auth) {
    if (!auth.token) return { name: 'login', query: { next: to.fullPath } }
    if (to.meta.roles && !to.meta.roles.includes(auth.role)) return roleHome(auth.role)

    if (to.meta.requiresEmailVerified && auth.role === 'Customer' && !auth.emailVerified) {
      return {
        name: 'verifyEmailPending',
        query: { email: auth.email || undefined },
      }
    }
  }

  // Public routes with role restrictions: allow guests, but redirect wrong-role logged-in users
  if (!to.meta.auth && to.meta.roles && auth.token && !to.meta.roles.includes(auth.role)) {
    return roleHome(auth.role)
  }
})


export default router

