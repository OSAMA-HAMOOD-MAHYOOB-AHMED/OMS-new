import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { api } from '../../api/client'
import { useApi } from '../../api/useApi'
import { Button, Card, Chip, Divider, Empty, ErrorBox, InfoBox, Loading, Row, Screen, StatusBadge } from '../../components/ui'
import { useCart } from '../../context/CartContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import { productName, useI18n } from '../../i18n'
import { colors, fonts, radius } from '../../theme'
import { formatApiError } from '../../utils/apiError'
import { formatDate, isPickupOrder, paymentMethodLabel } from '../../utils/format'
import { tp } from '../../i18n'

// Order lifecycle shown as a progress tracker.
const STEPS = ['Placed', 'Processing', 'Shipped', 'Delivered']

// Tabs like the big marketplaces, and which statuses each one shows.
const TABS = [
  ['all', 'All', null],
  ['toShip', 'To ship', ['Placed', 'Processing']],
  ['toReceive', 'To receive', ['Shipped']],
  ['completed', 'Completed', ['Delivered']],
  ['returns', 'Returns', ['Return requested', 'Returned']],
  ['cancelled', 'Cancelled', ['Cancelled']],
]

const CANCEL_REASONS = ['I changed my mind', 'I found a better price', 'I ordered the wrong item', 'Delivery takes too long', 'Other']
const RETURN_REASONS = [
  'The item is damaged or not working',
  'I received the wrong item',
  'The item is different from the description',
  'It does not fit my phone',
  'Other',
]

function stepIndex(status) {
  const s = String(status || '').toLowerCase()
  if (s.includes('deliver') || s.includes('complete') || s.startsWith('return')) return 4
  if (s.includes('ship')) return 2
  if (s.includes('process')) return 1
  return 0
}

