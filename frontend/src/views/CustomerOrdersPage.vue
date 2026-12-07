<template>
  <section class="page">
    <div class="head">
      <h1 class="h1">{{ t('orders.title') }}</h1>
      <div class="filters">
        <button class="btnGhost" type="button" :disabled="loading" @click="load">
          <AppIcon name="refresh" :size="18" />
          {{ t('orders.refresh') }}
        </button>
      </div>
    </div>

    <!-- Order tabs: like the big marketplaces (to ship, to receive, completed…). -->
    <div class="tabs" role="tablist" :aria-label="t('orders.title')">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="tab"
        :class="{ on: activeTab === tab.key }"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.key ? 'true' : 'false'"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
        <span v-if="tab.count" class="tabCount">{{ tab.count }}</span>
      </button>
    </div>

    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <div v-if="loading" class="muted">{{ t('common.loading') }}</div>
    <div v-else-if="error" class="error">{{ error }}</div>

    <div v-else-if="!orders.length" class="emptyBox">
      <AppIcon name="receipt" :size="40" />
      <p>{{ allOrders.length ? tp('No orders here.') : t('orders.empty') }}</p>
      <RouterLink class="btnPrimary" :to="{ name: 'products' }">{{ t('orders.startShopping') }}</RouterLink>
    </div>

    <div v-else class="list">
      <article v-for="o in orders" :key="o.orderID" class="order">
        <div class="top">
          <div class="topLeft">
            <div class="id" dir="ltr">{{ t('orders.order', { id: shortId(o.orderID) }) }}</div>
            <div class="when">{{ t('orders.placedOn', { date: formatDate(o.orderDate) }) }}</div>
          </div>

          <div class="rightTop">
            <span class="badge" :class="badgeClass(o.orderStatus)">{{ statusLabel(o.orderStatus, isPickupOrder(o)) }}</span>
            <div class="total" dir="ltr">{{ format(o.totalPrice) }}</div>
          </div>
        </div>

        <ol v-if="!isCancelled(o)" class="tracker" :aria-label="statusLabel(o.orderStatus, isPickupOrder(o))">
          <li v-for="(step, i) in trackSteps" :key="step" :class="stepClass(o, i)">
            <span class="stepDot"><AppIcon v-if="stepIndex(o) > i" name="check" :size="14" :stroke="3" /></span>
            <span class="stepLabel">{{ statusLabel(step, isPickupOrder(o)) }}</span>
          </li>
        </ol>
        <p v-else class="cancelled">
          {{ t('orders.cancelledNote') }}
          <span v-if="o.cancelReason" class="reasonText">{{ tp('Reason') }}: {{ tp(o.cancelReason) }}</span>
        </p>
        <p v-if="isReturn(o)" class="returnNote">
          <AppIcon name="refresh" :size="16" />
          {{ o.orderStatus === 'Returned' ? tp('This order was returned.') : tp('We received your return request and will contact you to arrange it.') }}
          <span v-if="o.returnReason" class="reasonText">{{ tp('Reason') }}: {{ tp(o.returnReason) }}</span>
        </p>

        <div class="lines">
          <div v-for="it in o.items" :key="it.productID" class="line">
            <div class="lineLeft" dir="auto">{{ productName(it) }} × {{ it.quantity }}</div>
            <div class="lineRight" dir="ltr">{{ format(it.subtotal) }}</div>
          </div>
        </div>

        <div class="metaRow">
          <div class="pay">{{ t('orders.payment') }}: <span class="strong">{{ tp(paymentLabel(o.paymentMethod, o.paymentStatus)) }}</span></div>
          <div class="pay">
            {{ isPickupOrder(o) ? tp('Receive by') : t('orders.shipping') }}: <span class="strong">{{ tp(o.shippingService || 'Standard delivery') }}</span>
            <span class="mutedInline"> · {{ o.shippingCost > 0 ? format(o.shippingCost) : tp('Free') }}</span>
          </div>
          <div v-if="o.shippingAddress" class="pay" dir="auto">{{ tp('Address') }}: {{ o.shippingAddress }}</div>
          <div v-if="o.shippingTrackingNumber" class="pay tracking">
            {{ t('orders.tracking') }}: <span class="strong mono">{{ o.shippingCarrier ? tp(o.shippingCarrier) + ' ' : '' }}{{ o.shippingTrackingNumber }}</span>
          </div>
        </div>

        <div class="actions">
          <template v-if="o.invoiceAvailable">
            <RouterLink class="btnPrimary small" :to="{ name: 'checkoutInvoice', params: { orderId: o.orderID } }">
              <AppIcon name="receipt" :size="18" />
              {{ t('orders.invoice') }}
            </RouterLink>
            <button class="btnGhost small" type="button" @click="downloadPdf(o.orderID)">
              <AppIcon name="download" :size="18" />
              {{ t('orders.pdf') }}
            </button>
          </template>
          <span v-else-if="!isCancelled(o)" class="invoiceLater">
            <AppIcon name="receipt" :size="16" />{{ tp(isPickupOrder(o) ? 'Invoice available after pickup' : 'Invoice available after delivery') }}
          </span>
          <button class="btnGhost small" type="button" @click="reorder(o)">
            <AppIcon name="cart" :size="18" />
            {{ tp('Buy again') }}
          </button>
          <button v-if="o.canCancel" class="btnDangerGhost small" type="button" @click="openDialog('cancel', o)">
            <AppIcon name="close" :size="18" />
            {{ tp('Cancel order') }}
          </button>
          <button v-if="o.canReturn" class="btnGhost small" type="button" @click="openDialog('return', o)">
            <AppIcon name="refresh" :size="18" />
            {{ tp('Return / refund') }}
          </button>
        </div>
      </article>
    </div>

    <!-- Cancel or return: pick a reason. -->
    <Teleport to="body">
      <div v-if="dialog" class="backdrop" role="presentation" @click.self="dialog = null">
        <form class="dialog" role="dialog" aria-modal="true" :aria-label="dialogTitle" @submit.prevent="submitDialog">
          <h2 class="dialogTitle">{{ dialogTitle }}</h2>
          <p class="dialogText">
            {{
              dialog.kind === 'cancel'
                ? tp('The items go back on sale. If you paid by card, the store will contact you about the refund.')
                : tp('Tell us what went wrong. Returns are accepted within 7 days of delivery; we will contact you to arrange it.')
            }}
          </p>
          <fieldset class="reasons">
            <legend class="srOnly">{{ tp('Reason') }}</legend>
            <label v-for="r in dialogReasons" :key="r" class="reason" :class="{ on: dialog.choice === r }">
              <input v-model="dialog.choice" type="radio" name="reason" :value="r" />
              {{ tp(r) }}
            </label>
          </fieldset>
          <textarea
            v-if="dialog.choice === 'Other'"
            v-model.trim="dialog.other"
            class="otherBox"
            rows="3"
            maxlength="500"
            dir="auto"
            :placeholder="tp('Write the reason')"
          />
          <p v-if="dialog.error" class="error" role="alert">{{ tp(dialog.error) }}</p>
          <div class="dialogBtns">
            <button class="btnGhost" type="button" @click="dialog = null">{{ dialog.kind === 'cancel' ? tp('Keep my order') : tp('Close') }}</button>
            <button class="btnDanger" type="submit" :disabled="dialog.busy || !dialogReason">
              {{ dialog.busy ? tp('Sending…') : dialog.kind === 'cancel' ? tp('Cancel order') : tp('Request return') }}
            </button>
          </div>
        </form>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import { onMounted, ref, computed } from 'vue'
