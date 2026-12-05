<template>
  <section class="page">
    <div class="head">
      <h1 class="h1">{{ tp('Store settings') }}</h1>
      <p class="sub">{{ tp('These details appear on the website. Leave a field empty to hide it.') }}</p>
    </div>

    <form class="card m-nolift" novalidate @submit.prevent="save">
      <h2 class="h2">{{ tp('Promo strip') }}</h2>
      <div class="grid">
        <label class="field">
          <span>{{ tp('Text in English') }}</span>
          <input v-model="form.promoEn" type="text" maxlength="160" dir="ltr" placeholder="Use code WELCOME10 for 10% off" />
        </label>
        <label class="field">
          <span>{{ tp('Text in Arabic') }}</span>
          <input v-model="form.promoAr" type="text" maxlength="160" dir="rtl" placeholder="استخدم الكود WELCOME10 لخصم 10%" />
        </label>
      </div>

      <h2 class="h2">{{ tp('Contact') }}</h2>
      <div class="grid">
        <label class="field">
          <span>{{ tp('WhatsApp number (with country code)') }}</span>
          <input v-model="form.whatsapp" type="tel" dir="ltr" placeholder="9665XXXXXXXX" />
        </label>
        <label class="field">
          <span>{{ tp('Phone') }}</span>
          <input v-model="form.phone" type="tel" dir="ltr" placeholder="+966 5X XXX XXXX" />
        </label>
        <label class="field">
          <span>{{ tp('Email') }}</span>
          <input v-model="form.email" type="email" dir="ltr" />
        </label>
      </div>

      <h2 class="h2">{{ tp('Store location') }}</h2>
      <div class="grid">
        <label class="field">
          <span>{{ tp('Address in English') }}</span>
          <input v-model="form.addressEn" type="text" dir="ltr" />
        </label>
        <label class="field">
          <span>{{ tp('Address in Arabic') }}</span>
          <input v-model="form.addressAr" type="text" dir="rtl" />
        </label>
        <label class="field">
          <span>{{ tp('Opening hours in English') }}</span>
          <input v-model="form.hoursEn" type="text" dir="ltr" placeholder="Sat–Thu, 10am–10pm" />
        </label>
        <label class="field">
          <span>{{ tp('Opening hours in Arabic') }}</span>
          <input v-model="form.hoursAr" type="text" dir="rtl" placeholder="السبت–الخميس، 10 ص – 10 م" />
        </label>
        <label class="field wide">
          <span>{{ tp('Google Maps link') }}</span>
          <input v-model="form.mapUrl" type="url" dir="ltr" placeholder="https://maps.app.goo.gl/..." />
        </label>
      </div>

      <h2 class="h2">{{ tp('Delivery fees') }}</h2>
      <div class="grid">
        <label class="field">
          <span>{{ tp('Shop city') }}</span>
          <select v-model="form.shipLocalCity">
            <option value="">{{ tp('Jeddah') }}</option>
            <option v-for="c in cities" :key="c.en" :value="c.en">{{ locale === 'ar' ? c.ar : c.en }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ tp('Delivery inside the shop city (SAR)') }}</span>
          <input v-model="form.shipLocalFee" type="number" min="0" step="1" dir="ltr" placeholder="20" />
        </label>
        <label class="field">
          <span>{{ tp('Delivery to other cities (SAR)') }}</span>
          <input v-model="form.shipOtherFee" type="number" min="0" step="1" dir="ltr" placeholder="35" />
        </label>
        <label class="field">
          <span>{{ tp('Free delivery for orders over (SAR, 0 = off)') }}</span>
          <input v-model="form.shipFreeOver" type="number" min="0" step="1" dir="ltr" placeholder="200" />
        </label>
        <label class="field check">
          <input type="checkbox" :checked="form.shipPickup !== '0'" @change="form.shipPickup = $event.target.checked ? '1' : '0'" />
          <span>{{ tp('Customers can pick up from the shop') }}</span>
        </label>
      </div>

      <h2 class="h2">{{ tp('Legal details') }}</h2>
      <p class="sub">{{ tp('Saudi e-commerce rules ask stores to show these. They appear at the bottom of every page.') }}</p>
      <div class="grid">
        <label class="field">
          <span>{{ tp('Commercial registration (CR) number') }}</span>
          <input v-model="form.crNumber" type="text" dir="ltr" maxlength="20" />
        </label>
        <label class="field">
          <span>{{ tp('Saudi Business Center authentication link') }}</span>
          <input v-model="form.businessCenterUrl" type="url" dir="ltr" placeholder="https://..." />
        </label>
      </div>

      <h2 class="h2">{{ tp('Social accounts') }}</h2>
      <div class="grid">
        <label v-for="s in socials" :key="s.key" class="field">
          <span>{{ s.label }}</span>
          <input v-model="form[s.key]" type="text" dir="ltr" :placeholder="s.hint" />
        </label>
      </div>

      <h2 class="h2">{{ tp('Store policies') }}</h2>
      <p class="sub">{{ tp('Leave empty to use the standard text written for the store. Write your own to replace it.') }}</p>
      <div class="grid">
        <label v-for="p in policyFields" :key="p.key" class="field wide">
          <span>{{ p.label }}</span>
          <textarea v-model="form[p.key]" rows="5" :dir="p.key.endsWith('Ar') ? 'rtl' : 'ltr'" maxlength="8000" />
        </label>
      </div>

      <h2 class="h2">{{ tp('Store emails') }}</h2>
      <p class="sub">{{ tp('Order updates, password resets and sign-in codes are sent by email. Send yourself a test to check they arrive.') }}</p>
      <div class="emailTest">
        <button class="btnGhost" type="button" :disabled="testing" @click="testEmail">
          {{ testing ? tp('Sending…') : tp('Send me a test email') }}
        </button>
        <p v-if="emailResult" class="msg" :class="emailResult.ok ? 'ok' : 'error'" role="status" dir="auto">
          <template v-if="emailResult.ok">{{ tp('Test email sent to') }} <bdi dir="ltr">{{ emailResult.to }}</bdi> — {{ tp('check your inbox and spam folder.') }}</template>
          <template v-else>{{ tp('The email could not be sent.') }} ({{ emailResult.service }}) <bdi dir="ltr">{{ emailResult.error }}</bdi></template>
        </p>
      </div>

      <p v-if="error" class="msg error" role="alert">{{ tp(error) }}</p>
      <p v-if="ok" class="msg ok" role="status">{{ tp(ok) }}</p>
      <button class="btnPrimary" type="submit" :disabled="saving || loading">{{ saving ? tp('Saving…') : tp('Save settings') }}</button>
    </form>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../../api/client'
