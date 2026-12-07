import { currentLanguage } from '../i18n'

export function formatDate(iso, withTime = false) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '')
  const opts = { year: 'numeric', month: 'short', day: 'numeric' }
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' })
  // Arabic month names with the same Western digits used for prices.
  const locale = currentLanguage() === 'ar' ? 'ar-u-nu-latn' : 'en-GB'
  try {
    return d.toLocaleDateString(locale, opts)
  } catch {
    return d.toLocaleDateString('en-GB', opts)
  }
}

// A test-card order ("Test" payment status) took no money, so staff must not ship it as paid.
export function paymentMethodLabel(method, status) {
  if (method === 'CreditCard' && status === 'Test') return 'Card (test, unpaid)'
  if (method === 'CreditCard') return 'Credit Card'
  if (method === 'OnlineBanking') return 'Online Banking'
  if (method === 'Cash') return 'Cash on Delivery'
  if (method === 'Credit') return 'Credit'
  return method || '—'
}

export const ORDER_STATUSES = ['Placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Return requested', 'Returned']

/** Pick up from the shop (no delivery). Works for customer orders, invoices and staff order rows. */
export function isPickupOrder(o) {
  return o?.shippingMethod === 'pickup' || o?.shipMethod === 'pickup' || o?.shippingService === 'Pick up from the shop'
}

/** How a delivery method is named (the server sends English; the app translates with tp). */
export function shippingServiceName(method) {
  if (method === 'pickup') return 'Pick up from the shop'
  if (method === 'delivery') return 'Home delivery'
  return 'Standard delivery'
}