function Tracker({ status, pickup = false }) {
  const { t, statusLabel } = useI18n()
  if (String(status || '').toLowerCase().includes('cancel')) {
    return <Text style={styles.cancelled}>{t('orders.cancelled')}</Text>
  }
  const at = stepIndex(status)
  return (
    <View style={styles.tracker}>
      {STEPS.map((s, i) => {
        const done = at > i
        const current = at === i
        return (
          <View key={s} style={styles.step}>
            {i < STEPS.length - 1 ? <View style={[styles.line, done && { backgroundColor: colors.ink }]} /> : null}
            <View
              style={[
                styles.dot,
                done && { backgroundColor: colors.ink, borderColor: colors.ink },
                current && { backgroundColor: colors.gold, borderColor: colors.gold },
              ]}
            >
              {done ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
            </View>
            <Text style={[styles.stepLabel, (done || current) && { color: colors.text, fontFamily: fonts.semibold }]} numberOfLines={1}>
              {statusLabel(s, pickup)}
            </Text>
          </View>
        )
      })}
    </View>
  )
}

export default function MyOrdersScreen({ navigation }) {
  const { data, error, loading, refreshing, refresh, reload } = useApi('/api/orders/mine', { initial: [] })
  const { format } = useCurrency()
  const { t, statusLabel, textAlign, inputAlign } = useI18n()
  const { add } = useCart()
  const { loadNotifications } = useShopper()
  const [open, setOpen] = useState(null)
  const [tab, setTab] = useState('all')
  const [dialog, setDialog] = useState(null)
  const [notice, setNotice] = useState(null)

  if (loading) return <Loading label={t('orders.loading')} />

  const all = data || []
  const want = TABS.find(([k]) => k === tab)?.[2]
  const orders = want ? all.filter((o) => want.includes(o.orderStatus)) : all

  function reorder(o) {
    for (const it of o.items || []) {
      const price = it.quantity > 0 ? it.subtotal / it.quantity : 0
      add({ productID: it.productID, name: it.name, nameAr: it.nameAr, price, stockLevel: 999, imageUrl: it.imageUrl }, it.quantity, { quiet: true })
    }
    navigation.navigate('Cart')
  }

  const reasons = dialog?.kind === 'cancel' ? CANCEL_REASONS : RETURN_REASONS
  const reasonText = dialog ? (dialog.choice === 'Other' ? dialog.other.trim() : dialog.choice) : ''

  async function submit() {
    if (!dialog || !reasonText) return
    setDialog((d) => ({ ...d, busy: true, error: null }))
    try {
      await api.post(`/api/orders/${encodeURIComponent(dialog.order.orderID)}/${dialog.kind}`, { reason: reasonText })
      const kind = dialog.kind
      setDialog(null)
      setNotice(kind === 'cancel' ? 'Your order was cancelled.' : 'Your return request was sent.')
      setTab(kind === 'cancel' ? 'cancelled' : 'returns')
      reload()
      loadNotifications()
    } catch (e) {
      setDialog((d) => (d ? { ...d, busy: false, error: formatApiError(e) } : d))
    }
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ErrorBox message={error} onRetry={reload} />
      {all.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {TABS.map(([key, label, statuses]) => {
            const n = statuses ? all.filter((o) => statuses.includes(o.orderStatus)).length : 0
            const text = key === 'cancelled' ? statusLabel('Cancelled') : tp(label)
            return <Chip key={key} label={n ? `${text} (${n})` : text} active={tab === key} onPress={() => setTab(key)} />
          })}
        </ScrollView>
      ) : null}
      <InfoBox tone="success" message={notice} />

      {orders.length === 0 && !error ? (
        <Empty
          icon="receipt-outline"
          title={tab === 'all' ? t('orders.empty') : t('orders.emptyFilter')}
          message={tab === 'all' ? t('orders.emptyHint') : undefined}
          action={tab === 'all' ? <Button title={t('orders.startShopping')} onPress={() => navigation.navigate('Shop')} /> : null}
        />
      ) : null}

      {orders.map((o) => {
        const expanded = open === o.orderID
        const n = o.items?.length || 0
        const isReturn = String(o.orderStatus).startsWith('Return')
        return (
          <Card key={o.orderID}>
            <Pressable onPress={() => setOpen(expanded ? null : o.orderID)} accessibilityRole="button">
              <View style={styles.head}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.id, { textAlign }]} numberOfLines={1} ellipsizeMode="middle">
                    #{o.orderID}
                  </Text>
                  <Text style={[styles.soft, { textAlign }]}>{formatDate(o.orderDate, true)}</Text>
                </View>
                <StatusBadge status={o.orderStatus} pickup={isPickupOrder(o)} />
              </View>
              <View style={[styles.head, { marginTop: 8 }]}>
                <Text style={styles.soft}>
                  {n === 1 ? t('orders.oneItem') : t('orders.items', { n })} · {tp(paymentMethodLabel(o.paymentMethod))}
                </Text>
                <Text style={styles.total}>{format(o.totalPrice)}</Text>
              </View>
              <Tracker status={o.orderStatus} pickup={isPickupOrder(o)} />
              {isReturn ? (
                <Text style={[styles.returnNote, { textAlign }]}>
                  {o.orderStatus === 'Returned'
                    ? tp('This order was returned.')
                    : tp('We received your return request and will contact you to arrange it.')}
                </Text>
              ) : null}
              {o.cancelReason && o.orderStatus === 'Cancelled' ? (
                <Text style={[styles.reason, { textAlign }]}>
                  {tp('Reason')}: {tp(o.cancelReason)}
                </Text>
              ) : null}
              {o.returnReason && isReturn ? (
                <Text style={[styles.reason, { textAlign }]}>
                  {tp('Reason')}: {tp(o.returnReason)}
                </Text>
              ) : null}
            </Pressable>

            {expanded ? (
              <View>
                <Divider />
                {(o.items || []).map((it) => (
                  <Row key={it.productID} label={`${it.quantity} × ${productName(it)}`} value={format(it.subtotal)} />
                ))}
                <Divider />
                <Row label={isPickupOrder(o) ? tp('Receive by') : t('orders.shipping')} value={`${tp(o.shippingService || 'Standard delivery')} — ${o.shippingCost > 0 ? format(o.shippingCost) : tp('Free')}`} />
                {o.shippingAddress ? <Text style={[styles.soft, { textAlign, marginVertical: 4 }]}>{o.shippingAddress}</Text> : null}
                {o.shippingTrackingNumber ? (
                  <Row label={t('orders.tracking')} value={`${o.shippingCarrier ? `${tp(o.shippingCarrier)} ` : ''}${o.shippingTrackingNumber}`} />
                ) : null}
                {o.paymentStatus ? <Row label={t('orders.paymentStatus')} value={o.paymentStatus} /> : null}
                {!o.invoiceAvailable && o.orderStatus !== 'Cancelled' ? (
                  <Text style={[styles.soft, { textAlign, marginTop: 8 }]}>{tp(isPickupOrder(o) ? 'Invoice available after pickup' : 'Invoice available after delivery')}</Text>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                  {o.invoiceAvailable ? (
                    <Button
                      title={t('orders.invoice')}
                      icon="document-text-outline"
                      variant="secondary"
                      small
                      style={{ flex: 1 }}
                      onPress={() => navigation.navigate('Invoice', { orderID: o.orderID })}
                    />
                  ) : null}
                  <Button title={tp('Buy again')} icon="cart-outline" small style={{ flex: 1 }} onPress={() => reorder(o)} />
                </View>
                {o.canCancel || o.canReturn ? (
                  <Pressable
                    onPress={() => {
                      setNotice(null)
                      setDialog({ kind: o.canCancel ? 'cancel' : 'return', order: o, choice: '', other: '', busy: false, error: null })
                    }}
                    style={styles.secondaryAction}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={o.canCancel ? 'close-circle-outline' : 'return-down-back-outline'}
                      size={18}
                      color={o.canCancel ? colors.danger : colors.goldText}
                    />
                    <Text style={[styles.secondaryText, o.canCancel && { color: colors.danger }]}>
                      {o.canCancel ? tp('Cancel order') : tp('Return / refund')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <Text style={[styles.soft, { textAlign: 'center', marginTop: 10, fontSize: 12 }]}>{t('orders.tapDetails')}</Text>
            )}
          </Card>
        )
      })}

      <Modal visible={!!dialog} transparent animationType="fade" onRequestClose={() => setDialog(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDialog(null)} />
          {dialog ? (
            <View style={styles.sheet}>
              <Text style={[styles.sheetTitle, { textAlign }]}>
                {dialog.kind === 'cancel' ? tp('Cancel this order?') : tp('Return this order')}
              </Text>
              <Text style={[styles.sheetText, { textAlign }]}>
                {dialog.kind === 'cancel'
                  ? tp('The items go back on sale. If you paid by card, the store will contact you about the refund.')
                  : tp('Tell us what went wrong. Returns are accepted within 7 days of delivery; we will contact you to arrange it.')}
              </Text>
              <ScrollView style={{ maxHeight: 330 }} keyboardShouldPersistTaps="handled">
                {reasons.map((r) => {
                  const on = dialog.choice === r
                  return (
                    <Pressable
                      key={r}
                      onPress={() => setDialog((d) => ({ ...d, choice: r }))}
                      style={[styles.reasonRow, on && styles.reasonOn]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                    >
                      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.ink : colors.muted} />
                      <Text style={[styles.reasonText, { textAlign }]}>{tp(r)}</Text>
                    </Pressable>
                  )
                })}
                {dialog.choice === 'Other' ? (
                  <TextInput
                    value={dialog.other}
                    onChangeText={(other) => setDialog((d) => ({ ...d, other }))}
                    placeholder={tp('Write the reason')}
                    placeholderTextColor={colors.muted}
                    multiline
                    maxLength={500}
                    style={[styles.otherInput, { textAlign: inputAlign }]}
                  />
                ) : null}
              </ScrollView>
              <ErrorBox message={dialog.error} />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                <Button
                  title={dialog.kind === 'cancel' ? tp('Keep my order') : tp('Close')}
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() => setDialog(null)}
                />
                <Button
                  title={dialog.kind === 'cancel' ? tp('Cancel order') : tp('Request return')}
                  variant="danger"
                  style={{ flex: 1 }}
                  loading={dialog.busy}
                  disabled={!reasonText}
                  onPress={submit}
                />
              </View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  id: { fontFamily: fonts.bold, color: colors.text, fontSize: 15 },
  soft: { color: colors.textSoft, fontSize: 13, fontFamily: fonts.regular },
  total: { fontFamily: fonts.headingHeavy, color: colors.text, fontSize: 17 },
  cancelled: { color: colors.danger, fontFamily: fonts.semibold, marginTop: 10 },
  returnNote: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#FFF7ED',
    color: '#9A3412',
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 20,
  },
  reason: { marginTop: 6, color: colors.textSoft, fontFamily: fonts.regular, fontSize: 12 },
  tracker: { flexDirection: 'row', marginTop: 16 },
  step: { flex: 1, alignItems: 'center' },
  line: {
    position: 'absolute',
    top: 10,
    start: '50%',
    width: '100%',
    height: 2,
    backgroundColor: colors.borderStrong,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: { fontSize: 11, color: colors.muted, marginTop: 5, fontFamily: fonts.regular },
  secondaryAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12, paddingVertical: 6 },
  secondaryText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.goldText },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,20,20,0.55)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 28,
    gap: 10,
  },
  sheetTitle: { fontFamily: fonts.heading, fontSize: 19, color: colors.text },
  sheetText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSoft },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  reasonOn: { borderColor: colors.gold, backgroundColor: '#FFFAF0' },
  reasonText: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text },
  otherInput: {
    minHeight: 76,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    padding: 10,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.text,
    textAlignVertical: 'top',
  },
})
