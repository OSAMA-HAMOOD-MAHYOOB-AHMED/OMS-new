<template>
  <section class="page">
    <h1 class="h1">{{ tp('My Profile') }}</h1>

    <div v-if="loading" class="muted">{{ tp('Loading...') }}</div>
    <div v-else-if="loadError" class="note bad" role="alert">{{ tp(loadError) }}</div>

    <div v-else class="stack">
      <!-- Email not verified yet: one plain notice with its one action. -->
      <div v-if="!auth.emailVerified" class="card m-nolift verify">
        <AppIcon name="mail" :size="20" class="verifyIcon" />
        <div class="verifyText">
          <p>{{ tp('Your email is not verified yet. Check your inbox or resend the verification link.') }}</p>
          <p v-if="showDevInbox" class="small">
            {{ tp('Local testing: open') }} <a href="http://localhost:8025" target="_blank" rel="noopener">{{ tp('Mailpit inbox') }}</a> {{ tp('to read verification emails.') }}
          </p>
          <p v-if="msg.at === 'verify'" class="note" :class="msg.kind" role="status">{{ tp(msg.text) }}</p>
        </div>
        <button class="btn secondary" type="button" :disabled="resending" @click="resend">
          {{ tp(resending ? 'Sending...' : 'Resend verification email') }}
        </button>
      </div>

      <!-- Who you are, and (for shoppers) what you've ordered. -->
      <section class="card m-nolift identity" aria-labelledby="whoName">
        <div class="who">
          <img v-if="avatarUrl" :src="avatarUrl" class="avatar" :alt="tp('Profile photo')" />
          <div v-else class="avatar initials" aria-hidden="true">{{ initials }}</div>
          <div class="whoText">
            <h2 id="whoName" class="name">{{ form.name || tp('Customer') }}</h2>
            <!-- Staff accounts say what they are; a customer's page doesn't need to. -->
            <p v-if="!isCustomer || memberSince" class="meta">
              <template v-if="!isCustomer">{{ tp(roleLabel) }}</template>
              <template v-if="!isCustomer && memberSince"> · </template>
              <template v-if="memberSince">{{ tp('Member since') }} {{ memberSince }}</template>
            </p>
            <div class="photoActions">
              <button class="btn secondary sm" type="button" :disabled="uploadingAvatar" @click="avatarFileInput.click()">
                <AppIcon name="camera" :size="16" />{{ tp(uploadingAvatar ? 'Saving...' : 'Change photo') }}
              </button>
              <button v-if="avatarUrl" class="textLink danger" type="button" :disabled="uploadingAvatar" @click="removeAvatar">
                {{ tp('Remove photo') }}
              </button>
            </div>
            <input ref="avatarFileInput" type="file" accept="image/*" class="hiddenInput" @change="onAvatarFile" />
            <p v-if="msg.at === 'photo'" class="note" :class="msg.kind" role="status">{{ tp(msg.text) }}</p>
          </div>
        </div>

        <div v-if="isCustomer" class="figures">
          <dl class="figureRow">
            <div class="figure">
              <dt>{{ tp('Total Orders') }}</dt>
              <dd>{{ stats.totalOrders }}</dd>
            </div>
            <div class="figure">
              <dt>{{ tp('Total Spent') }}</dt>
              <dd>{{ format(stats.totalSpent) }}</dd>
            </div>
            <div class="figure">
              <dt>{{ tp('Completed') }}</dt>
              <dd>{{ stats.completed }}</dd>
            </div>
            <div class="figure">
              <dt>{{ tp('Pending') }}</dt>
              <dd>{{ stats.pending }}</dd>
            </div>
          </dl>
          <RouterLink v-if="stats.totalOrders" class="textLink" to="/customer/orders">{{ tp('See my orders') }}</RouterLink>
          <RouterLink v-else class="textLink" :to="{ name: 'products' }">{{ tp('See all products') }}</RouterLink>
        </div>
      </section>

      <div class="grid">
        <section class="card m-nolift" aria-labelledby="infoTitle">
          <div class="cardHead">
            <h2 id="infoTitle" class="h3"><AppIcon name="user" :size="20" />{{ tp('Personal info') }}</h2>
            <button v-if="!editingProfile" class="btn secondary sm" type="button" @click="startEditProfile">
              <AppIcon name="pencil" :size="16" />{{ tp('Edit') }}
            </button>
          </div>

          <dl v-if="!editingProfile" class="details">
            <div class="detail">
              <dt>{{ tp('Name') }}</dt>
              <dd>{{ form.name || '—' }}</dd>
            </div>
            <div class="detail">
              <dt>{{ tp('Email') }}</dt>
              <dd><bdi dir="ltr" class="ltr">{{ email }}</bdi></dd>
            </div>
            <div class="detail">
              <dt>{{ tp('Phone') }}</dt>
              <dd><bdi dir="ltr">{{ form.phoneNumber || '—' }}</bdi></dd>
            </div>
            <div class="detail">
              <dt>{{ tp('Address') }}</dt>
              <dd>{{ form.address || '—' }}</dd>
            </div>
          </dl>

          <form v-else class="form" @submit.prevent="saveProfile">
            <label class="field">
              <span class="lbl">{{ tp('Name') }}</span>
              <input v-model.trim="form.name" autocomplete="name" required />
            </label>
            <label class="field">
              <span class="lbl">{{ tp('Phone') }}</span>
              <input v-model.trim="form.phoneNumber" type="tel" dir="ltr" autocomplete="tel" required />
            </label>
            <label class="field">
              <span class="lbl">{{ tp('Address') }}</span>
              <input v-model.trim="form.address" autocomplete="street-address" required />
            </label>
            <div class="btnRow">
              <button class="btn primary" type="submit" :disabled="saving">{{ tp(saving ? 'Saving...' : 'Save profile') }}</button>
              <button class="btn secondary" type="button" :disabled="saving" @click="cancelEditProfile">{{ tp('Cancel') }}</button>
            </div>
          </form>
          <p v-if="msg.at === 'profile'" class="note" :class="msg.kind" role="status">{{ tp(msg.text) }}</p>
        </section>

        <section class="card m-nolift" aria-labelledby="pwTitle">
          <h2 id="pwTitle" class="h3"><AppIcon name="lock" :size="20" />{{ tp('Change password') }}</h2>
          <p class="muted">{{ tp('Use a strong password for your account.') }}</p>
          <form class="form" @submit.prevent="changePassword">
            <label class="field">
              <span class="lbl">{{ tp('Current password') }}</span>
              <input v-model="pw.currentPassword" type="password" autocomplete="current-password" required />
            </label>
            <label class="field">
              <span class="lbl">{{ tp('New password') }}</span>
              <input v-model="pw.newPassword" type="password" autocomplete="new-password" minlength="8" required />
            </label>
            <div class="btnRow">
              <button class="btn primary" type="submit" :disabled="changingPw">{{ tp(changingPw ? 'Updating...' : 'Update password') }}</button>
            </div>
          </form>
          <p v-if="msg.at === 'password'" class="note" :class="msg.kind" role="status">{{ tp(msg.text) }}</p>
        </section>
      </div>

      <AddressBook v-if="isCustomer" />

      <!-- Deleting the account: closed until asked for, so it is never one slip away. -->
      <section v-if="!isDemoAccount" class="card m-nolift" aria-labelledby="delTitle">
        <div class="cardHead">
          <div>
            <h2 id="delTitle" class="h3"><AppIcon name="trash" :size="20" />{{ tp('Delete account') }}</h2>
            <p class="muted">
              {{ tp('Permanently remove your account, profile details, and order history. This action cannot be undone.') }}
            </p>
          </div>
          <button v-if="!deleteOpen" class="btn secondary sm dangerText" type="button" @click="deleteOpen = true">
            {{ tp('Delete my account') }}
          </button>
        </div>
        <form v-if="deleteOpen" class="form" @submit.prevent="deleteAccount">
          <label class="field">
            <span class="lbl">{{ tp('Confirm with your password') }}</span>
            <input v-model="deletePassword" type="password" autocomplete="current-password" required />
          </label>
          <div class="btnRow">
            <button class="btn danger" type="submit" :disabled="deleting">{{ tp(deleting ? 'Deleting...' : 'Delete permanently') }}</button>
            <button class="btn secondary" type="button" :disabled="deleting" @click="closeDelete">{{ tp('Cancel') }}</button>
          </div>
        </form>
        <p v-if="msg.at === 'delete'" class="note" :class="msg.kind" role="status">{{ tp(msg.text) }}</p>
      </section>
    </div>
  </section>