import { api } from '../api/client'
import { downloadInvoicePdf, paymentMethodLabel } from '../utils/invoice'
import { useCartStore } from '../stores/cart'
import { RouterLink, useRouter } from 'vue-router'
import { useCurrency } from '../composables/useCurrency'
import { useI18n, isPickupOrder } from '../i18n'
import AppIcon from '../components/AppIcon.vue'
import { loadNotifications } from '../stores/shopper'

const { t, tp, statusLabel, productName } = useI18n()
const trackSteps = ['Placed', 'Processing', 'Shipped', 'Delivered']

function isReturn(o) {
  return String(o.orderStatus || '').toLowerCase().startsWith('return')
}

// Tabs and which statuses each one shows.
const TAB_STATUSES = {
  all: null,
  toShip: ['Placed', 'Processing'],
  toReceive: ['Shipped'],
  completed: ['Delivered'],
  returns: ['Return requested', 'Returned'],
  cancelled: ['Cancelled'],
}
const activeTab = ref('all')
const tabs = computed(() =>
  [
    ['all', tp('All')],
    ['toShip', tp('To ship')],
    ['toReceive', tp('To receive')],
    ['completed', tp('Completed')],
    ['returns', tp('Returns')],
    ['cancelled', statusLabel('Cancelled')],
  ].map(([key, label]) => ({
    key,
    label,
    count: key === 'all' ? 0 : allOrders.value.filter((o) => TAB_STATUSES[key].includes(o.orderStatus)).length,
  })),
)

