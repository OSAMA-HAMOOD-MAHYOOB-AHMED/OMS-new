<template>
  <section class="card">
    <h2>{{ tp('Sales Dashboard') }}</h2>
    <p class="muted">{{ tp('Basic metrics for demo 1.') }}</p>

    <div v-if="loading" class="muted">{{ tp('Loading...') }}</div>
    <div v-else-if="error" class="error">{{ tp(error) }}</div>

    <div v-else class="grid">
      <div class="kpi">
        <div class="label">{{ tp('Total Orders') }}</div>
        <div class="value">{{ data.totalOrders }}</div>
      </div>
      <div class="kpi">
        <div class="label">{{ tp('Cash Orders') }}</div>
        <div class="value">{{ data.cashOrders }}</div>
      </div>
      <div class="kpi">
        <div class="label">{{ tp('Cash Revenue') }}</div>
        <div class="value">{{ format(data.cashRevenue) }}</div>
      </div>
    </div>

    <h3 class="h3">{{ tp('Recent Orders') }}</h3>
    <div class="tableWrap">
      <table class="table">
        <thead>
          <tr>
            <th>{{ tp('Order') }}</th>
            <th>{{ tp('Customer') }}</th>
            <th>{{ tp('Status') }}</th>
            <th>{{ tp('Total') }}</th>
            <th>{{ tp('When') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="o in data.recentOrders" :key="o.orderID">
            <td class="mono">{{ o.orderID }}</td>
            <td>{{ o.email }}</td>
            <td>{{ statusLabel(o.orderStatus, isPickupOrder(o)) }}</td>
            <td>{{ format(o.totalPrice) }}</td>
            <td>{{ new Date(o.orderDate).toLocaleString() }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import { useI18n, isPickupOrder } from '../i18n'
import { onMounted, ref } from 'vue'
import { api } from '../api/client'
import { useCurrency } from '../composables/useCurrency'

const { tp, statusLabel } = useI18n()

const { format } = useCurrency()
const data = ref({ totalOrders: 0, cashRevenue: 0, cashOrders: 0, recentOrders: [] })
const loading = ref(false)
const error = ref(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    const res = await api.get('/api/dashboard/sales')
    data.value = res.data
  } catch (e) {
    error.value = e?.response?.data || 'Failed to load dashboard'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.card {
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 18px;
}
.muted {
  color: var(--text);
}
.grid {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 12px;
}
.kpi {
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.55);
}
.label {
  font-size: 13px;
  color: var(--text);
}
.value {
  margin-top: 6px;
  font-size: 28px;
  font-weight: 900;
  color: var(--text-h);
  letter-spacing: -0.8px;
}
.h3 {
  margin: 18px 0 10px;
  color: var(--text-h);
}
.tableWrap {
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.55);
}
.table {
  width: 100%;
  border-collapse: collapse;
  min-width: 760px;
}
th,
td {
  text-align: start;
  padding: 12px;
  border-bottom: 1px solid rgba(17, 24, 39, 0.08);
}
th {
  font-size: 13px;
  color: var(--text);
}
.mono {
  font-family: ui-monospace, Consolas, monospace;
}
.error {
  margin-top: 12px;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
}
</style>