</template>

<script setup>
import AppIcon from '../components/AppIcon.vue'
import { useI18n } from '../i18n'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { useCartStore } from '../stores/cart'
import { formatApiError } from '../utils/apiError'
import { useCurrency } from '../composables/useCurrency'
import AddressBook from '../components/AddressBook.vue'

const { tp, locale } = useI18n()

const auth = useAuthStore()
const cart = useCartStore()
const router = useRouter()
auth.hydrate()
cart.hydrate()
const { format } = useCurrency()

const loading = ref(false)
const saving = ref(false)
const changingPw = ref(false)
const deleting = ref(false)
const deleteOpen = ref(false)
const uploadingAvatar = ref(false)
const loadError = ref(null)
const resending = ref(false)
const avatarUrl = ref(null)
const avatarFileInput = ref(null)

// One message at a time, shown inside the card whose action it answers.
const msg = reactive({ at: null, kind: 'ok', text: '' })
function say(at, kind, text) {
  msg.at = at
  msg.kind = kind
  msg.text = typeof text === 'string' ? text : String(text ?? '')
}
function clearMsg() {
  msg.at = null
  msg.text = ''
}

const form = reactive({ name: '', phoneNumber: '', address: '' })
const formSnapshot = reactive({ name: '', phoneNumber: '', address: '' })
const editingProfile = ref(false)
const pw = reactive({ currentPassword: '', newPassword: '' })
const deletePassword = ref('')
const profileRole = ref('')