// ----- Cancel / return -----
const CANCEL_REASONS = ['I changed my mind', 'I found a better price', 'I ordered the wrong item', 'Delivery takes too long', 'Other']
const RETURN_REASONS = [
  'The item is damaged or not working',
  'I received the wrong item',
  'The item is different from the description',
  'It does not fit my phone',
  'Other',
]
const dialog = ref(null)
const notice = ref('')
const dialogTitle = computed(() => (dialog.value?.kind === 'cancel' ? tp('Cancel this order?') : tp('Return this order')))
const dialogReasons = computed(() => (dialog.value?.kind === 'cancel' ? CANCEL_REASONS : RETURN_REASONS))
const dialogReason = computed(() => {
  const d = dialog.value
  if (!d?.choice) return ''
  return d.choice === 'Other' ? d.other : d.choice
})

function openDialog(kind, order) {
  notice.value = ''
  dialog.value = { kind, order, choice: '', other: '', busy: false, error: null }
}

async function submitDialog() {
  const d = dialog.value
  if (!d || !dialogReason.value) return
  d.busy = true
  d.error = null
  try {
    await api.post(`/api/orders/${encodeURIComponent(d.order.orderID)}/${d.kind}`, { reason: dialogReason.value })
    dialog.value = null
    notice.value = d.kind === 'cancel' ? tp('Your order was cancelled.') : tp('Your return request was sent.')
    activeTab.value = d.kind === 'cancel' ? 'cancelled' : 'returns'
    await load()
    loadNotifications()
  } catch (e) {
    d.error = (typeof e?.response?.data === 'string' && e.response.data) || 'Something went wrong. Please try again.'
  } finally {
    d.busy = false
  }
}

function shortId(id) {
  const s = String(id || '')
  return s.length > 14 ? `#${s.slice(0, 8).toUpperCase()}` : `#${s}`
}

function isCancelled(o) {
  return String(o.orderStatus || '').toLowerCase().includes('cancel')
}

// Index of the step the order has reached (Delivered = all done).
function stepIndex(o) {
  const s = String(o.orderStatus || '').toLowerCase()
  if (s.includes('deliver') || s.includes('complete') || s.startsWith('return')) return 4
  if (s.includes('ship')) return 2
  if (s.includes('process')) return 1
  return 0
}

function stepClass(o, i) {
  const at = stepIndex(o)
  if (at > i) return 'done'
  if (at === i) return 'current'
  return 'todo'
}

const allOrders = ref([])
const loading = ref(false)
const error = ref(null)

const cart = useCartStore()
cart.hydrate()
const router = useRouter()
const { format } = useCurrency()

const orders = computed(() => {
  const want = TAB_STATUSES[activeTab.value]
  if (!want) return allOrders.value
  return allOrders.value.filter((o) => want.includes(o.orderStatus))
})

function formatDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '')
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function paymentLabel(method, status) {
  return paymentMethodLabel(method, status)
}

