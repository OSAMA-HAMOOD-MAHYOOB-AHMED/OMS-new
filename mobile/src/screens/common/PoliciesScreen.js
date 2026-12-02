import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useDelivery } from '../../api/delivery'
import { useApi } from '../../api/useApi'
import { Card, Chip, Screen } from '../../components/ui'
import { useCurrency } from '../../context/CurrencyContext'
import { tp, useI18n } from '../../i18n'
import { colors, fonts } from '../../theme'

const KINDS = [
  ['returns', 'Return and exchange policy', 'returnPolicy'],
  ['shipping', 'Shipping policy', 'shippingPolicy'],
  ['terms', 'Terms and conditions', 'terms'],
]

/** Same policies as the website: the owner's text from Store settings, or the standard text. */
export default function PoliciesScreen({ route }) {
  const { lang, textAlign } = useI18n()
  const { format } = useCurrency()
  const cfg = useDelivery()
  const { data: settings } = useApi('/api/settings', { initial: {} })
  const [kind, setKind] = useState(route.params?.kind || 'returns')
  const ar = lang === 'ar'
  const key = KINDS.find((k) => k[0] === kind)[2]
  const custom = settings ? (ar ? settings[`${key}Ar`] || settings[`${key}En`] : settings[`${key}En`] || settings[`${key}Ar`]) : ''

  const city = cfg ? (ar ? cfg.localCityAr : cfg.localCity) : ar ? 'جدة' : 'Jeddah'
  const local = cfg ? format(cfg.localFee) : ''
  const other = cfg ? format(cfg.otherFee) : ''
  const free = cfg && cfg.freeOver > 0 ? format(cfg.freeOver) : ''

  const standard = {
    returns: ar
      ? [
          ['مدة الإرجاع', ['تقدر ترجع أو تستبدل المنتج خلال 7 أيام من استلامه.', 'تطلب الإرجاع من «طلباتي» بالضغط على «إرجاع / استرداد» واختيار السبب.']],
          ['شروط الإرجاع', ['يكون المنتج بحالته الأصلية، غير مستخدم، ومع كامل ملحقاته وتغليفه.', 'المنتج التالف أو المختلف عن الطلب نستبدله أو نسترد مبلغه كاملًا، ونتحمّل نحن تكلفة الشحن.', 'في غير ذلك (مثل تغيير الرأي) يتحمّل العميل تكلفة شحن الإرجاع.']],
          ['استرداد المبلغ', ['بعد فحص المنتج نرجع المبلغ بنفس طريقة الدفع خلال 7 إلى 14 يوم عمل.', 'الطلبات المدفوعة عند الاستلام يُرجَع مبلغها بتحويل بنكي بعد التواصل معك.']],
        ]
      : [
          ['Return window', ['You can return or exchange a product within 7 days of receiving it.', 'Request a return from "My orders" by tapping "Return / refund" and choosing a reason.']],
          ['Conditions', ['The product must be in its original condition, unused, with all accessories and packaging.', 'Damaged or wrong items are replaced or fully refunded, and we pay the shipping.', 'For other reasons (such as a change of mind) the customer pays the return shipping.']],
          ['Refunds', ['After we inspect the product, we refund to the original payment method within 7–14 business days.', 'Cash-on-delivery orders are refunded by bank transfer after we contact you.']],
        ],
    shipping: ar
      ? [
          ['التوصيل', [`داخل ${city}: نفس اليوم أو اليوم التالي، والرسوم ${local}.`, `باقي مدن المملكة: من 2 إلى 5 أيام عمل، والرسوم ${other}.`, ...(free ? [`التوصيل مجاني للطلبات فوق ${free}.`] : [])]],
          ['الاستلام من المحل', ['تقدر تختار «استلام من المحل» بدون رسوم، ونبلغك أول ما يجهز طلبك.']],
          ['تتبع الطلب', ['تتابع حالة طلبك من «طلباتي» ومن الإشعارات، ونضيف رقم التتبع لما نسلّم الشحنة لشركة الشحن.']],
        ]
      : [
          ['Delivery', [`In ${city}: same or next day, ${local}.`, `Other cities in Saudi Arabia: 2–5 business days, ${other}.`, ...(free ? [`Free delivery on orders over ${free}.`] : [])]],
          ['Pickup', ['Choose "Pick up from the shop" at no charge. We will tell you when your order is ready.']],
          ['Tracking', ['Follow your order in "My orders" and in notifications. We add the tracking number when the parcel is handed to the courier.']],
        ],
    terms: ar
      ? [
          ['الطلبات والأسعار', ['الأسعار بالريال السعودي، وقد تتغيّر بدون إشعار مسبق، والسعر المعتمد هو سعر وقت الطلب.', 'الطلب يخضع لتوفر الكمية، وإذا ما توفّر منتج نتواصل معك ونسترد المبلغ.']],
          ['الإلغاء', ['تقدر تلغي طلبك قبل شحنه من «طلباتي».', 'بعد الشحن تنطبق سياسة الإرجاع والاستبدال.']],
          ['الحساب والخصوصية', ['أنت مسؤول عن سرية بيانات دخولك.', 'نستخدم بياناتك لتنفيذ الطلبات والتواصل معك فقط.']],
        ]
      : [
          ['Orders and prices', ['Prices are in Saudi riyals and may change without notice; the price at the time of ordering applies.', 'Orders depend on stock. If an item is unavailable, we contact you and refund it.']],
          ['Cancellation', ['You can cancel an order from "My orders" before it ships.', 'After shipping, the return and exchange policy applies.']],
          ['Account and privacy', ['You are responsible for keeping your sign-in details private.', 'We use your details only to fulfil orders and contact you.']],
        ],
  }[kind]

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginBottom: 8 }}>
        {KINDS.map(([k, label]) => (
          <Chip key={k} label={label} active={kind === k} onPress={() => setKind(k)} />
        ))}
      </View>
      <Card>
        {custom ? (
          <Text style={[styles.body, { textAlign }]}>{custom}</Text>
        ) : (
          standard.map(([h, items]) => (
            <View key={h} style={{ marginBottom: 12 }}>
              <Text style={[styles.h, { textAlign }]}>{h}</Text>
              {items.map((line) => (
                <Text key={line} style={[styles.body, { textAlign }]}>
                  {`• ${line}`}
                </Text>
              ))}
            </View>
          ))
        )}
      </Card>
      {settings?.crNumber ? (
        <Text style={[styles.legal, { textAlign }]}>
          {tp('Commercial registration')}: {`‎${settings.crNumber}`}
        </Text>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  h: { fontFamily: fonts.heading, fontSize: 16, color: colors.text, marginBottom: 6 },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 24, color: colors.textSoft },
  legal: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 4 },
})