const email = computed(() => auth.email || '')
const isDemoAccount = computed(() => String(email.value).toLowerCase().endsWith('@demo.local'))
const isCustomer = computed(() => (profileRole.value || auth.role) === 'Customer')

const roleLabel = computed(() => {
  const role = profileRole.value || auth.role || 'Customer'
  if (role === 'Customer') return 'Customer Account'
  if (role === 'Admin') return 'Administrator Account'
  if (role === 'Warehouse Manager') return 'Warehouse Manager Account'
  if (role === 'Retail Salesperson') return 'Sales Account'
  return `${role} Account`
})

const showDevInbox = computed(() => {
  const apiUrl = import.meta.env.VITE_API_BASE_URL ?? ''
  return !apiUrl || apiUrl.includes('localhost') || apiUrl.includes('127.0.0.1')
})

const initials = computed(() => {
  const n = String(form.name || email.value || 'C').trim()
  const parts = n.split(/\s+/g).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return n.slice(0, 1).toUpperCase() || 'C'
})

const memberSinceDate = ref(null)
const memberSince = computed(() =>
  memberSinceDate.value
    ? memberSinceDate.value.toLocaleDateString(locale.value === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '',
)

const stats = reactive({ totalOrders: 0, totalSpent: 0, completed: 0, pending: 0 })

async function resend() {
  resending.value = true
  clearMsg()
  const sent = await auth.resendVerification()
  resending.value = false
  if (sent) say('verify', 'ok', showDevInbox.value ? 'Verification email sent. Open Mailpit at http://localhost:8025' : 'Verification email sent. Check your inbox.')
  else if (auth.error) say('verify', 'bad', auth.error)
}

async function loadStats() {
  try {
    const res = await api.get('/api/orders/mine')
    const rows = Array.isArray(res.data) ? res.data : []
    stats.totalOrders = rows.length
    stats.totalSpent = rows.reduce((acc, o) => acc + Number(o.totalPrice || 0), 0)
    stats.completed = rows.filter((o) => String(o.orderStatus || '').toLowerCase().includes('deliver')).length
    stats.pending = rows.filter((o) => {
      const s = String(o.orderStatus || '').toLowerCase()
      return !s.includes('deliver') && !s.includes('cancel')
    }).length
  } catch {
    // The figures are extra; the page works without them.
  }
}

async function load() {
  loading.value = true
  loadError.value = null
  try {
    const res = await api.get('/api/profile')
    form.name = res.data.name
    form.phoneNumber = res.data.phoneNumber
    form.address = res.data.address
    profileRole.value = res.data.role || auth.role || ''
    avatarUrl.value = res.data.avatarUrl || null
    if (res.data.createdAt) memberSinceDate.value = new Date(res.data.createdAt)
    if (res.data.emailVerified) auth.markEmailVerified()
    if (isCustomer.value) await loadStats()
  } catch (e) {
    loadError.value = formatApiError(e) || 'Failed to load profile'
  } finally {
    loading.value = false
  }
}

function startEditProfile() {
  formSnapshot.name = form.name
  formSnapshot.phoneNumber = form.phoneNumber
  formSnapshot.address = form.address
  editingProfile.value = true
  clearMsg()
}

function cancelEditProfile() {
  form.name = formSnapshot.name
  form.phoneNumber = formSnapshot.phoneNumber
  form.address = formSnapshot.address
  editingProfile.value = false
  clearMsg()
}

async function saveProfile() {
  saving.value = true
  clearMsg()
  try {
    await api.put('/api/profile', {
      name: form.name,
      phoneNumber: form.phoneNumber,
      address: form.address,
    })
    editingProfile.value = false
    say('profile', 'ok', 'Profile updated.')
  } catch (e) {
    say('profile', 'bad', formatApiError(e) || 'Failed to update profile')
  } finally {
    saving.value = false
  }
}

async function changePassword() {
  changingPw.value = true
  clearMsg()
  try {
    const res = await api.post('/api/profile/password', {
      currentPassword: pw.currentPassword,
      newPassword: pw.newPassword,
    })
    // The old token stops working when the password changes; keep this device signed in with the new one.
    if (res.data?.token) {
      auth.token = res.data.token
      auth.persist()
    }
    pw.currentPassword = ''
    pw.newPassword = ''
    say('password', 'ok', 'Password updated.')
  } catch (e) {
    say('password', 'bad', formatApiError(e) || 'Failed to change password')
  } finally {
    changingPw.value = false
  }
}

function closeDelete() {
  deleteOpen.value = false
  deletePassword.value = ''
  clearMsg()
}

async function deleteAccount() {
  if (!deletePassword.value) {
    say('delete', 'bad', 'Enter your password to confirm account deletion.')
    return
  }
  if (!window.confirm(tp('This permanently deletes your account and all associated order history. This cannot be undone. Continue?'))) return

  deleting.value = true
  clearMsg()
  try {
    await api.post('/api/profile/delete', { password: deletePassword.value })
    cart.clear()
    auth.logout()
    await router.push({ name: 'home' })
  } catch (e) {
    say('delete', 'bad', formatApiError(e) || 'Failed to delete account')
  } finally {
    deleting.value = false
  }
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Please select an image file.'))
    if (file.size > 5 * 1024 * 1024) return reject(new Error('Image must be under 5MB.'))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read file.'))
    reader.onload = (e) => {
      const img = new Image()
      img.onerror = () => reject(new Error('Failed to load image.'))
      img.onload = () => {
        const MAX = 256
        const scale = Math.min(MAX / img.width, MAX / img.height, 1)
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  })
}

async function onAvatarFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  e.target.value = ''
  uploadingAvatar.value = true
  clearMsg()
  try {
    const dataUrl = await compressImage(file)
    await api.put('/api/profile/avatar', { avatarUrl: dataUrl })
    avatarUrl.value = dataUrl
    say('photo', 'ok', 'Profile photo updated.')
  } catch (err) {
    say('photo', 'bad', formatApiError(err) || err?.message || 'Failed to upload photo.')
  } finally {
    uploadingAvatar.value = false
  }
}