function badgeClass(status) {
  const s = String(status || '').toLowerCase()
  if (s.includes('deliver') || s.includes('complete')) return 'bGreen'
  if (s.includes('confirm') || s.includes('placed') || s.includes('process') || s.includes('ship')) return 'bBlue'
  if (s.includes('pending') || s.includes('credit') || s.startsWith('return')) return 'bAmber'
  if (s.includes('cancel') || s.includes('reject')) return 'bRed'
  return 'bGray'
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const res = await api.get('/api/orders/mine')
    allOrders.value = res.data
  } catch (e) {
    error.value = (typeof e?.response?.data === 'string' && e.response.data) || t('orders.loadFailed')
  } finally {
    loading.value = false
  }
}

async function downloadPdf(orderID) {
  try {
    await downloadInvoicePdf(api, orderID)
  } catch (e) {
    error.value = (typeof e?.response?.data === 'string' && e.response.data) || t('orders.pdfFailed')
  }
}

function reorder(order) {
  cart.setItems(
    order.items.map((it) => ({
      productID: it.productID,
      name: it.name,
      nameAr: it.nameAr || null,
      price: it.quantity > 0 ? it.subtotal / it.quantity : 0,
      quantity: it.quantity,
    })),
  )
  router.push({ name: 'cart' })
}

onMounted(load)
</script>

