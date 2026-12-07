<template>
  <section class="page">
    <CheckoutSteps current="details" />

    <div class="head">
      <h1 class="h1">{{ tp('Shopping Cart') }}</h1>
      <span v-if="itemCount" class="count">{{ itemCount }} {{ tp(itemCount === 1 ? 'item' : 'items') }}</span>
    </div>

    <div v-if="cart.items.length === 0" class="empty">
      <div class="emptyTitle">{{ tp('Your cart is empty') }}</div>
      <RouterLink class="btnGhost" :to="{ name: 'products' }">{{ tp('Browse products') }}</RouterLink>
    </div>

    <div v-else class="layout">
      <div class="items">
        <article v-for="it in cart.items" :key="it.productID" class="item">
          <RouterLink
            class="thumb"
            :to="{ name: 'productDetails', params: { id: it.productID } }"
            :aria-label="productName(it)"
            :style="{ backgroundImage: `url(${itemImage(it)})` }"
          />

          <div class="mid">
            <div class="top">
              <div class="name" dir="auto">{{ productName(it) }}</div>
              <div class="lineTotal">{{ format(it.price * it.quantity) }}</div>
            </div>
            <div class="unit">
              {{ format(it.price) }}<template v-if="it.quantity > 1"> × {{ it.quantity }}</template>
            </div>

            <div class="actions">
              <div class="stepper" role="group" :aria-label="tp('Quantity')">
                <button
                  class="step"
                  type="button"
                  :aria-label="tp('Decrease quantity')"
                  :disabled="it.quantity <= 1"
                  @click="bump(it.productID, -1)"
                >
                  <AppIcon name="minus" :size="16" />
                </button>
                <output class="qty" aria-live="polite">{{ it.quantity }}</output>
                <button class="step" type="button" :aria-label="tp('Increase quantity')" @click="bump(it.productID, 1)">
                  <AppIcon name="plus" :size="16" />
                </button>
              </div>

              <button class="remove" type="button" @click="cart.remove(it.productID)">
                <AppIcon name="trash" :size="16" />{{ tp('Remove') }}
              </button>
            </div>
          </div>
        </article>
      </div>

      <aside class="summary">
        <div class="sumTitle">{{ tp('Order Summary') }}</div>

        <div class="row">
          <div class="k">{{ tp('Subtotal') }}</div>
          <div class="v">{{ format(cart.total) }}</div>
        </div>
        <div class="row">
          <div class="k">{{ tp('Shipping') }}</div>
          <div class="v shipVal" :class="{ paid: shippingFee > 0 }">{{ shippingFee > 0 ? format(shippingFee) : tp('Free') }}</div>
        </div>

        <DeliveryChooser
          v-if="auth.token"
          v-model:method="shipMethod"
          v-model:address-id="addressId"
          :subtotal="cart.total - discount"
        />

        <!-- Discount code: checked with the server now and again when the order is placed. -->
        <form class="couponForm" novalidate @submit.prevent="applyCoupon">
          <label class="srOnly" for="couponCode">{{ tp('Discount code') }}</label>
          <div v-if="!coupon" class="couponRow">
            <AppIcon name="tag" :size="18" class="couponIcon" />
            <input
              id="couponCode"
              v-model.trim="couponInput"
              class="couponInput"
              type="text"
              dir="ltr"
              autocomplete="off"
              maxlength="40"
              :placeholder="tp('Discount code')"
            />
            <button class="couponBtn" type="submit" :disabled="checkingCoupon || !couponInput">
              {{ checkingCoupon ? tp('Checking…') : tp('Apply') }}
            </button>
          </div>
          <div v-else class="couponApplied">
            <AppIcon name="check" :size="18" />
            <span><strong dir="ltr">{{ coupon.code }}</strong> · {{ coupon.percent }}% {{ tp('off') }}</span>
            <button type="button" class="couponRemove" @click="removeCoupon">{{ tp('Remove') }}</button>
          </div>
          <p v-if="couponError" class="couponError" role="alert">{{ tp(couponError) }}</p>
        </form>

        <div v-if="coupon" class="row">
          <div class="k">{{ tp('Discount') }}</div>
          <div class="v discountVal" dir="ltr">-{{ format(discount) }}</div>
        </div>

        <div class="hr" />

        <div class="row total">
          <div class="k">{{ tp('Total') }}</div>
          <div class="v big">{{ format(grandTotal) }}</div>
        </div>

        <form class="checkoutForm" novalidate @submit.prevent="checkout">
          <label class="payLabel">
            <span>{{ tp('Payment Method') }}</span>
            <select
              v-model="paymentMethod"
              class="select"
              :disabled="submitting"
              @change="onPaymentMethodChange"
            >
              <option value="Cash">{{ tp('Cash on Delivery') }}</option>
              <option value="CreditCard">{{ tp('Credit Card (test mode)') }}</option>
            </select>
          </label>

          <div v-if="paymentMethod === 'CreditCard'" class="payForm">
            <!-- No payment gateway yet: the server only accepts published test cards. -->
            <p class="testNote" role="note">{{ tp('Test mode: no money is taken from your card. Use a test card such as 4242 4242 4242 4242, or pay cash.') }}</p>
            <label class="field" :class="{ invalid: showError('cardName') }">
              <span>{{ tp('Cardholder Name') }}</span>
              <input
                v-model.trim="cardName"
                :placeholder="tp('Ahmed Ali')"
                autocomplete="cc-name"
                :disabled="submitting"
                :aria-invalid="showError('cardName') ? 'true' : 'false'"
                @blur="touch('cardName')"
                @input="revalidate('cardName')"
              />
              <span v-if="showError('cardName')" class="fieldError" role="alert">{{ tp(errors.cardName) }}</span>
            </label>

            <label class="field" :class="{ invalid: showError('cardNumber') }">
              <span class="labelRow">
                <span>{{ tp('Card Number') }}</span>
                <span v-if="cardBrand" class="cardBrand">{{ cardBrand }}</span>
              </span>
              <input
                :value="cardNumber"
                placeholder="4111 1111 1111 1111"
                inputmode="numeric"
                autocomplete="cc-number"
                maxlength="23"
                :disabled="submitting"
                :aria-invalid="showError('cardNumber') ? 'true' : 'false'"
                @input="onCardNumberInput"
                @blur="touch('cardNumber')"
              />
              <span v-if="showError('cardNumber')" class="fieldError" role="alert">{{ tp(errors.cardNumber) }}</span>
            </label>

            <div class="row2">
              <label class="field" :class="{ invalid: showError('cardExpiry') }">
                <span>{{ tp('Expiry (MM/YY)') }}</span>
                <input
                  :value="cardExpiry"
                  placeholder="12/28"
                  maxlength="5"
                  inputmode="numeric"
                  autocomplete="cc-exp"
                  :disabled="submitting"
                  :aria-invalid="showError('cardExpiry') ? 'true' : 'false'"
                  @input="onExpiryInput"
                  @blur="touch('cardExpiry')"
                />
                <span v-if="showError('cardExpiry')" class="fieldError" role="alert">{{ tp(errors.cardExpiry) }}</span>
              </label>

              <label class="field" :class="{ invalid: showError('cardCvv') }">
                <span>{{ tp('CVV') }}</span>
                <input
                  v-model.trim="cardCvv"
                  placeholder="123"
                  type="password"
                  :maxlength="cardBrand === 'Amex' ? 4 : 3"
                  inputmode="numeric"
                  autocomplete="cc-csc"
                  :disabled="submitting"
                  :aria-invalid="showError('cardCvv') ? 'true' : 'false'"
                  @input="onCvvInput"
                  @blur="touch('cardCvv')"
                />
                <span v-if="showError('cardCvv')" class="fieldError" role="alert">{{ tp(errors.cardCvv) }}</span>
              </label>
            </div>

            <p class="hint secure">
              <span class="lock" aria-hidden="true"><AppIcon name="lock" :size="16" /></span>
              {{ tp('Card details are validated locally and never stored. Use test card') }} <code>4111 1111 1111 1111</code>.
            </p>
          </div>

          <div v-if="paymentMethod === 'Cash'" class="payForm">
            <div class="cashBox">
              <div class="cashTitle">{{ tp('Cash on delivery') }}</div>
              <p class="hint">
                {{ tp('Pay in cash when you receive your order. No card details are required.') }}
              </p>
            </div>
          </div>

          <p v-if="formError" class="error" role="alert">{{ tp(formError) }}</p>

          <button class="btnPrimary" type="submit" :disabled="submitting || !canSubmit">
            {{ tp(submitLabel) }}
          </button>
        </form>

        <RouterLink class="btnGhost full" :to="{ name: 'products' }">{{ tp('Continue Shopping') }}</RouterLink>
      </aside>
    </div>
  </section>
