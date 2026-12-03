<template>
  <section class="box" :aria-label="tp('Delivery')">
    <div class="methods" role="radiogroup" :aria-label="tp('Delivery')">
      <button
        v-for="m in methods"
        :key="m.key"
        type="button"
        role="radio"
        class="method"
        :class="{ on: method === m.key }"
        :aria-checked="method === m.key ? 'true' : 'false'"
        @click="$emit('update:method', m.key)"
      >
        <AppIcon :name="m.key === 'pickup' ? 'home' : 'truck'" :size="20" />
        <span class="mText">
          <strong>{{ locale === 'ar' ? m.nameAr : m.nameEn }}</strong>
          <small>{{ locale === 'ar' ? m.etaAr : m.etaEn }}</small>
        </span>
      </button>
    </div>

    <template v-if="method === 'delivery'">
      <div v-if="!addresses.length" class="empty">
        <p>{{ tp('Add the address we should deliver to.') }}</p>
      </div>
      <label v-for="a in addresses" :key="a.addressId" class="addr" :class="{ on: addressId === a.addressId }">
        <input type="radio" name="addr" :checked="addressId === a.addressId" @change="$emit('update:addressId', a.addressId)" />
        <span class="aText">
          <strong>{{ a.label || cityLabel(a.city) }} <span v-if="a.isDefault" class="tag">{{ tp('Default') }}</span></strong>
          <span>{{ a.recipient }} · <bdi dir="ltr">{{ a.phone }}</bdi></span>
          <span class="muted">{{ addressLine(a) }}</span>
        </span>
        <span class="fee">{{ feeText(a) }}</span>
        <button type="button" class="linkBtn" @click.prevent="edit(a)">{{ tp('Edit') }}</button>
      </label>
      <button type="button" class="addBtn" @click="edit(null)"><AppIcon name="plus" :size="16" />{{ tp('Add a new address') }}</button>
    </template>
    <p v-else-if="delivery" class="pickupNote">
      <AppIcon name="pin" :size="16" />
      {{ shopAddress || tp('Pick up from our shop in') + ' ' + (locale === 'ar' ? delivery.localCityAr : delivery.localCity) }}
    </p>

    <p v-if="delivery && delivery.freeOver > 0" class="freeNote">
      <AppIcon name="truck" :size="16" />
      <span v-if="subtotal >= delivery.freeOver">{{ tp('Your order ships free.') }}</span>
      <span v-else>{{ tp('Free delivery on orders over') }} <bdi>{{ format(delivery.freeOver) }}</bdi> — {{ tp('add') }} <bdi>{{ format(delivery.freeOver - subtotal) }}</bdi></span>
    </p>

    <AddressForm v-if="editing !== undefined" :address="editing" @close="editing = undefined" @saved="onSaved" />
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import AddressForm from './AddressForm.vue'
import { addresses, addressLine, cityLabel, delivery, deliveryFee, loadAddresses, loadDelivery } from '../stores/delivery'
import { useCurrency } from '../composables/useCurrency'
import { useI18n } from '../i18n'

const props = defineProps({
  method: { type: String, default: 'delivery' },
  addressId: { type: Number, default: null },
  subtotal: { type: Number, default: 0 },
})
const emit = defineEmits(['update:method', 'update:addressId'])
const { tp, locale } = useI18n()
const { format } = useCurrency()
const editing = ref(undefined)

const methods = computed(() => delivery.value?.methods || [])
const shopAddress = computed(() => (locale.value === 'ar' ? delivery.value?.shopAddressAr || delivery.value?.shopAddressEn : delivery.value?.shopAddressEn || delivery.value?.shopAddressAr))

function feeText(a) {
  const fee = deliveryFee('delivery', a.city, props.subtotal)
  return fee ? format(fee) : tp('Free')
}

function edit(a) {
  editing.value = a
}

async function onSaved(saved) {
  editing.value = undefined
  await loadAddresses()
  if (saved?.addressId) emit('update:addressId', saved.addressId)
}

onMounted(async () => {
  await Promise.all([loadDelivery(), loadAddresses()])
  if (!props.addressId && addresses.value.length) {
    const def = addresses.value.find((a) => a.isDefault) || addresses.value[0]
    emit('update:addressId', def.addressId)
  }
})
</script>

<style scoped>
.box {
  display: grid;
  gap: 10px;
}
.methods {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
  gap: 8px;
}
.method {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  text-align: start;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: #fff;
  cursor: pointer;
  color: var(--ink);
}
.method.on {
  border: 2px solid var(--ink);
  padding: 11px;
  background: var(--sand-2);
}
.mText {
  display: grid;
  gap: 2px;
}
.mText small {
  color: var(--muted);
  font-size: 12px;
  line-height: 1.5;
}
.addr {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border);
  cursor: pointer;
}
.addr.on {
  border-color: var(--gold);
  background: #fffaf0;
}
.addr input {
  margin-top: 4px;
  accent-color: var(--ink);
}
.aText {
  display: grid;
  gap: 2px;
  flex: 1;
  min-width: 0;
  font-size: 14px;
}
.muted {
  color: var(--muted);
  font-size: 13px;
}
.tag {
  font-size: 11px;
  font-weight: 600;
  background: var(--sand-2);
  color: var(--gold-text);
  padding: 1px 8px;
  border-radius: 999px;
}
.fee {
  font-weight: 700;
  font-size: 14px;
  white-space: nowrap;
}
.linkBtn {
  border: 0;
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}
.addBtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 42px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: #fff;
  font-weight: 600;
  cursor: pointer;
  color: var(--ink);
}
.empty p,
.pickupNote,
.freeNote {
  margin: 0;
  font-size: 13px;
  color: var(--text);
  display: flex;
  align-items: center;
  gap: 6px;
}
.freeNote {
  color: var(--success);
  font-weight: 600;
}
</style>