<style scoped>
.invoiceLater {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  border-radius: 14px;
  background: var(--sand-2);
  color: var(--text);
  font-size: 13px;
  font-weight: 600;
}
.tabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  border-bottom: 1px solid var(--border);
  scrollbar-width: none;
}
.tab {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 12px 14px;
  border: 0;
  border-bottom: 3px solid transparent;
  background: none;
  color: var(--muted);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.tab.on {
  color: var(--ink);
  border-bottom-color: var(--gold);
}
.tabCount {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: var(--sand-2);
  color: var(--gold-text);
  font-size: 12px;
  display: grid;
  place-items: center;
}
.tab.on .tabCount {
  background: var(--gold);
  color: var(--ink);
}
.notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.1);
  color: #047857;
  font-weight: 600;
}
.reasonText {
  display: block;
  margin-top: 4px;
  color: var(--text);
  font-size: 13px;
}
.returnNote {
  margin: 10px 0 4px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #fff7ed;
  color: #7c2d12;
  font-size: 14px;
}
.returnNote :deep(svg) {
  display: inline-block;
  vertical-align: -3px;
  margin-inline-end: 4px;
}
.btnDangerGhost {
  border: 1px solid var(--border-strong);
  background: #fff;
  color: #b91c1c;
  padding: 10px 12px;
  border-radius: 12px;
  cursor: pointer;
}
.btnDanger {
  border: 0;
  background: #b91c1c;
  color: #fff;
  padding: 10px 16px;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
}
.btnDanger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(20, 20, 20, 0.55);
  display: grid;
  place-items: center;
  padding: 16px;
}
.dialog {
  width: min(480px, 100%);
  max-height: calc(100svh - 32px);
  overflow: auto;
  background: #fff;
  border-radius: 20px;
  padding: 22px;
  display: grid;
  gap: 12px;
  box-shadow: 0 24px 60px rgba(20, 20, 20, 0.3);
}
.dialogTitle {
  margin: 0;
  font-family: var(--font-head);
  font-size: 21px;
}
.dialogText {
  margin: 0;
  color: var(--text);
  line-height: 1.6;
  font-size: 14px;
}
.reasons {
  border: 0;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 8px;
}
.reason {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  cursor: pointer;
  font-size: 14px;
}
.reason.on {
  border-color: var(--gold);
  background: #fffaf0;
}
.reason input {
  accent-color: var(--ink);
}
.otherBox {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 10px 12px;
  font: inherit;
  resize: vertical;
}
.dialogBtns {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.srOnly {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
.emptyBox {
  display: grid;
  justify-items: center;
  gap: 12px;
  padding: 48px 16px;
  border: 1px dashed var(--border-strong);
  border-radius: 22px;
  color: var(--text);
  text-align: center;
}
.emptyBox p {
  margin: 0;
}
.tracker {
  list-style: none;
  margin: 16px 0 6px;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.tracker li {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}
.tracker li:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 12px;
  inset-inline-start: calc(50% + 16px);
  width: calc(100% - 32px);
  height: 2px;
  background: var(--border-strong);
}
.tracker li.done:not(:last-child)::after {
  background: var(--ink);
}
.stepDot {
  width: 26px;
  height: 26px;
  border-radius: 13px;
  border: 2px solid var(--border-strong);
  background: #fff;
  color: #fff;
  display: grid;
  place-items: center;
}
.done .stepDot {
  background: var(--ink);
  border-color: var(--ink);
}
.current .stepDot {
  background: var(--gold);
  border-color: var(--gold);
  box-shadow: 0 0 0 5px var(--sand);
}
.stepLabel {
  font-size: 13px;
  color: var(--ink);
  font-weight: 600;
}
.todo .stepLabel {
  color: var(--muted);
  font-weight: 500;
}
.cancelled {
  margin: 12px 0 4px;
  color: var(--danger);
  font-size: 14px;
}

.page {
  display: grid;
  gap: 14px;
}
.head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 700;
  color: var(--text-h);
}
.filters {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.select {
  padding: 10px 12px;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: #fff;
  font-weight: 700;
  color: var(--text-h);
}
.btnGhost {
  border: 1px solid var(--border-strong);
  background: #fff;
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
  cursor: pointer;
  color: var(--text-h);
}

.muted {
  color: var(--text);
}
.list {
  display: grid;
  gap: 12px;
}
.order {
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 14px;
  background: #fff;
  box-shadow: var(--shadow-sm);
}
.top {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: start;
}
.id {
  font-weight: 700;
  color: var(--text-h);
}
.when {
  margin-top: 6px;
  color: var(--text);
  font-weight: 600;
}
.rightTop {
  display: grid;
  justify-items: end;
  gap: 8px;
}
.total {
  font-weight: 700;
  color: var(--text-h);
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid transparent;
}
.bGreen {
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
  border-color: rgba(16, 185, 129, 0.22);
}
.bBlue {
  background: rgba(184, 145, 79, 0.12);
  color: #85652A;
  border-color: rgba(184, 145, 79, 0.22);
}
.bAmber {
  background: rgba(245, 158, 11, 0.14);
  color: #b45309;
  border-color: rgba(245, 158, 11, 0.22);
}
.bRed {
  background: rgba(239, 68, 68, 0.12);
  color: #b91c1c;
  border-color: rgba(239, 68, 68, 0.18);
}
.bGray {
  background: rgba(207, 199, 184, 0.14);
  color: #3A352D;
  border-color: rgba(207, 199, 184, 0.22);
}

.hr {
  height: 1px;
  background: var(--border);
  margin: 12px 0;
}

.lines {
  display: grid;
  gap: 10px;
}
.line {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-h);
  font-weight: 600;
}
.lineRight {
  font-weight: 700;
  color: var(--text-h);
}

.metaRow {
  margin-top: 12px;
  color: var(--text);
  font-weight: 600;
}
.strong {
  color: var(--text-h);
  font-weight: 700;
}
.mutedInline {
  color: var(--muted);
  font-weight: 600;
}
.tracking {
  margin-top: 4px;
}
.mono {
  font-family: ui-monospace, Consolas, monospace;
}

.actions {
  margin-top: 12px;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.btnPrimary {
  border: 0;
  cursor: pointer;
  background: var(--ink);
  color: white;
  padding: 10px 12px;
  border-radius: 12px;
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}
.small {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 12px;
}

.error {
  margin-top: 12px;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
}

@media (max-width: 520px) {
  .h1 {
    font-size: 28px;
  }
  .head {
    flex-direction: column;
    align-items: stretch;
  }
  .filters {
    width: 100%;
  }
  .select {
    flex: 1;
    min-width: 0;
  }
  .top {
    flex-direction: column;
    gap: 10px;
  }
  .rightTop {
    justify-items: start;
  }
  .line {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .actions {
    flex-direction: column;
  }
  .actions .btnPrimary,
  .actions .btnGhost {
    width: 100%;
    text-align: center;
    justify-content: center;
  }
}
.actions .btnPrimary,
.actions .btnGhost,
.actions .btnDangerGhost,
.filters .btnGhost,
.emptyBox .btnPrimary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-decoration: none;
  font-weight: 600;
}
</style>