import { useI18n } from '../../i18n'
import { loadSettings } from '../../stores/settings'
import { delivery, loadDelivery } from '../../stores/delivery'

const { tp, locale } = useI18n()
loadDelivery()
const cities = computed(() => (delivery.value?.cities || []).filter((c) => c.en !== 'Other'))
const socials = [
  { key: 'instagram', label: 'Instagram', hint: 'alwakeel.store' },
  { key: 'snapchat', label: 'Snapchat', hint: 'alwakeel.store' },
  { key: 'tiktok', label: 'TikTok', hint: 'alwakeel.store' },
  { key: 'x', label: 'X (Twitter)', hint: 'alwakeel_store' },
]
const policyFields = computed(() => [
  { key: 'returnPolicyAr', label: tp('Return and exchange policy (Arabic)') },
  { key: 'returnPolicyEn', label: tp('Return and exchange policy (English)') },
  { key: 'shippingPolicyAr', label: tp('Shipping policy (Arabic)') },
  { key: 'shippingPolicyEn', label: tp('Shipping policy (English)') },
  { key: 'termsAr', label: tp('Terms and conditions (Arabic)') },
  { key: 'termsEn', label: tp('Terms and conditions (English)') },
])
const form = reactive({})
const loading = ref(true)
const saving = ref(false)
const error = ref(null)
const ok = ref(null)

async function load() {
  loading.value = true
  try {
    Object.assign(form, (await api.get('/api/settings')).data)
  } catch {
    error.value = 'Could not load the settings.'
  } finally {
    loading.value = false
  }
}

const testing = ref(false)
const emailResult = ref(null)
async function testEmail() {
  testing.value = true
  emailResult.value = null
  try {
    emailResult.value = (await api.post('/api/settings/email-test')).data
  } catch (e) {
    emailResult.value = { ok: false, service: '', error: (typeof e?.response?.data === 'string' && e.response.data) || String(e?.message || e) }
  } finally {
    testing.value = false
  }
}

async function save() {
  error.value = null
  ok.value = null
  saving.value = true
  try {
    await api.put('/api/settings', { ...form })
    ok.value = 'Settings saved.'
    await loadSettings(true)
  } catch (e) {
    error.value = (typeof e?.response?.data === 'string' && e.response.data) || 'Could not save the settings.'
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.h1 {
  margin: 0;
  font-size: 30px;
  font-weight: 600;
}
.sub {
  margin: 6px 0 0;
  color: var(--text);
}
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 22px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.h2 {
  margin: 8px 0 0;
  font-size: 17px;
  font-family: var(--font-head);
  color: var(--gold-text);
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  font-size: 13px;
  color: var(--muted);
}
.emailTest {
  display: grid;
  gap: 8px;
  justify-items: start;
  margin-bottom: 18px;
}
.btnGhost {
  height: 42px;
  padding: 0 16px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  font-weight: 600;
  cursor: pointer;
}
.field select,
.field textarea {
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 10px 12px;
  font: inherit;
  background: #fff;
}
.field.check {
  flex-direction: row;
  display: flex;
  align-items: center;
  gap: 8px;
}
.field.wide {
  grid-column: 1 / -1;
}
.field input {
  width: 100%;
  height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 0 12px;
  font: inherit;
  font-size: 15px;
  color: var(--ink);
}
.btnPrimary {
  align-self: flex-start;
  height: 44px;
  padding: 0 20px;
  border: 0;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.msg {
  margin: 0;
  font-size: 14px;
}
.msg.error {
  color: var(--danger);
}
.msg.ok {
  color: var(--success);
}
</style>
