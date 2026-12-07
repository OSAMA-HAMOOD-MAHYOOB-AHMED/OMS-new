<template>
  <div class="wrap">
    <div class="card m-nolift">
      <img class="avatar" :src="siteLogoUrl" :alt="tp('Al-Wakeel Al-Shamel')" />
      <h2 class="h2">{{ tp('Create Account') }}</h2>
      <p class="sub">{{ tp('Sign up with a valid email — we\'ll send a verification link before you can sign in.') }}</p>

      <form class="form" novalidate @submit.prevent="submit">
        <label class="field" :class="{ invalid: showError('name') }">
          <span class="lbl">{{ tp('Full Name') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="user" :size="18" /></span>
            <input
              v-model.trim="name"
              :placeholder="tp('Ahmed Ali')"
              autocomplete="name"
              @blur="touch('name')"
              @input="revalidate('name')"
            />
          </div>
          <span v-if="showError('name')" class="fieldError">{{ tp(errors.name) }}</span>
        </label>

        <label class="field" :class="{ invalid: showError('phone') }">
          <span class="lbl">{{ tp('Phone') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="phone" :size="18" /></span>
            <input
              v-model.trim="phone"
              placeholder="+966 50 123 4567"
              autocomplete="tel"
              @blur="touch('phone')"
              @input="revalidate('phone')"
            />
          </div>
          <span v-if="showError('phone')" class="fieldError">{{ tp(errors.phone) }}</span>
        </label>

        <label class="field" :class="{ invalid: showError('email') }">
          <span class="lbl">{{ tp('Email Address') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="mail" :size="18" /></span>
            <input
              v-model.trim="email"
              type="email"
              :placeholder="tp('you@gmail.com')"
              autocomplete="email"
              @blur="touch('email')"
              @input="revalidate('email')"
            />
          </div>
          <span v-if="showError('email')" class="fieldError">{{ tp(errors.email) }}</span>
        </label>

        <fieldset class="addr">
          <legend class="legend"><AppIcon name="pin" :size="18" />{{ tp('Delivery address') }}</legend>
          <p class="hint">{{ tp('We save it to your account, so checkout is quicker.') }}</p>

          <label class="field" :class="{ invalid: showError('city') }">
            <span class="lbl">{{ tp('City') }} *</span>
            <div class="input">
              <select v-model="city" @blur="touch('city')" @change="touch('city')">
                <option value="" disabled>{{ tp('Choose the city') }}</option>
                <option v-for="c in cities" :key="c.en" :value="c.en">{{ locale === 'ar' ? c.ar : c.en }}</option>
              </select>
            </div>
            <span v-if="showError('city')" class="fieldError">{{ tp(errors.city) }}</span>
          </label>

          <div class="pair">
            <label class="field" :class="{ invalid: showError('street') }">
              <span class="lbl">{{ tp('District') }}</span>
              <div class="input">
                <input
                  v-model.trim="district"
                  maxlength="120"
                  :placeholder="tp('e.g. Al Rawdah')"
                  @blur="touch('street')"
                  @input="revalidate('street')"
                />
              </div>
            </label>
            <label class="field" :class="{ invalid: showError('street') }">
              <span class="lbl">{{ tp('Street') }}</span>
              <div class="input">
                <input
                  v-model.trim="street"
                  maxlength="200"
                  autocomplete="address-line1"
                  @blur="touch('street')"
                  @input="revalidate('street')"
                />
              </div>
            </label>
          </div>
          <span v-if="showError('street')" class="fieldError">{{ tp(errors.street) }}</span>

          <label class="field">
            <span class="lbl">{{ tp('More details') }}</span>
            <div class="input">
              <input v-model.trim="details" maxlength="300" :placeholder="tp('Building, floor, apartment, landmark')" />
            </div>
          </label>

          <AddressMap v-model:lat="lat" v-model:lng="lng" @error="(m) => (mapError = m)" />
          <span v-if="mapError" class="fieldError">{{ tp(mapError) }}</span>
        </fieldset>

        <label class="field" :class="{ invalid: showError('password') }">
          <span class="lbl">{{ tp('Password') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="lock" :size="18" /></span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              :placeholder="tp('At least 8 characters')"
              autocomplete="new-password"
              dir="ltr"
              @blur="touch('password')"
              @input="revalidate('password'); revalidate('confirm')"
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
          <span v-if="showError('password')" class="fieldError">{{ tp(errors.password) }}</span>
          <span v-else class="hint">{{ tp('At least 8 characters, with a capital letter, a small letter, a number and a symbol.') }}</span>
        </label>

        <label class="field" :class="{ invalid: showError('confirm') }">
          <span class="lbl">{{ tp('Confirm password') }}</span>
          <div class="input">
            <span class="glyph" aria-hidden="true"><AppIcon name="lock" :size="18" /></span>
            <input
              v-model="confirm"
              :type="showConfirm ? 'text' : 'password'"
              autocomplete="new-password"
              dir="ltr"
              @blur="touch('confirm')"
              @input="revalidate('confirm')"
            />
            <button
              type="button"
              class="reveal"
              :aria-label="tp(showConfirm ? 'Hide password' : 'Show password')"
              :aria-pressed="showConfirm ? 'true' : 'false'"
              @click="showConfirm = !showConfirm"
            >
              <AppIcon :name="showConfirm ? 'eyeOff' : 'eye'" :size="20" />
            </button>
          </div>
          <span v-if="showError('confirm')" class="fieldError">{{ tp(errors.confirm) }}</span>
        </label>

        <button class="btn" type="submit" :disabled="auth.loading || !canSubmit">
          {{ tp(auth.loading ? 'Creating account…' : 'Create Account') }}
        </button>
      </form>

      <p v-if="auth.error" class="error">{{ tp(auth.error) }}</p>

      <p class="muted center">
        {{ tp('Already have an account?') }}
        <RouterLink class="textLink" to="/login">{{ tp('Sign In') }}</RouterLink>
      </p>

    </div>
  </div>
</template>

<script setup>
import AppIcon from '../components/AppIcon.vue'
import AddressMap from '../components/AddressMap.vue'
import { useI18n } from '../i18n'
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { siteLogoUrl } from '../utils/images'
import { delivery, loadDelivery } from '../stores/delivery'
import { validateRegistrationForm } from '../utils/validation'

const { tp, locale } = useI18n()

const auth = useAuthStore()
const router = useRouter()

const name = ref('')
const email = ref('')
const phone = ref('')
// The delivery address, in the same fields as at checkout; the receiver is the new customer.
const city = ref('')
const district = ref('')
const street = ref('')
const details = ref('')
const lat = ref(null)
const lng = ref(null)
const mapError = ref(null)
const cities = computed(() => delivery.value?.cities || [])
const password = ref('')
const confirm = ref('')
const showPassword = ref(false)
const showConfirm = ref(false)
const submitted = ref(false)

const touched = reactive({
  name: false,
  email: false,
  phone: false,
  city: false,
  street: false,
  password: false,
  confirm: false,
})

const errors = reactive({
  name: null,
  email: null,
  phone: null,
  city: null,
  street: null,
  password: null,
  confirm: null,
})

const formFields = computed(() => ({
  name: name.value,
  email: email.value,
  phone: phone.value,
  city: city.value,
  district: district.value,
  street: street.value,
  password: password.value,
  confirm: confirm.value,
}))

const validation = computed(() => validateRegistrationForm(formFields.value))
const canSubmit = computed(() => validation.value.valid && !auth.loading)

function touch(field) {
  touched[field] = true
  applyValidation()
}

function showError(field) {
  return (touched[field] || submitted.value) && errors[field]
}

function applyValidation() {
  const { errors: next } = validateRegistrationForm(formFields.value)
  for (const key of Object.keys(errors)) errors[key] = next[key] ?? null
}

function revalidate(field) {
  if (touched[field] || submitted.value) applyValidation()
}

async function submit() {
  submitted.value = true
  applyValidation()
  if (!validation.value.valid) return

  const result = await auth.register({
    name: name.value,
    email: email.value,
    phone: phone.value,
    shippingAddress: {
      city: city.value,
      district: district.value,
      street: street.value,
      details: details.value,
      lat: lat.value,
      lng: lng.value,
    },
    role: 'Customer',
    password: password.value,
  })
  if (!result.ok) return

  await router.push({
    name: 'verifyEmailPending',
    query: { email: result.email || email.value },
  })
}

applyValidation()
onMounted(() => loadDelivery())
</script>

<style scoped>
.wrap {
  min-height: calc(100svh - 140px);
  display: grid;
  place-items: center;
  padding: 18px 0;
}
.card {
  width: min(560px, 100%);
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
  object-fit: cover;
  margin: 0 auto 12px;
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
  color: var(--text);
  font-weight: 600;
  line-height: 1.45;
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
.field.invalid .input {
  border-color: #f04438;
  background: #fffbfa;
}
.fieldError {
  font-size: 12px;
  font-weight: 600;
  color: #b42318;
}
.hint {
  font-size: 11px;
  color: var(--muted);
  font-weight: 600;
}
.addr {
  margin: 4px 0 0;
  padding: 14px 0 0;
  border: 0;
  border-top: 1px solid var(--border);
  display: grid;
  gap: 12px;
  min-width: 0;
}
.legend {
  padding: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-h);
}
.legend :deep(.appIcon) {
  color: var(--gold-text);
}
.addr > .hint {
  margin: -6px 0 0;
  font-size: 12px;
}
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
}
@media (max-width: 420px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
select {
  width: 100%;
  min-height: 46px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text-h);
  font: inherit;
  font-weight: 600;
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
.btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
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
