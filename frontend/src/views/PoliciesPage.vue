<template>
  <section class="page">
    <nav class="tabs" :aria-label="tp('Store policies')">
      <RouterLink v-for="k in kinds" :key="k" :to="{ name: 'policy', params: { kind: k } }" class="tab" :class="{ on: kind === k }">
        {{ titleFor(k) }}
      </RouterLink>
    </nav>

    <article class="card m-nolift">
      <h1 class="h1">{{ titleFor(kind) }}</h1>
      <div v-if="custom" class="custom" dir="auto">{{ custom }}</div>
      <template v-else>
        <section v-for="(block, i) in standard" :key="i" class="block">
          <h2 class="h2">{{ block.h }}</h2>
          <ul>
            <li v-for="(line, j) in block.items" :key="j">{{ line }}</li>
          </ul>
        </section>
      </template>
      <p class="contact">
        {{ tp('Questions? We are happy to help.') }}
        <RouterLink :to="{ name: 'contact' }">{{ tp('Contact us') }}</RouterLink>
      </p>
    </article>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from '../i18n'
import { loadSettings, settings } from '../stores/settings'
import { delivery, loadDelivery } from '../stores/delivery'
import { useCurrency } from '../composables/useCurrency'

const { tp, locale } = useI18n()
const { format } = useCurrency()
const route = useRoute()
loadSettings()
loadDelivery()

const kinds = ['returns', 'shipping', 'terms']
const kind = computed(() => (kinds.includes(route.params.kind) ? route.params.kind : 'returns'))
const KEYS = { returns: 'returnPolicy', shipping: 'shippingPolicy', terms: 'terms' }

function titleFor(k) {
  return { returns: tp('Return and exchange policy'), shipping: tp('Shipping policy'), terms: tp('Terms and conditions') }[k]
}

// The owner's own text (Store settings) replaces the standard text.
const custom = computed(() => {
  const base = KEYS[kind.value]
  const ar = settings.value[`${base}Ar`]
  const en = settings.value[`${base}En`]
  return locale.value === 'ar' ? ar || en : en || ar
})

