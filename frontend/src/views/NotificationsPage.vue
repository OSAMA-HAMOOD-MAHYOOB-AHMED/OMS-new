<template>
  <section class="page">
    <header class="head">
      <div>
        <h1 class="h1">{{ tp('Notifications') }}</h1>
        <p class="sub">{{ tp('Updates about your orders.') }}</p>
      </div>
      <button v-if="unreadCount" class="ghostBtn" type="button" @click="markNotificationsRead()">
        <AppIcon name="check" :size="18" />{{ tp('Mark all as read') }}
      </button>
    </header>

    <div v-if="loading" class="muted">{{ t('common.loading') }}</div>

    <div v-else-if="!notifications.length" class="emptyBox">
      <span class="emptyIcon"><AppIcon name="bell" :size="32" /></span>
      <p>{{ tp('No notifications yet. We will let you know here when your order is updated.') }}</p>
    </div>

    <ul v-else class="list">
      <li v-for="n in notifications" :key="n.notificationId">
        <RouterLink
          class="item"
          :class="{ unread: !n.isRead }"
          :to="n.productId ? { name: 'productDetails', params: { id: n.productId } } : { name: 'customerOrders' }"
          @click="open(n)"
        >
          <span class="icon" :class="kind(n)"><AppIcon :name="iconFor(n)" :size="22" /></span>
          <span class="text">
            <span class="title">{{ locale === 'ar' ? n.titleAr : n.titleEn }}</span>
            <span class="body">{{ locale === 'ar' ? n.bodyAr : n.bodyEn }}</span>
            <span class="when">{{ timeAgo(n.createdAt) }}</span>
          </span>
          <span v-if="!n.isRead" class="dot" :aria-label="tp('Unread')" />
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import { loadNotifications, markNotificationsRead, notifications, unreadCount } from '../stores/shopper'
import { useI18n } from '../i18n'

const { t, tp, locale } = useI18n()
const loading = ref(true)

function iconFor(n) {
  const s = n.titleEn.toLowerCase()
  if (s.includes('back in stock')) return 'bell'
  if (s.includes('cancel')) return 'close'
  if (s.includes('return')) return 'refresh'
  if (s.includes('deliver')) return 'check'
  if (s.includes('way')) return 'truck'
  if (s.includes('prepar')) return 'box'
  return 'receipt'
}
function kind(n) {
  const s = n.titleEn.toLowerCase()
  if (s.includes('cancel')) return 'red'
  if (s.includes('deliver') || s.includes('completed')) return 'green'
  return 'gold'
}

function timeAgo(iso) {
  const d = new Date(iso)
  const secs = Math.max(0, (Date.now() - d.getTime()) / 1000)
  const rtf = new Intl.RelativeTimeFormat(locale.value === 'ar' ? 'ar' : 'en', { numeric: 'auto' })
  if (secs < 60) return rtf.format(0, 'second')
  if (secs < 3600) return rtf.format(-Math.floor(secs / 60), 'minute')
  if (secs < 86400) return rtf.format(-Math.floor(secs / 3600), 'hour')
  if (secs < 86400 * 7) return rtf.format(-Math.floor(secs / 86400), 'day')
  return d.toLocaleDateString(locale.value === 'ar' ? 'ar-SA-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function open(n) {
  if (!n.isRead) markNotificationsRead(n.notificationId)
}

onMounted(async () => {
  await loadNotifications()
  loading.value = false
})
</script>

<style scoped>
.page {
  display: grid;
  gap: 18px;
  max-width: 820px;
  width: 100%;
  margin: 0 auto;
}
.head {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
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
.ghostBtn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  font-weight: 600;
  cursor: pointer;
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
.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 10px;
}
.item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: #fff;
  color: var(--ink);
  text-decoration: none;
}
.item:hover {
  box-shadow: var(--shadow-sm);
}
.item.unread {
  background: #fffaf0;
  border-color: rgba(184, 145, 79, 0.35);
}
.icon {
  width: 44px;
  height: 44px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.icon.gold {
  background: rgba(184, 145, 79, 0.14);
  color: var(--gold-text);
}
.icon.green {
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
}
.icon.red {
  background: rgba(239, 68, 68, 0.12);
  color: #b91c1c;
}
.text {
  display: grid;
  gap: 3px;
  flex: 1;
  min-width: 0;
}
.title {
  font-weight: 700;
}
.body {
  color: var(--text);
  font-size: 14px;
  line-height: 1.6;
}
.when {
  color: var(--muted);
  font-size: 12px;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 5px;
  background: var(--gold);
  margin-top: 6px;
  flex-shrink: 0;
}
</style>
