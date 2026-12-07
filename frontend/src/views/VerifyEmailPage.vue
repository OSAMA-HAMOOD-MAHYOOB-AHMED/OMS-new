<template>
  <div class="wrap">
    <div class="card m-nolift">
      <div v-if="state === 'done'" class="icon ok"><AppIcon name="check" :size="28" /></div>
      <div v-else-if="state === 'failed'" class="icon err"><AppIcon name="close" :size="28" /></div>
      <div v-else class="icon"><AppIcon name="lock" :size="28" /></div>

      <h2 class="h2">{{ tp(title) }}</h2>
      <p class="sub">{{ tp(message) }}</p>

      <!-- The link alone does not verify: the password chosen at sign-up proves this is the same person. -->
      <form v-if="state === 'ask'" class="form" @submit.prevent="submit">
        <label class="field">
          <span class="lbl">{{ tp('Password') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="lock" :size="18" /></span>
            <input
              v-model="password"
              type="password"
              placeholder="••••••••"
              autocomplete="current-password"
              required
            />
          </div>
        </label>
        <button class="btn" type="submit" :disabled="sending || !password">
          {{ tp(sending ? 'Verifying…' : 'Verify email') }}
        </button>
        <p v-if="error" class="error">{{ tp(error) }}</p>
        <p class="muted">
          {{ tp("Didn't create this account? Ignore this page; nothing changes without the password.") }}
        </p>
      </form>

      <RouterLink v-if="state === 'done'" class="btn" to="/login">{{ tp('Sign in to your account') }}</RouterLink>
      <RouterLink v-else-if="state === 'failed'" class="btn" to="/login">{{ tp('Go to Sign In') }}</RouterLink>
    </div>
  </div>
</template>

<script setup>
import AppIcon from '../components/AppIcon.vue'
import { useI18n } from '../i18n'
import { ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { api } from '../api/client'
import { useAuthStore } from '../stores/auth'

const { tp } = useI18n()

const route = useRoute()
const auth = useAuthStore()
auth.hydrate()

const rawToken = route.query.token
const token = Array.isArray(rawToken) ? rawToken[0] : rawToken

// ask: waiting for the password; done: verified; failed: the link itself is unusable.
const state = ref(token ? 'ask' : 'failed')
const title = ref(token ? 'Verify your email' : 'Invalid link')
const message = ref(
  token
    ? 'Enter the password you chose when you created the account.'
    : 'No verification token was provided.',
)
const password = ref('')
const sending = ref(false)
const error = ref('')

function readApiMessage(data) {
  if (!data) return null
  if (typeof data === 'string') return data
  if (typeof data.message === 'string') return data.message
  if (typeof data.Message === 'string') return data.Message
  return null
}

async function submit() {
  if (!password.value || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const res = await api.post('/api/auth/verify-email', { token, password: password.value })
    state.value = 'done'
    title.value = 'Email verified'
    message.value = readApiMessage(res.data) || 'Email verified successfully. You can now sign in.'
    auth.markEmailVerified()
  } catch (e) {
    const status = e?.response?.status
    const apiMsg = readApiMessage(e?.response?.data)
    if (status === 400 && apiMsg && apiMsg.startsWith('Wrong password')) {
      error.value = apiMsg // stay on the form and let them try again
    } else if (status === 429) {
      error.value = apiMsg || 'Too many wrong attempts for this account. Please try again in 15 minutes or reset your password.'
    } else if (e?.code === 'ERR_NETWORK' || e?.message === 'Network Error') {
      error.value = 'Cannot reach the server. Check your connection and try again.'
    } else {
      state.value = 'failed'
      title.value = 'Verification failed'
      message.value =
        apiMsg || 'Invalid or expired verification link. Request a new one from the sign-in page.'
    }
  } finally {
    sending.value = false
    password.value = ''
  }
}
</script>

<style scoped>
.wrap {
  min-height: calc(100svh - 140px);
  display: grid;
  place-items: center;
  padding: 18px 0;
}
.card {
  width: min(480px, 100%);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 28px 24px;
  background: #fff;
  box-shadow: var(--shadow-md);
  text-align: center;
}
.icon {
  display: flex;
  justify-content: center;
  margin-bottom: 12px;
  color: var(--muted);
}
.icon.ok {
  color: #05603a;
}
.icon.err {
  color: #b42318;
}
.h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--text-h);
}
.sub {
  margin: 10px 0 20px;
  color: var(--text);
  font-weight: 600;
  line-height: 1.5;
}
.form {
  display: grid;
  gap: 12px;
  text-align: start;
}
.field {
  display: grid;
  gap: 8px;
}
.lbl {
  font-size: 12px;
  font-weight: 700;
  color: #3a352d;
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
.input:focus-within {
  outline: 2px solid var(--focus);
  outline-offset: 1px;
}
.glyph {
  color: var(--muted);
  width: 18px;
  display: grid;
  place-items: center;
}
input {
  width: 100%;
  min-height: 46px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text-h);
  font-weight: 600;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  border: 0;
  cursor: pointer;
  text-decoration: none;
  background: var(--ink);
  color: #fff;
  padding: 12px 20px;
  border-radius: 12px;
  font-weight: 700;
}
.btn:disabled {
  opacity: 0.6;
  cursor: default;
}
.error {
  margin: 0;
  color: #b42318;
  background: rgba(180, 35, 24, 0.08);
  border: 1px solid rgba(180, 35, 24, 0.2);
  padding: 8px 10px;
  border-radius: 12px;
}
.muted {
  margin: 0;
  color: var(--muted);
  font-size: 13px;
  line-height: 1.5;
}
</style>
