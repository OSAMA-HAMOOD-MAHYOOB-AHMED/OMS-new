<template>
  <section class="page">
    <header class="head">
      <h1 class="h1">{{ tp('Vouchers') }}</h1>
      <p class="sub">{{ tp('Discount codes you can use at checkout. Copy a code, or tap Use now to apply it to your cart.') }}</p>
    </header>

    <div v-if="loading" class="muted">{{ t('common.loading') }}</div>

    <div v-else-if="!vouchers.length" class="emptyBox">
      <span class="emptyIcon"><AppIcon name="tag" :size="32" /></span>
      <p>{{ tp('No vouchers right now. Check back soon, or see today’s offers.') }}</p>
      <RouterLink class="darkBtn" :to="{ name: 'products', query: { offers: '1' } }">{{ tp('Offers') }}</RouterLink>
    </div>

    <ul v-else class="list">
      <li v-for="v in vouchers" :key="v.code" class="ticket">
        <div class="left">
          <span class="pct" dir="ltr">{{ v.percent }}%</span>
          <span class="off">{{ tp('off') }}</span>
        </div>
        <div class="right">
          <span class="code" dir="ltr">{{ v.code }}</span>
          <span class="cond">
            {{ v.minSubtotal > 0 ? `${tp('Min. spend')} ${format(v.minSubtotal)}` : tp('No minimum spend') }}
          </span>
          <span class="cond">
            {{ v.expiresAt ? `${tp('Valid until')} ${day(v.expiresAt)}` : tp('No expiry date') }}
          </span>
          <div class="btns">
            <button class="ghostBtn" type="button" @click="copy(v.code)">
              <AppIcon :name="copied === v.code ? 'check' : 'link'" :size="16" />
              {{ copied === v.code ? tp('Copied') : tp('Copy code') }}
            </button>
            <button v-if="canUse" class="goldBtn" type="button" @click="use(v.code)">{{ tp('Use now') }}</button>
          </div>
        </div>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { api } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { useCurrency } from '../composables/useCurrency'
import { useI18n } from '../i18n'

const { t, tp, locale } = useI18n()
const { format } = useCurrency()
const auth = useAuthStore()
const router = useRouter()
const vouchers = ref([])
const loading = ref(true)
const copied = ref('')
const canUse = computed(() => !auth.token || auth.role === 'Customer')

function day(iso) {
  return new Date(iso).toLocaleDateString(locale.value === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

async function copy(code) {
  try {
    await navigator.clipboard.writeText(code)
  } catch {
    /* clipboard blocked: the code is on screen */
  }
  copied.value = code
  setTimeout(() => (copied.value = ''), 1600)
}

function use(code) {
  // The cart applies it (and asks guests to sign in first).
  router.push({ name: auth.token ? 'cart' : 'login', query: auth.token ? { code } : { next: `/cart?code=${code}` } })
}

onMounted(async () => {
  try {
    const res = await api.get('/api/vouchers')
    vouchers.value = Array.isArray(res.data) ? res.data : []
  } catch {
    vouchers.value = []
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.page {
  display: grid;
  gap: 20px;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 800;
}
.sub {
  margin: 6px 0 0;
  color: var(--text);
}
.muted {
  color: var(--text);
}
.emptyBox {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding: 48px 16px;
  border: 1px dashed var(--border-strong);
  border-radius: 22px;
  text-align: center;
}
.emptyBox p {
  margin: 0;
  color: var(--text);
}
.emptyIcon {
  width: 72px;
  height: 72px;
  border-radius: 36px;
  background: var(--sand-2);
  color: var(--gold-text);
  display: grid;
  place-items: center;
}
.darkBtn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  text-decoration: none;
  font-weight: 600;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr));
  gap: 16px;
}
.ticket {
  display: flex;
  border-radius: 18px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #fff;
  box-shadow: var(--shadow-sm);
}
.left {
  position: relative;
  width: 112px;
  flex-shrink: 0;
  background: var(--ink);
  color: var(--gold);
  display: grid;
  place-content: center;
  text-align: center;
  border-inline-end: 2px dashed rgba(233, 217, 184, 0.5);
}
.pct {
  font-family: var(--font-head);
  font-size: 30px;
  font-weight: 800;
}
.off {
  color: #e9d9b8;
  font-size: 13px;
}
.right {
  flex: 1;
  min-width: 0;
  padding: 14px 16px;
  display: grid;
  gap: 4px;
}
.code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  justify-self: start;
}
.cond {
  color: var(--text);
  font-size: 13px;
}
.btns {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.ghostBtn,
.goldBtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.ghostBtn {
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--ink);
}
.goldBtn {
  border: 0;
  background: var(--gold);
  color: var(--ink);
}
</style>
