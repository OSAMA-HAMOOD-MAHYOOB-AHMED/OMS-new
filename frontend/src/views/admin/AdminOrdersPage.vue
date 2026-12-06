<template>
  <section class="page">
    <div class="head">
      <div>
        <h1 class="h1">{{ tp('Order Management') }}</h1>
        <p class="sub">{{ tp('Find an order by its number or customer, and change its status.') }}</p>
      </div>
      <button class="btnGhost" type="button" :disabled="loading" @click="load">{{ tp('Refresh') }}</button>
    </div>

    <div class="toolbar">
      <label class="search">
        <span class="searchIcon">{{ tp('Search') }}</span>
        <input v-model.trim="q" class="searchInput" type="search" :placeholder="tp('Search by order ID or customer...')" />
      </label>
    </div>

    <div v-if="loading" class="muted">{{ tp('Loading...') }}</div>
    <div v-else-if="error" class="error">{{ tp(error) }}</div>

    <div v-else class="tableCard">
      <table class="table">
        <thead>
          <tr>
            <th>{{ tp('Order ID') }}</th>
            <th>{{ tp('Customer') }}</th>
            <th>{{ tp('Date') }}</th>
            <th>{{ tp('Total') }}</th>
            <th>{{ tp('Payment') }}</th>
            <th id="ordStatusHead">{{ tp('Status') }}</th>
            <th>{{ tp('Shipping') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in filtered" :key="o.orderID">
            <td class="mono strong">{{ o.orderID }}</td>
            <td>
              <div class="custName">{{ o.customerName || o.email }}</div>
              <div class="custId" dir="ltr">{{ o.email }}</div>
            </td>
            <td class="mutedTd">{{ formatDate(o.orderDate) }}</td>
            <td class="strong">{{ format(o.totalPrice) }}</td>
            <td class="mutedTd">{{ tp(paymentLabel(o.paymentMethod)) }}</td>
            <td>
              <select
                :value="o.orderStatus"
                class="statusSelect"
                aria-labelledby="ordStatusHead"
                :class="statusClass(o.orderStatus)"
                :disabled="updatingStatus[o.orderID]"
                @change="(e) => updateStatus(o, e.target.value)"
              >
                <option v-for="s in ORDER_STATUSES" :key="s" :value="s">{{ statusLabel(s, isPickupOrder(o)) }}</option>
              </select>
              <div v-if="o.returnReason && o.orderStatus.startsWith('Return')" class="reason" dir="auto">
                {{ tp('Return reason') }}: {{ tp(o.returnReason) }}
              </div>
              <div v-else-if="o.cancelReason && o.orderStatus === 'Cancelled'" class="reason" dir="auto">
                {{ tp('Cancel reason') }}: {{ tp(o.cancelReason) }}
              </div>
            </td>
            <td>
              <ShippingCell :order="o" @updated="(t) => Object.assign(o, t)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { useI18n, isPickupOrder } from '../../i18n'
import { computed, onMounted, ref, reactive } from 'vue'
import { api } from '../../api/client'
import ShippingCell from '../../components/ShippingCell.vue'
import { useCurrency } from '../../composables/useCurrency'

const { tp, statusLabel } = useI18n()

const ORDER_STATUSES = ['Placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Return requested', 'Returned']

const { format } = useCurrency()
const orders = ref([])
const loading = ref(false)
const error = ref(null)
const updatingStatus = reactive({})

const q = ref('')

const filtered = computed(() => {
  const needle = q.value.toLowerCase()
  if (!needle) return orders.value
  return orders.value.filter((o) => {
    const hay = `${o.orderID} ${o.email}`.toLowerCase()
    return hay.includes(needle)
  })
})

function formatDate(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso || '')
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}



function paymentLabel(method) {
  if (method === 'CreditCard') return 'Credit Card'
  if (method === 'Cash') return 'Cash on Delivery'
  return method || '—'
}

function statusClass(status) {
  if (status === 'Placed') return 'statusPlaced'
  if (status === 'Processing') return 'statusProcessing'
  if (status === 'Shipped') return 'statusShipped'
  if (status === 'Delivered') return 'statusDelivered'
  if (status === 'Cancelled') return 'statusCancelled'
  if (status === 'Return requested' || status === 'Returned') return 'statusReturn'
  return ''
}

async function updateStatus(order, newStatus) {
  if (newStatus === order.orderStatus) return
  updatingStatus[order.orderID] = true
  try {
    await api.patch(`/api/admin/orders/${order.orderID}/status`, { status: newStatus })
    order.orderStatus = newStatus
  } catch (e) {
    alert(e?.response?.data || 'Failed to update status')
  } finally {
    updatingStatus[order.orderID] = false
  }
}

async function load() {
  loading.value = true
  error.value = null
  try {
    const res = await api.get('/api/orders?limit=200')
    orders.value = res.data
  } catch (e) {
    error.value = e?.response?.data || 'Failed to load orders'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  display: grid;
  gap: 14px;
}
.head {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 12px;
}
.h1 {
  margin: 0;
  font-size: 30px;
  font-weight: 700;
  color: var(--text-h);
}
.sub {
  margin: 6px 0 0;
  color: var(--text);
}

.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: #fff;
  box-shadow: var(--shadow-sm);
}
.search {
  flex: 1 1 420px;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 12px;
  background: #fff;
}
.searchIcon {
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}
.searchInput {
  border: 0;
  outline: none;
  width: 100%;
  font-weight: 600;
  color: var(--text-h);
  background: transparent;
}
.tableCard {
  border: 1px solid var(--border);
  border-radius: 14px;
  background: #fff;
  overflow: auto;
  box-shadow: var(--shadow-sm);
}
.table {
  width: 100%;
  border-collapse: collapse;
  min-width: 980px;
}
thead th {
  text-align: start;
  font-size: 12px;
  color: var(--muted);
  font-weight: 700;
  padding: 12px 14px;
  background: #FAF8F4;
  border-bottom: 1px solid var(--border);
}
tbody td {
  padding: 14px;
  border-bottom: 1px solid #F1ECE2;
  vertical-align: top;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
}
.strong {
  font-weight: 700;
  color: var(--text-h);
}
.custName {
  font-weight: 700;
  color: var(--text-h);
}
.custId {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
.mutedTd {
  color: var(--text);
  font-weight: 600;
}

.shipLine {
  font-weight: 600;
  color: var(--text-h);
}
.track {
  margin-top: 4px;
  font-size: 12px;
  color: #85652A;
  font-weight: 600;
}
.shipEta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}

.statusSelect {
  border-radius: 8px;
  padding: 5px 8px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid var(--border);
  cursor: pointer;
  background: #FAF8F4;
}
.statusPlaced    { color: #85652A; background: #F6EFE1; border-color: #E4D3AE; }
.statusProcessing{ color: #92400e; background: #fffbeb; border-color: #fde68a; }
.statusShipped   { color: var(--ink); background: var(--sand-2); border-color: var(--border-strong); }
.statusDelivered { color: #065f46; background: #ecfdf5; border-color: #a7f3d0; }
.statusCancelled { color: #991b1b; background: #fef2f2; border-color: #fecaca; }
.statusReturn    { color: #9a3412; background: #fff7ed; border-color: #fed7aa; }
.reason { margin-top: 6px; max-width: 220px; font-size: 12px; color: var(--text); line-height: 1.5; }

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
.error {
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 10px 12px;
  border-radius: 12px;
}
</style>
