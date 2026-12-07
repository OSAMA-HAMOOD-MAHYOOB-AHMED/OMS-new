const PENDING_KEY = 'oms_checkout_pending'
const COMPLETED_KEY = 'oms_checkout_completed'

function readJson(key) {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    sessionStorage.removeItem(key)
    return null
  }
}

function writeJson(key, value) {
  sessionStorage.setItem(key, JSON.stringify(value))
}

// Card number, expiry, CVV and name are never written to storage: they stay in memory only, are handed
// to the payment step once, and are gone after a reload or sign-out.
let pendingPaymentDetails = null

export function savePendingCheckout(payload) {
  const { paymentDetails, ...rest } = payload
  pendingPaymentDetails = paymentDetails ?? null
  writeJson(PENDING_KEY, {
    ...rest,
    createdAt: Date.now(),
  })
}

/** The pending checkout, with its card details if they are still in memory (they are handed out once). */
export function loadPendingCheckout() {
  const data = readJson(PENDING_KEY)
  if (!data) return null
  // An older version of the site stored the card here: drop it from storage.
  if ('paymentDetails' in data) {
    delete data.paymentDetails
    writeJson(PENDING_KEY, data)
  }
  const paymentDetails = pendingPaymentDetails
  pendingPaymentDetails = null
  return { ...data, paymentDetails }
}

export function clearPendingCheckout() {
  pendingPaymentDetails = null
  sessionStorage.removeItem(PENDING_KEY)
}

export function saveCompletedOrder(order) {
  writeJson(COMPLETED_KEY, {
    ...order,
    completedAt: Date.now(),
  })
}

export function loadCompletedOrder(orderID) {
  const data = readJson(COMPLETED_KEY)
  if (!data || data.orderID !== orderID) return null
  return data
}

export function clearCompletedOrder() {
  sessionStorage.removeItem(COMPLETED_KEY)
}

/** Sign-out: nothing of this checkout (card, address, coupon) is left for the next person on this tab. */
export function clearCheckoutState() {
  clearPendingCheckout()
  clearCompletedOrder()
  sessionStorage.removeItem('oms_coupon')
}

export function paymentMethodLabel(method) {
  if (method === 'CreditCard') return 'Credit Card'
  if (method === 'Cash') return 'Cash on Delivery'
  return method || '—'
}