</template>

<script setup>
import { api } from '../api/client'
import AppIcon from '../components/AppIcon.vue'
import { useI18n } from '../i18n'
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import CheckoutSteps from '../components/CheckoutSteps.vue'
import { useCartStore } from '../stores/cart'
import { savePendingCheckout } from '../stores/checkout'
import { productImageUrl } from '../utils/images'
import {
  detectCardBrand,
  digitsOnly,
  formatCardNumber,
  formatExpiry,
  validatePaymentForm,
} from '../utils/payment'
import DeliveryChooser from '../components/DeliveryChooser.vue'
import { addresses, deliveryFee, loadDelivery } from '../stores/delivery'
import { useCurrency } from '../composables/useCurrency'

const { tp, productName } = useI18n()
const auth = useAuthStore()
const route = useRoute()

const cart = useCartStore()
const router = useRouter()
cart.hydrate()
const { format } = useCurrency()
const itemCount = computed(() => cart.items.reduce((n, i) => n + Number(i.quantity || 0), 0))

const submitting = ref(false)
const formError = ref(null)
const submitted = ref(false)

// Cash first: card payment is in test mode until a real gateway is connected.
const paymentMethod = ref('Cash')
const cardName = ref('')
const cardNumber = ref('')
const cardExpiry = ref('')
const cardCvv = ref('')