async function removeAvatar() {
  if (!window.confirm(tp('Remove your profile photo?'))) return
  uploadingAvatar.value = true
  clearMsg()
  try {
    await api.delete('/api/profile/avatar')
    avatarUrl.value = null
    say('photo', 'ok', 'Profile photo removed.')
  } catch (e) {
    say('photo', 'bad', formatApiError(e) || 'Failed to remove photo.')
  } finally {
    uploadingAvatar.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.page {
  display: grid;
  gap: 16px;
}
.h1 {
  margin: 0;
  font-size: 32px;
  font-weight: 700;
  color: var(--text-h);
}
.stack {
  display: grid;
  gap: 16px;
}
/* One card style for the page, the same as the address book below. */
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 20px;
  display: grid;
  gap: 12px;
  align-content: start;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}
@media (min-width: 980px) {
  .grid {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
.cardHead {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.h3 {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-h);
  font-size: 20px;
  font-weight: 600;
}
.h3 :deep(.appIcon) {
  color: var(--gold-text);
  flex: 0 0 auto;
}
.muted {
  margin: 4px 0 0;
  color: var(--text);
  line-height: 1.6;
}
.small {
  font-size: 13px;
}
.hiddenInput {
  display: none;
}

/* Who you are */
.who {
  display: flex;
  align-items: center;
  gap: 16px;
}
.avatar {
  width: 88px;
  height: 88px;
  border-radius: 999px;
  object-fit: cover;
  flex: 0 0 auto;
  border: 1px solid var(--border);
}
.initials {
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--gold-light);
  font-size: 28px;
  font-weight: 600;
  border: 0;
}
.whoText {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.name {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--text-h);
  overflow-wrap: anywhere;
}
.meta {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}
.photoActions {
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

/* The order figures: plain numbers on a hairline, no boxes. */
.figures {
  border-top: 1px solid var(--border);
  padding-top: 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.figureRow {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, auto));
  gap: 8px 40px;
}
.figure {
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
}
.figure dt {
  color: var(--muted);
  font-size: 13px;
}
.figure dd {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 640px) {
  .figureRow {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    width: 100%;
    gap: 16px;
  }
}

/* Personal info, read view */
.details {
  margin: 0;
  display: grid;
}
.detail {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}
.detail:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.detail dt {
  color: var(--muted);
  font-size: 14px;
  flex: 0 0 auto;
}
.detail dd {
  margin: 0;
  color: var(--text-h);
  font-weight: 600;
  text-align: end;
  min-width: 0;
  overflow-wrap: anywhere;
}

/* Forms */
.form {
  display: grid;
  gap: 12px;
}
.field {
  display: grid;
  gap: 6px;
}
.lbl {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-h);
}
input {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--text-h);
  font: inherit;
}
.btnRow {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* Two button styles (primary ink, secondary white), plus the one red button that deletes. */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn.sm {
  padding: 0 14px;
  font-size: 14px;
}
.btn.primary {
  background: var(--ink);
  color: #fff;
  border: 1px solid var(--ink);
}
.btn.secondary {
  background: #fff;
  color: var(--text-h);
  border: 1px solid var(--border-strong);
}
.btn.danger {
  background: var(--danger);
  color: #fff;
  border: 1px solid var(--danger);
}
.dangerText {
  color: var(--danger) !important;
}
.textLink {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 4px;
  border: 0;
  background: none;
  color: var(--gold-text);
  font: inherit;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}
.textLink:hover {
  text-decoration: underline;
}
.textLink.danger {
  color: var(--danger);
}

/* Messages */
.note {
  margin: 0;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 14px;
}
.note.ok {
  color: var(--success);
  background: color-mix(in oklab, var(--success) 8%, #fff);
}
.note.bad {
  color: var(--danger);
  background: color-mix(in oklab, var(--danger) 8%, #fff);
}

/* Email not verified */
.verify {
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px 16px;
  background: var(--sand);
  border-color: var(--border-strong);
}
.verifyIcon {
  color: var(--gold-text);
}
.verifyText {
  display: grid;
  gap: 6px;
}
.verifyText p {
  margin: 0;
  color: var(--text-h);
}
.verifyText .small {
  color: var(--text);
}

@media (max-width: 640px) {
  .h1 {
    font-size: 26px;
  }
  .card {
    padding: 16px;
  }
  .who {
    align-items: flex-start;
  }
  .avatar {
    width: 72px;
    height: 72px;
  }
  .verify {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .verify .btn {
    grid-column: 1 / -1;
  }
  .cardHead {
    flex-wrap: wrap;
  }
}
</style>
