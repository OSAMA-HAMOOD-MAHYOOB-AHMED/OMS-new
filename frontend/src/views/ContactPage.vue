<template>
  <section class="page">
    <header class="head">
      <h1 class="h1">{{ tp('Contact us') }}</h1>
      <p class="sub">{{ tp('Ask about a product, an order or a return. If you have an order, send its number.') }}</p>
    </header>

    <!-- One main way to reach the shop (WhatsApp, else phone, else email) beside a photograph,
         then the other ways as two small cards, then the store visit as plain text. -->
    <div v-if="lead" class="lead">
      <img
        class="leadPhoto"
        src="/images/hero-800.jpg"
        srcset="/images/hero-800.jpg 800w, /images/hero.jpg 1600w"
        sizes="(max-width: 760px) 100vw, 480px"
        width="800"
        height="534"
        :alt="tp('Phones on a blue table')"
        loading="lazy"
      />
      <div class="leadBody">
        <span class="leadIcon" :class="{ wa: lead.kind === 'whatsapp' }"><AppIcon :name="lead.icon" :size="24" /></span>
        <h2 class="leadTitle">{{ tp(lead.title) }}</h2>
        <p class="leadText">{{ tp(lead.text) }}</p>
        <a class="btnPrimary" :href="lead.href" v-bind="lead.external ? { target: '_blank', rel: 'noopener' } : {}">
          {{ tp(lead.action) }}
        </a>
        <span class="leadValue" dir="ltr">{{ lead.value }}</span>
      </div>
    </div>

    <div v-if="minor.length" class="minor">
      <a v-for="m in minor" :key="m.kind" class="card cardLink" :href="m.href">
        <span class="icon"><AppIcon :name="m.icon" :size="20" /></span>
        <span class="minorText">
          <span class="title">{{ tp(m.label) }}</span>
          <span class="value" dir="ltr">{{ m.value }}</span>
        </span>
      </a>
    </div>

    <section v-if="address || hours" class="visit" aria-labelledby="visitTitle">
      <h2 id="visitTitle" class="h2">{{ tp('Visit the store') }}</h2>
      <dl class="facts">
        <div v-if="address">
          <dt>{{ tp('Address') }}</dt>
          <dd>
            {{ address }}
            <a v-if="settings.mapUrl" class="textLink" :href="settings.mapUrl" target="_blank" rel="noopener">{{ tp('Open in Google Maps') }}</a>
          </dd>
        </div>
        <div v-if="hours">
          <dt>{{ tp('Opening hours') }}</dt>
          <dd>{{ hours }}</dd>
        </div>
      </dl>
    </section>

    <p class="note">
      <AppIcon name="chat" :size="18" />
      {{ tp('Ask our assistant any time with the chat button at the bottom of the page.') }}
    </p>

    <p v-if="!hasDetails" class="note">{{ tp('More contact details will be added soon.') }}</p>
  </section>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import { useI18n } from '../i18n'
import { loadSettings, localized, settings, whatsappLink } from '../stores/settings'

const { tp } = useI18n()
const address = computed(() => localized('address'))
const hours = computed(() => localized('hours'))
const hasDetails = computed(() => !!(whatsappLink.value || settings.value.phone || settings.value.email || address.value))

// Every way to reach the shop that the store settings fill in, in the order the shop prefers.
const channels = computed(() => {
  const s = settings.value
  const list = []
  if (whatsappLink.value) {
    list.push({
      kind: 'whatsapp',
      icon: 'whatsapp',
      label: 'WhatsApp',
      title: 'Message us on WhatsApp',
      text: 'Send the product name or your order number in the message.',
      action: 'Open WhatsApp',
      href: whatsappLink.value,
      external: true,
      value: `+${s.whatsapp}`,
    })
  }
  if (s.phone) {
    list.push({
      kind: 'phone',
      icon: 'phone',
      label: 'Phone',
      title: 'Call the store',
      text: 'Have your order number ready when you call.',
      action: 'Call now',
      href: `tel:${s.phone.replace(/\s+/g, '')}`,
      value: s.phone,
    })
  }
  if (s.email) {
    list.push({
      kind: 'email',
      icon: 'mail',
      label: 'Email',
      title: 'Email the store',
      text: 'Put your order number in the subject line.',
      action: 'Write an email',
      href: `mailto:${s.email}`,
      value: s.email,
    })
  }
  return list
})
const lead = computed(() => channels.value[0] || null)
const minor = computed(() => channels.value.slice(1))

onMounted(() => loadSettings(true))
</script>

<style scoped>
.page {
  max-width: 1040px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 600;
}
.sub {
  margin: 8px 0 0;
  color: var(--text);
  max-width: 60ch;
}

/* the photograph and the main way to reach the shop, side by side */
.lead {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 16px;
  overflow: hidden;
}
.leadPhoto {
  width: 100%;
  height: 100%;
  min-height: 280px;
  object-fit: cover;
  display: block;
}
.leadBody {
  padding: 32px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 12px;
}
.leadIcon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--sand);
  color: var(--gold-text);
  display: grid;
  place-items: center;
}
.leadIcon.wa {
  background: #e3f4ea;
  color: #1f7a4d;
}
.leadTitle {
  margin: 0;
  font-size: 26px;
  font-weight: 600;
  color: var(--text-h);
}
.leadText {
  margin: 0;
  color: var(--text);
}
.btnPrimary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 20px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  font-weight: 600;
  text-decoration: none;
  margin-top: 4px;
}
.btnPrimary:hover {
  background: #2a2620;
}
.leadValue {
  color: var(--muted);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

/* the other ways, small */
.minor {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px;
}
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--ink);
  text-decoration: none;
}
.card.cardLink:hover {
  border-color: var(--gold);
}
.icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border-radius: 10px;
  background: var(--sand);
  color: var(--gold-text);
  display: grid;
  place-items: center;
}
.minorText {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.title {
  font-weight: 600;
}
.value {
  color: var(--text);
  overflow-wrap: anywhere;
}
[dir='rtl'] .value[dir='ltr'],
[dir='rtl'] .leadValue[dir='ltr'] {
  text-align: right;
}

/* the store visit: plain text, no card */
.visit {
  border-top: 1px solid var(--border-strong);
  padding-top: 24px;
  display: grid;
  gap: 16px;
}
.h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-h);
}
.facts {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px 32px;
}
.facts dt {
  font-size: 14px;
  color: var(--muted);
  margin-bottom: 4px;
}
.facts dd {
  margin: 0;
  color: var(--text-h);
  line-height: 1.7;
}
.textLink {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-inline-start: 8px;
  color: var(--gold-text);
  font-weight: 600;
}
.note {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
}

@media (max-width: 760px) {
  .lead {
    grid-template-columns: 1fr;
  }
  .leadPhoto {
    min-height: 0;
    aspect-ratio: 3 / 2;
    height: auto;
  }
  .leadBody {
    padding: 20px;
  }
  .h1 {
    font-size: 28px;
  }
}
</style>