const touched = reactive({
  cardName: false,
  cardNumber: false,
  cardExpiry: false,
  cardCvv: false,
})

const errors = reactive({
  cardName: null,
  cardNumber: null,
  cardExpiry: null,
  cardCvv: null,
})

const cardBrand = computed(() => detectCardBrand(cardNumber.value))

const paymentFields = computed(() => ({
  cardName: cardName.value,
  cardNumber: cardNumber.value,
  cardExpiry: cardExpiry.value,
  cardCvv: cardCvv.value,
}))

const validation = computed(() => validatePaymentForm(paymentMethod.value, paymentFields.value))

const canSubmit = computed(() => validation.value.valid && !submitting.value)

const submitLabel = computed(() => {
  if (!validation.value.valid) return 'Complete payment details'
  return 'Place Order'
})

function itemImage(item) {
  return productImageUrl({ productID: item.productID, imageUrl: item.imageUrl })
}

function bump(productID, delta) {
  const it = cart.items.find((x) => x.productID === productID)
  if (!it) return
  const next = Math.max(1, Number(it.quantity) + delta)
  cart.setQuantity(productID, next)
}

function touch(field) {
  touched[field] = true
  applyValidation()
}

function showError(field) {
  return (touched[field] || submitted.value) && errors[field]
}

function applyValidation() {
  const { errors: next } = validatePaymentForm(paymentMethod.value, paymentFields.value)
  for (const key of Object.keys(errors)) {
    errors[key] = next[key] ?? null
  }
}

function revalidate(field) {
  if (touched[field] || submitted.value) applyValidation()
}

function resetTouched() {
  for (const key of Object.keys(touched)) touched[key] = false
}

function onPaymentMethodChange() {
  formError.value = null
  submitted.value = false
  resetTouched()
  applyValidation()
}

function onCardNumberInput(e) {
  cardNumber.value = formatCardNumber(e.target.value)
  revalidate('cardNumber')
  if (touched.cardCvv || submitted.value) revalidate('cardCvv')
}

function onExpiryInput(e) {
  cardExpiry.value = formatExpiry(e.target.value)
  revalidate('cardExpiry')
}

function onCvvInput(e) {
  cardCvv.value = digitsOnly(e.target.value).slice(0, cardBrand.value === 'Amex' ? 4 : 3)
  revalidate('cardCvv')
}

function buildPaymentDetails() {
  if (paymentMethod.value === 'CreditCard') {
    return {
      creditCard: {
        cardNumber: cardNumber.value,
        expiry: cardExpiry.value,
        cvv: cardCvv.value,
        cardholderName: cardName.value,
      },
      onlineBanking: null,
    }
  }
  return null
}

// ----- Discount code -----
const couponInput = ref('')
const coupon = ref(loadSavedCoupon())
const couponError = ref(null)
const checkingCoupon = ref(false)

function loadSavedCoupon() {
  try {
    return JSON.parse(sessionStorage.getItem('oms_coupon') || 'null')
  } catch {
    return null
  }
}

// The percentage is fixed; the amount follows the cart.
const discount = computed(() =>
  coupon.value ? Math.round(cart.total * coupon.value.percent) / 100 : 0,
)
// Delivery: home delivery to a saved address (fee by city) or pickup from the shop.
const shipMethod = ref('delivery')
const addressId = ref(null)
loadDelivery()
const shippingFee = computed(() => {
  const a = addresses.value.find((x) => x.addressId === addressId.value)
  if (shipMethod.value === 'delivery' && !a) return 0
  return deliveryFee(shipMethod.value, a?.city, cart.total - discount.value)
})
const grandTotal = computed(() => Math.max(0, cart.total - discount.value) + shippingFee.value)

