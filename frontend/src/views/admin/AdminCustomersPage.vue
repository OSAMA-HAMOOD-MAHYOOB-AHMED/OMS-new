<template>
  <section class="page">
    <div class="head">
      <div>
        <h1 class="h1">{{ tp('Customer Management') }}</h1>
        <p class="sub">{{ tp('Find a customer by name, email or phone. Newest sign-ups first.') }}</p>
      </div>
      <button class="btnGhost" type="button" :disabled="loading" @click="load">{{ tp('Refresh') }}</button>
    </div>

    <div class="toolbar">
      <div class="search">
        <span class="searchIcon" aria-hidden="true"><AppIcon name="search" :size="18" /></span>
        <input v-model.trim="q" class="searchInput" type="search" aria-labelledby="custSearchBtn" :placeholder="tp('Search customers...')" />
      </div>
      <button id="custSearchBtn" class="btnPrimary" type="button" :disabled="loading" @click="load">{{ tp('Search') }}</button>
    </div>

    <div v-if="loading" class="muted">{{ tp('Loading...') }}</div>
    <div v-else-if="error" class="error">{{ tp(error) }}</div>

    <div v-else class="tableWrap">
      <table class="table">
        <thead>
          <tr>
            <th>{{ tp('Customer') }}</th>
            <th>{{ tp('Contact') }}</th>
            <th>{{ tp('Registered') }}</th>
            <th class="right">{{ tp('Orders') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in customers" :key="c.email">
            <td>
              <div class="strong">{{ c.name }}</div>
              <div class="custId" dir="auto">{{ c.address }}</div>
            </td>
            <td>
              <div class="line"><span class="g" aria-hidden="true"><AppIcon name="mail" :size="16" /></span> {{ c.email }}</div>
              <div class="line"><span class="g" aria-hidden="true"><AppIcon name="phone" :size="16" /></span> {{ c.phoneNumber }}</div>
            </td>
            <td class="mutedTd">{{ day(c.createdAt) }}</td>
            <td class="right">
              <span class="pill">{{ c.orderCount }} {{ tp(c.orderCount === 1 ? 'order' : 'orders') }}</span>
              <div v-if="c.orderCount" class="spent" dir="ltr">{{ format(c.totalSpent) }}</div>
              <div v-if="c.lastOrderAt" class="spent">{{ tp('Last order') }}: {{ day(c.lastOrderAt) }}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup>
import AppIcon from '../../components/AppIcon.vue'
import { useI18n } from '../../i18n'
import { onMounted, ref } from 'vue'
import { api } from '../../api/client'
import { useCurrency } from '../../composables/useCurrency'

const { tp, locale } = useI18n()
const { format } = useCurrency()

// Real dates from the database, in the store's language (Gregorian calendar).
function day(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(locale.value === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const q = ref('')
const customers = ref([])
const loading = ref(false)
const error = ref(null)

async function load() {
  loading.value = true
  error.value = null
  try {
    const res = await api.get('/api/admin/customers', { params: { q: q.value || null } })
    customers.value = res.data
  } catch (e) {
    error.value = e?.response?.data || 'Failed to load customers'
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
  flex-wrap: wrap;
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
  font-weight: 600;
}

.toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
  box-shadow: var(--shadow-sm);
}
.search {
  flex: 1 1 420px;
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 10px 12px;
  background: #fff;
}
.searchIcon {
  display: inline-flex;
  color: var(--muted);
}
.searchInput {
  border: 0;
  outline: none;
  width: 100%;
  font-weight: 600;
  color: var(--text-h);
  background: transparent;
}

.tableWrap {
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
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
.right {
  text-align: end;
}
.strong {
  font-weight: 700;
  color: var(--text-h);
}
.custId {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
  font-weight: 600;
}
.line {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--text-h);
  font-weight: 600;
}
.g {
  width: 18px;
  display: grid;
  place-items: center;
  color: var(--muted);
}
.mutedTd {
  color: var(--text);
  font-weight: 600;
}
.pill {
  display: inline-flex;
  padding: 6px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: rgba(184, 145, 79, 0.12);
  color: #85652A;
  border: 1px solid rgba(184, 145, 79, 0.22);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;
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
  margin-top: 12px;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
}
.spent {
  margin-top: 4px;
  font-size: 12px;
  color: var(--muted);
}
</style>

