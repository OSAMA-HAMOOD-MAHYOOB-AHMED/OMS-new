<template>
  <section class="book" aria-labelledby="addrTitle">
    <div class="head">
      <h2 id="addrTitle" class="title"><AppIcon name="pin" :size="20" />{{ tp('My addresses') }}</h2>
      <button type="button" class="add" @click="editing = null"><AppIcon name="plus" :size="16" />{{ tp('Add address') }}</button>
    </div>
    <p v-if="!addresses.length" class="muted">{{ tp('No saved addresses yet. Add one to check out faster.') }}</p>
    <ul v-else class="list">
      <li v-for="a in addresses" :key="a.addressId" class="item">
        <div class="text">
          <strong>{{ a.label || cityLabel(a.city) }} <span v-if="a.isDefault" class="tag">{{ tp('Default') }}</span></strong>
          <span>{{ a.recipient }} · <bdi dir="ltr">{{ a.phone }}</bdi></span>
          <span class="muted">{{ addressLine(a) }}</span>
          <a v-if="a.lat" class="map" :href="`https://www.google.com/maps?q=${a.lat},${a.lng}`" target="_blank" rel="noopener">{{ tp('View on map') }}</a>
        </div>
        <div class="actions">
          <button type="button" class="textLink" @click="editing = a">{{ tp('Edit') }}</button>
          <button type="button" class="textLink danger" @click="remove(a)">{{ tp('Delete') }}</button>
        </div>
      </li>
    </ul>
    <AddressForm v-if="editing !== undefined" :address="editing" @close="editing = undefined" @saved="saved" />
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import AddressForm from './AddressForm.vue'
import { api } from '../api/client'
import { addresses, addressLine, cityLabel, loadAddresses, loadDelivery } from '../stores/delivery'
import { useI18n } from '../i18n'

const { tp } = useI18n()
const editing = ref(undefined)

async function saved() {
  editing.value = undefined
  await loadAddresses()
}

async function remove(a) {
  if (!window.confirm(tp('Delete this address?'))) return
  await api.delete(`/api/addresses/${a.addressId}`).catch(() => {})
  await loadAddresses()
}

onMounted(() => {
  loadDelivery()
  loadAddresses()
})
</script>

<style scoped>
.book {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 18px;
  padding: 18px;
  display: grid;
  gap: 12px;
}
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}
.title :deep(.appIcon) {
  color: var(--gold-text);
}
/* The same secondary button as "Edit" on the profile page: white, a 1px line, 44px tall. */
.add {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  color: var(--text-h);
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.muted {
  color: var(--text);
  font-size: 13px;
  margin: 0;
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
  justify-content: space-between;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
}
.text {
  display: grid;
  gap: 2px;
  font-size: 14px;
}
.tag {
  font-size: 11px;
  background: var(--sand-2);
  color: var(--gold-text);
  padding: 1px 8px;
  border-radius: 999px;
}
.map {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--gold-text);
  font-size: 13px;
  font-weight: 600;
}
.actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
}
.textLink {
  min-height: 44px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  cursor: pointer;
}
.textLink.danger {
  color: var(--danger);
}
</style>