async function applyCoupon() {
  couponError.value = null
  if (!couponInput.value) return
  if (!auth.token) {
    router.push({ name: 'login', query: { next: route.fullPath } })
    return
  }
  checkingCoupon.value = true
  try {
    const { data } = await api.post('/api/coupons/check', { code: couponInput.value, subtotal: cart.total })
    coupon.value = { code: data.code, percent: data.percent }
    sessionStorage.setItem('oms_coupon', JSON.stringify(coupon.value))
    couponInput.value = ''
  } catch (e) {
    couponError.value = (typeof e?.response?.data === 'string' && e.response.data) || 'Could not check the code. Please try again.'
  } finally {
    checkingCoupon.value = false
  }
}

function removeCoupon() {
  coupon.value = null
  sessionStorage.removeItem('oms_coupon')
}

// "Use now" on the vouchers page opens the cart with ?code=...
if (route.query.code) {
  couponInput.value = String(route.query.code).toUpperCase()
  router.replace({ name: 'cart' }).catch(() => {})
  if (cart.items.length && !coupon.value) applyCoupon()
}

async function checkout() {
  submitted.value = true
  applyValidation()

  if (!validation.value.valid) {
    formError.value = 'Please fix the highlighted payment fields before continuing.'
    return
  }
  if (shipMethod.value === 'delivery' && !addressId.value) {
    formError.value = 'Choose a delivery address.'
    return
  }

  submitting.value = true
  formError.value = null

  try {
    savePendingCheckout({
      paymentMethod: paymentMethod.value,
      items: cart.items.map((i) => ({ productID: i.productID, quantity: i.quantity })),
      paymentDetails: buildPaymentDetails(),
      couponCode: coupon.value?.code || null,
      discount: discount.value,
      total: grandTotal.value,
      shippingMethod: shipMethod.value,
      addressId: shipMethod.value === 'delivery' ? addressId.value : null,
      shippingFee: shippingFee.value,
    })

    await router.push({ name: 'checkoutVerify' })
  } catch {
    formError.value = 'Unable to start checkout. Please try again.'
  } finally {
    submitting.value = false
  }
}

watch(paymentMethod, () => {
  applyValidation()
})

applyValidation()
</script>

<style scoped>
.page {
  display: grid;
  /* minmax(0, 1fr) keeps every column within the screen width on phones. */
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 700;
  color: var(--text-h);
}
.count {
  color: var(--muted);
  font-weight: 600;
}

