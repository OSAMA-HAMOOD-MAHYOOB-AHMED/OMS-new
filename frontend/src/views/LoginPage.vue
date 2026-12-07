<template>
  <div class="wrap">
    <div class="card m-nolift">
      <img class="avatar" :src="siteLogoUrl" :alt="tp('Al-Wakeel Al-Shamel')" />
      <h2 class="h2">{{ tp('Sign In') }}</h2>
      <p class="sub">{{ tp('With your email or phone number') }}</p>

      <div class="modes" role="tablist">
        <button type="button" role="tab" :class="{ on: mode === 'password' }" :aria-selected="mode === 'password' ? 'true' : 'false'" @click="mode = 'password'">
          {{ tp('Password') }}
        </button>
        <button type="button" role="tab" :class="{ on: mode === 'code' }" :aria-selected="mode === 'code' ? 'true' : 'false'" @click="mode = 'code'">
          {{ tp('Code to my phone') }}
        </button>
      </div>

      <form v-if="mode === 'code'" class="form" novalidate @submit.prevent="codeSent ? verifyCode() : sendCode()">
        <label class="field">
          <span class="lbl">{{ tp('Mobile number') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="phone" :size="18" /></span>
            <input v-model.trim="phone" type="tel" inputmode="tel" dir="ltr" placeholder="05XXXXXXXX" autocomplete="tel" :disabled="codeSent" />
          </div>
        </label>
        <template v-if="codeSent">
          <p class="notice">{{ tp(codeMessage) }}</p>
          <label class="field">
            <span class="lbl">{{ tp('6-digit code') }}</span>
            <div class="input">
              <input v-model.trim="code" type="text" inputmode="numeric" dir="ltr" maxlength="6" autocomplete="one-time-code" placeholder="••••••" class="codeInput" />
            </div>
          </label>
          <button type="button" class="forgot" @click="resetCode">{{ tp('Use another number') }}</button>
        </template>
        <button class="btn" type="submit" :disabled="auth.loading || sending">
          {{ codeSent ? tp(auth.loading ? 'Signing in...' : 'Sign In') : tp(sending ? 'Sending…' : 'Send code') }}
        </button>
        <p v-if="codeError" class="error">{{ tp(codeError) }}</p>
      </form>

      <form v-else class="form" @submit.prevent="submit">
        <label class="field">
          <span class="lbl">{{ tp('Email or phone number') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="mail" :size="18" /></span>
            <input
              v-model.trim="email"
              type="text"
              inputmode="email"
              dir="ltr"
              placeholder="you@example.com / 05XXXXXXXX"
              autocomplete="username"
              required
            />
          </div>
        </label>

        <label class="field">
          <span class="lbl">{{ tp('Password') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="lock" :size="18" /></span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="••••••••"
              autocomplete="current-password"
              dir="ltr"
              required
            />
            <button
              type="button"
              class="reveal"
              :aria-label="tp(showPassword ? 'Hide password' : 'Show password')"
              :aria-pressed="showPassword ? 'true' : 'false'"
              @click="showPassword = !showPassword"
            >
              <AppIcon :name="showPassword ? 'eyeOff' : 'eye'" :size="20" />
            </button>
          </div>
        </label>

        <RouterLink class="forgot" :to="{ name: 'forgotPassword', query: email.includes('@') ? { email } : {} }">
          {{ tp('Forgot password?') }}
        </RouterLink>

        <button class="btn" type="submit" :disabled="auth.loading">
          {{ tp(auth.loading ? 'Signing in...' : 'Sign In') }}
        </button>
      </form>

      <p v-if="sessionExpired" class="notice">{{ tp('Your session expired. Sign in again to continue.') }}</p>
      <p v-if="auth.error" class="error">{{ tp(auth.error) }}</p>
      <p v-if="unverifiedEmail" class="notice">
        {{ tp('Your account is not verified yet.') }}
        <RouterLink class="textLink" :to="{ name: 'verifyEmailPending', query: { email: unverifiedEmail } }">
          {{ tp('Resend verification email') }}
        </RouterLink>
      </p>

      <p class="muted center">
        {{ tp('Don\'t have an account?') }}
        <RouterLink class="textLink" to="/register">{{ tp('Sign Up') }}</RouterLink>
      </p>

    </div>
  </div>
</template>

<script setup>
import AppIcon from '../components/AppIcon.vue'
import { useI18n } from '../i18n'
import { computed, ref } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { siteLogoUrl } from '../utils/images'
import { api } from '../api/client'

const { tp } = useI18n()

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const unverifiedEmail = ref('')
const sessionExpired = computed(() => route.query.reason === 'session-expired')

function roleHome(role) {
  if (role === 'Customer') return { name: 'home' }
  if (role === 'Retail Salesperson') return { name: 'salesDashboard' }
  if (role === 'Warehouse Manager') return { name: 'warehouseDashboard' }
  // Admins sign in here too and go straight to the admin panel.
  if (role === 'Admin') return { name: 'adminDashboard' }
  return { name: 'home' }
}

// ----- Sign in with a one-time code -----
const mode = ref('password')
const phone = ref('')
const code = ref('')
const codeSent = ref(false)
const codeMessage = ref('')
const codeError = ref(null)
const sending = ref(false)

async function sendCode() {
  codeError.value = null
  sending.value = true
  try {
    const res = await api.post('/api/auth/phone/request', { phone: phone.value })
    codeSent.value = true
    codeMessage.value = res.data.message
  } catch (e) {
    codeError.value = (typeof e?.response?.data === 'string' && e.response.data) || 'Could not send the code. Please try again.'
  } finally {
    sending.value = false
  }
}

async function verifyCode() {
  codeError.value = null
  const result = await auth.loginWithCode({ phone: phone.value, code: code.value })
  if (result !== 'ok') return
  return goAfterSignIn()
}

// Customers always start on the home page after signing in. Staff go back to the page that
// asked them to sign in (or their dashboard).
function goAfterSignIn() {
  if (auth.role === 'Customer') return router.push({ name: 'home' })
  const next = route.query.next
  if (typeof next === 'string' && next.startsWith('/')) return router.push(next)
  return router.push(roleHome(auth.role))
}

function resetCode() {
  codeSent.value = false
  code.value = ''
  codeError.value = null
}

async function submit() {
  unverifiedEmail.value = ''
  const result = await auth.login({ email: email.value, password: password.value })
  if (result === 'unverified') {
    unverifiedEmail.value = email.value.includes('@') ? email.value.trim().toLowerCase() : auth.email || ''
    return
  }
  if (result !== 'ok') return

  return goAfterSignIn()
}
</script>

<style scoped>
.modes {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: var(--sand-2);
  margin-bottom: 12px;
}
.modes button {
  height: 38px;
  border: 0;
  border-radius: 9px;
  background: none;
  font-weight: 600;
  color: var(--muted);
  cursor: pointer;
}
.modes button.on {
  background: #fff;
  color: var(--ink);
  box-shadow: var(--shadow-sm);
}
.codeInput {
  letter-spacing: 8px;
  font-size: 20px;
  text-align: center;
}
.forgot {
  border: 0;
  background: none;
  cursor: pointer;
  justify-self: end;
  margin-top: -4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--gold-text);
  text-decoration: none;
}
.wrap {
  min-height: calc(100svh - 140px);
  display: grid;
  place-items: center;
  padding: 18px 0;
}
.card {
  width: min(520px, 100%);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px 22px 18px;
  background: #ffffff;
  box-shadow: var(--shadow-md);
  text-align: center;
}
.avatar {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  margin: 0 auto 10px;
  object-fit: cover;
  box-shadow: var(--shadow-sm);
}
.h2 {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  color: var(--text-h);
}
.sub {
  margin: 8px 0 0;
  color: var(--muted);
  font-weight: 600;
}
.form {
  display: grid;
  gap: 12px;
  margin-top: 16px;
  text-align: start;
}
.field {
  display: grid;
  gap: 8px;
}
.lbl {
  font-size: 12px;
  font-weight: 700;
  color: #3A352D;
}
.input {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 0 12px;
  background: #fff;
}
/* the field itself is the 44px tap target, not only its frame */
.input input {
  min-height: 46px;
}
/* Show or hide the password: a 44px button at the end of the box. */
.reveal {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  margin-inline-end: -10px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.reveal:hover {
  color: var(--text-h);
}
.glyph {
  color: var(--muted);
  width: 18px;
  display: grid;
  place-items: center;
}
input {
  width: 100%;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text-h);
  font-weight: 600;
}
.btn {
  border: 0;
  cursor: pointer;
  background: var(--ink);
  color: white;
  padding: 12px 14px;
  border-radius: 12px;
  font-weight: 700;
  margin-top: 4px;
  box-shadow: var(--shadow-sm);
}
.muted {
  margin-top: 14px;
  color: var(--text);
  font-size: 14px;
}
.center {
  text-align: center;
}
.textLink {
  font-weight: 700;
}
.error {
  margin-top: 10px;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
  text-align: start;
}
.notice {
  margin-top: 10px;
  color: #85652A;
  background: rgba(23, 92, 211, 0.08);
  border: 1px solid rgba(23, 92, 211, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
  text-align: start;
  font-size: 14px;
}
.divider {
  height: 1px;
  background: var(--border);
  margin: 16px 0 12px;
}
.adminLink {
  display: inline-block;
  color: #3A352D;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
}
.adminLink:hover {
  color: var(--ink);
}
</style>