const standard = computed(() => {
  const ar = locale.value === 'ar'
  const d = delivery.value
  const city = d ? (ar ? d.localCityAr : d.localCity) : ar ? 'جدة' : 'Jeddah'
  const local = d ? format(d.localFee) : ''
  const other = d ? format(d.otherFee) : ''
  const free = d && d.freeOver > 0 ? format(d.freeOver) : ''
  if (kind.value === 'returns')
    return ar
      ? [
          { h: 'مدة الإرجاع', items: ['تقدر ترجع أو تستبدل المنتج خلال 7 أيام من استلامه.', 'تطلب الإرجاع من «طلباتي» بالضغط على «إرجاع / استرداد» واختيار السبب.'] },
          { h: 'شروط الإرجاع', items: ['يكون المنتج بحالته الأصلية، غير مستخدم، ومع كامل ملحقاته وتغليفه.', 'المنتج التالف أو المختلف عن الطلب نستبدله أو نسترد مبلغه كاملًا، ونتحمّل نحن تكلفة الشحن.', 'في غير ذلك (مثل تغيير الرأي) يتحمّل العميل تكلفة شحن الإرجاع.'] },
          { h: 'استرداد المبلغ', items: ['بعد فحص المنتج نرجع المبلغ بنفس طريقة الدفع خلال 7 إلى 14 يوم عمل.', 'الطلبات المدفوعة عند الاستلام يُرجَع مبلغها بتحويل بنكي بعد التواصل معك.'] },
        ]
      : [
          { h: 'Return window', items: ['You can return or exchange a product within 7 days of receiving it.', 'Request a return from "My orders" by tapping "Return / refund" and choosing a reason.'] },
          { h: 'Conditions', items: ['The product must be in its original condition, unused, with all accessories and packaging.', 'Damaged or wrong items are replaced or fully refunded, and we pay the shipping.', 'For other reasons (such as a change of mind) the customer pays the return shipping.'] },
          { h: 'Refunds', items: ['After we inspect the product, we refund to the original payment method within 7–14 business days.', 'Cash-on-delivery orders are refunded by bank transfer after we contact you.'] },
        ]
  if (kind.value === 'shipping')
    return ar
      ? [
          { h: 'التوصيل', items: [`داخل ${city}: نفس اليوم أو اليوم التالي، والرسوم ${local}.`, `باقي مدن المملكة: من 2 إلى 5 أيام عمل، والرسوم ${other}.`, ...(free ? [`التوصيل مجاني للطلبات فوق ${free}.`] : [])] },
          { h: 'الاستلام من المحل', items: ['تقدر تختار «استلام من المحل» بدون رسوم، ونبلغك أول ما يجهز طلبك.'] },
          { h: 'تتبع الطلب', items: ['تتابع حالة طلبك من «طلباتي» ومن الإشعارات، ونضيف رقم التتبع لما نسلّم الشحنة لشركة الشحن.', 'قد يتواصل معك المندوب قبل التوصيل، فتأكد إن رقم جوالك صحيح في العنوان.'] },
        ]
      : [
          { h: 'Delivery', items: [`In ${city}: same or next day, ${local}.`, `Other cities in Saudi Arabia: 2–5 business days, ${other}.`, ...(free ? [`Free delivery on orders over ${free}.`] : [])] },
          { h: 'Pickup', items: ['Choose "Pick up from the shop" at no charge. We will tell you when your order is ready.'] },
          { h: 'Tracking', items: ['Follow your order in "My orders" and in notifications. We add the tracking number when the parcel is handed to the courier.', 'The driver may call before delivery, so keep the phone number in your address up to date.'] },
        ]
  return ar
    ? [
        { h: 'الطلبات والأسعار', items: ['الأسعار بالريال السعودي، وقد تتغيّر بدون إشعار مسبق، والسعر المعتمد هو سعر وقت الطلب.', 'الطلب يخضع لتوفر الكمية، وإذا ما توفّر منتج نتواصل معك ونسترد المبلغ.'] },
        { h: 'الإلغاء', items: ['تقدر تلغي طلبك قبل شحنه من «طلباتي».', 'بعد الشحن تنطبق سياسة الإرجاع والاستبدال.'] },
        { h: 'الحساب والخصوصية', items: ['أنت مسؤول عن سرية بيانات دخولك.', 'نستخدم بياناتك لتنفيذ الطلبات والتواصل معك فقط، كما في سياسة الخصوصية.'] },
      ]
    : [
        { h: 'Orders and prices', items: ['Prices are in Saudi riyals and may change without notice; the price at the time of ordering applies.', 'Orders depend on stock. If an item is unavailable, we contact you and refund it.'] },
        { h: 'Cancellation', items: ['You can cancel an order from "My orders" before it ships.', 'After shipping, the return and exchange policy applies.'] },
        { h: 'Account and privacy', items: ['You are responsible for keeping your sign-in details private.', 'We use your details only to fulfil orders and contact you, as described in the privacy policy.'] },
      ]
})
</script>

<style scoped>
.page {
  display: grid;
  gap: 16px;
  max-width: 860px;
  width: 100%;
  margin: 0 auto;
}
/* The three policies as tabs: words on a line, the open one underlined in gold. */
.tabs {
  display: flex;
  gap: 4px 24px;
  flex-wrap: wrap;
}
.tab {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--muted);
  text-decoration: none;
  font-weight: 600;
  font-size: 15px;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.tab:hover {
  color: var(--ink);
}
.tab.on {
  color: var(--ink);
  border-bottom-color: var(--gold);
}
.card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 24px;
}
.h1 {
  margin: 0 0 12px;
  font-size: 28px;
  font-weight: 600;
}
.h2 {
  margin: 18px 0 6px;
  font-size: 18px;
}
ul {
  margin: 0;
  padding-inline-start: 20px;
  line-height: 1.9;
  color: var(--text);
}
.custom {
  white-space: pre-line;
  line-height: 1.9;
  color: var(--text);
}
.contact {
  margin: 22px 0 0;
  color: var(--muted);
}
.contact a {
  color: var(--gold-text);
  font-weight: 600;
}
</style>