.empty {
  border: 1px dashed var(--border-strong);
  border-radius: 16px;
  padding: 24px;
  background: #fff;
  display: grid;
  gap: 12px;
  justify-items: start;
}
.emptyTitle {
  font-weight: 700;
  color: var(--text-h);
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
@media (min-width: 980px) {
  .layout {
    grid-template-columns: minmax(0, 1fr) minmax(340px, 380px);
    gap: 24px;
  }
  /* The total and the order button stay in view while the list scrolls. */
  .summary {
    position: sticky;
    top: 96px;
  }
}

/* ----- Items: one list, rows split by hairlines ----- */
.items {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
.item {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 16px;
  padding: 16px;
  align-items: start;
}
.item + .item {
  border-top: 1px solid var(--border);
}
.thumb {
  display: block;
  width: 96px;
  height: 96px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background-size: cover;
  background-position: center;
  background-color: #f4f0e8;
}
.thumb:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.mid {
  min-width: 0;
  display: grid;
  gap: 4px;
}
.top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.name {
  font-weight: 600;
  color: var(--text-h);
  line-height: 1.45;
  min-width: 0;
}
.lineTotal {
  font-weight: 700;
  color: var(--text-h);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.unit {
  font-size: 14px;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.actions {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.stepper {
  display: inline-grid;
  grid-template-columns: 44px 44px 44px;
  grid-template-rows: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}
.step {
  display: grid;
  place-items: center;
  border: 0;
  background: #fff;
  color: var(--text-h);
  cursor: pointer;
}
.step:hover:not(:disabled) {
  background: #faf8f4;
}
.step:disabled {
  color: var(--muted);
  opacity: 0.45;
  cursor: default;
}
.step:focus-visible,
.remove:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.qty {
  display: grid;
  place-items: center;
  font-weight: 700;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
  border-inline: 1px solid var(--border);
}
.remove {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: var(--muted);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.remove:hover {
  color: var(--danger);
  background: rgba(180, 35, 24, 0.06);
}

/* ----- Summary ----- */
.summary {
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 20px;
  background: #fff;
  box-shadow: var(--shadow-sm);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.sumTitle {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-h);
}
.row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.k {
  color: var(--text);
  font-weight: 600;
}
.v {
  font-weight: 700;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}
.shipVal {
  font-weight: 600;
  text-align: end;
}
.shipVal.paid {
  color: var(--ink);
}
.testNote {
  margin: 0;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #f6efe1;
  font-size: 13px;
  line-height: 1.6;
}
.cashBox {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  background: #faf8f4;
}
.cashTitle {
  font-weight: 700;
  color: var(--text-h);
  margin-bottom: 4px;
}
.hr {
  height: 1px;
  background: var(--border);
}
.total .k {
  color: var(--text-h);
  font-weight: 700;
}
.total .big {
  font-size: 24px;
}

.checkoutForm {
  display: grid;
  gap: 12px;
}
.payLabel {
  display: grid;
  gap: 8px;
}
.payLabel span {
  font-size: 13px;
  font-weight: 700;
  color: #3a352d;
}
.select {
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  font: inherit;
  font-weight: 600;
  color: var(--text-h);
}

.payForm {
  display: grid;
  gap: 12px;
}
.field {
  display: grid;
  gap: 6px;
}
.field span {
  font-size: 12px;
  font-weight: 700;
  color: #3a352d;
}
.labelRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cardBrand {
  font-size: 11px;
  font-weight: 700;
  color: var(--ink);
}
.field input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  font: inherit;
  font-weight: 600;
  color: var(--text-h);
  background: #fff;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.field input:focus {
  outline: none;
  border-color: var(--ink);
  box-shadow: 0 0 0 3px rgba(184, 145, 79, 0.18);
}
.field.invalid input {
  border-color: #f04438;
  background: #fffbfa;
}
.field.invalid input:focus {
  box-shadow: 0 0 0 3px rgba(240, 68, 56, 0.12);
}
.fieldError {
  font-size: 12px;
  font-weight: 600;
  color: #b42318;
  line-height: 1.4;
}
.row2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
.hint {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
  line-height: 1.5;
}
.hint.secure {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 12px;
  background: #faf8f4;
  border: 1px solid var(--border);
}
.hint code {
  font-size: 11px;
  font-weight: 600;
  color: #3a352d;
}
.lock {
  flex-shrink: 0;
}

/* Two button styles: primary (ink) and secondary (white with a border). */
.btnPrimary,
.btnGhost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 16px;
  border-radius: 12px;
  font: inherit;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}
.btnPrimary {
  border: 0;
  background: var(--ink);
  color: #fff;
}
.btnPrimary:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.btnGhost {
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--text-h);
}
.full {
  width: 100%;
  box-sizing: border-box;
}

.error {
  margin: 0;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 12px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
}

@media (max-width: 520px) {
  .h1 {
    font-size: 28px;
  }
  .item {
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 12px;
    padding: 12px;
  }
  .thumb {
    width: 72px;
    height: 72px;
  }
  .summary {
    padding: 16px;
  }
  .row2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 360px) {
  .top {
    flex-direction: column;
    gap: 2px;
  }
  /* The remove button keeps its 44px target but drops its word. */
  .remove {
    padding: 0;
    width: 44px;
    justify-content: center;
    font-size: 0;
  }
}

/* ----- Discount code ----- */
.srOnly {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
.couponForm {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.couponRow {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px dashed var(--gold);
  border-radius: 12px;
  padding-block: 3px;
  padding-inline: 12px 3px;
  background: var(--sand);
}
.couponIcon {
  color: var(--gold-text);
  flex-shrink: 0;
}
.couponInput {
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  border: 0;
  background: transparent;
  height: 44px;
  font: inherit;
  font-weight: 600;
  text-transform: uppercase;
  outline: none;
}
.couponBtn {
  height: 44px;
  padding: 0 16px;
  border: 0;
  border-radius: 10px;
  background: var(--ink);
  color: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.couponBtn:disabled {
  opacity: 0.5;
  cursor: default;
}
.couponApplied {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-inline: 12px 4px;
  min-height: 52px;
  border-radius: 12px;
  background: #e6f2ec;
  color: var(--success);
  font-size: 14px;
}
.couponRemove {
  margin-inline-start: auto;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--danger);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.couponError {
  margin: 0;
  color: var(--danger);
  font-size: 13px;
}
.discountVal {
  color: var(--success);
  font-weight: 600;
}
</style>
