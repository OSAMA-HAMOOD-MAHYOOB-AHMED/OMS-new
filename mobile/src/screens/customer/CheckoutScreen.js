import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { api } from '../../api/client'
import { useApi } from '../../api/useApi'
import { Button, Card, Divider, ErrorBox, Input, Row, Screen, SectionTitle } from '../../components/ui'
import { useCart } from '../../context/CartContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import { addressLine, deliveryFee, useDelivery } from '../../api/delivery'
import { productName, useI18n } from '../../i18n'
import { colors, fonts, radius } from '../../theme'
import { formatApiError } from '../../utils/apiError'
import { detectCardBrand, digitsOnly, formatCardNumber, formatExpiry, validateCardForm } from '../../utils/validation'
import { tp } from '../../i18n'

const METHODS = [
  { key: 'Cash', title: 'Cash on Delivery', subtitle: 'Pay when your order arrives', icon: 'cash-outline' },
  // No payment gateway yet: the server only accepts published test cards.
  { key: 'CreditCard', title: 'Credit / Debit Card', subtitle: 'Test mode, no money is charged', icon: 'card-outline' },
]

export default function CheckoutScreen({ navigation }) {
  const { items, total, clear } = useCart()
  const { format } = useCurrency()
  const { lang } = useI18n()
  const cfg = useDelivery()
  // Saved addresses reload when coming back from "Add address".
  const { data: addresses } = useApi('/api/addresses', { initial: [] })
  const [shipMethod, setShipMethod] = useState('delivery')
  const [addressId, setAddressId] = useState(null)
  useEffect(() => {
    const list = addresses || []
    if (list.length && !list.some((a) => a.addressId === addressId)) {
      setAddressId((list.find((a) => a.isDefault) || list[0]).addressId)
    }
  }, [addresses, addressId])
  const chosen = (addresses || []).find((a) => a.addressId === addressId)
  const [method, setMethod] = useState('Cash')
  const [card, setCard] = useState({ cardName: '', cardNumber: '', cardExpiry: '', cardCvv: '' })
  const [cardErrors, setCardErrors] = useState({})
  const [error, setError] = useState(null)
  const [placing, setPlacing] = useState(false)
  // Discount code: checked now, and again by the server when the order is placed.
  const [codeInput, setCodeInput] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [couponError, setCouponError] = useState(null)
  const [checking, setChecking] = useState(false)
  const discount = coupon ? Math.round(total * coupon.percent) / 100 : 0
  const shippingFee = shipMethod === 'delivery' && !chosen ? 0 : deliveryFee(cfg, shipMethod, chosen?.city, total - discount)
  const grandTotal = Math.max(0, total - discount) + shippingFee

  // A voucher picked on the vouchers screen is applied here.
  const { pendingCode, setPendingCode } = useShopper()
  useEffect(() => {
    if (!pendingCode || coupon) return
    setCodeInput(pendingCode)
    setPendingCode('')
    applyCoupon(pendingCode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCode])

  async function applyCoupon(given) {
    setCouponError(null)
    const code = (typeof given === 'string' ? given : codeInput).trim()
    if (!code) return
    setChecking(true)
    try {
      const res = await api.post('/api/coupons/check', { code, subtotal: total })
      setCoupon({ code: res.data.code, percent: res.data.percent })
      setCodeInput('')
    } catch (e) {
      setCouponError(formatApiError(e))
    } finally {
      setChecking(false)
    }
  }

  const brand = detectCardBrand(card.cardNumber)

  async function placeOrder() {
    setError(null)
    if (items.length === 0) {
      setError('Your cart is empty.')
      return
    }
    if (shipMethod === 'delivery' && !chosen) {
      setError('Choose a delivery address.')
      return
    }
    let paymentDetails = null
    if (method === 'CreditCard') {
      const { valid, errors } = validateCardForm(card)
      setCardErrors(errors)
      if (!valid) return
      paymentDetails = {
        creditCard: {
          cardNumber: digitsOnly(card.cardNumber),
          expiry: card.cardExpiry.trim(),
          cvv: card.cardCvv.trim(),
          cardholderName: card.cardName.trim(),
        },
        onlineBanking: null,
      }
    }

    setPlacing(true)
    try {
      const res = await api.post('/api/orders/checkout', {
        paymentMethod: method,
        items: items.map((i) => ({ productID: i.productID, quantity: i.quantity })),
        paymentDetails,
        couponCode: coupon?.code || null,
        shippingMethod: shipMethod,
        addressId: shipMethod === 'delivery' ? addressId : null,
      })
      clear()
      navigation.replace('OrderConfirmation', { order: res.data })
    } catch (e) {
      setError(formatApiError(e))
    } finally {
      setPlacing(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <SectionTitle>{tp('Delivery')}</SectionTitle>
        {(cfg?.methods || []).map((m) => {
          const active = shipMethod === m.key
          return (
            <Pressable key={m.key} onPress={() => setShipMethod(m.key)} style={[styles.method, active && styles.methodActive]}>
              <Ionicons name={m.key === 'pickup' ? 'storefront-outline' : 'car-outline'} size={24} color={active ? colors.goldText : colors.textSoft} />
              <View style={{ flex: 1, marginStart: 12 }}>
                <Text style={styles.strong}>{lang === 'ar' ? m.nameAr : m.nameEn}</Text>
                <Text style={styles.soft}>{lang === 'ar' ? m.etaAr : m.etaEn}</Text>
              </View>
              <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.ink : colors.muted} />
            </Pressable>
          )
        })}

        {shipMethod === 'delivery' ? (
          <Card>
            {(addresses || []).map((a, i) => {
              const on = a.addressId === addressId
              const fee = deliveryFee(cfg, 'delivery', a.city, total - discount)
              return (
                <Pressable key={a.addressId} onPress={() => setAddressId(a.addressId)} style={[styles.addr, i > 0 && styles.addrBorder]}>
                  <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.ink : colors.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.strong}>{a.label || a.recipient}</Text>
                    <Text style={styles.soft}>{addressLine(cfg, a, lang)}</Text>
                    <Text style={styles.soft}>{`${a.recipient} · \u200E${a.phone}`}</Text>
                  </View>
                  <Text style={styles.fee}>{fee ? format(fee) : tp('Free')}</Text>
                </Pressable>
              )
            })}
            {(addresses || []).length === 0 ? <Text style={styles.soft}>{tp('Add the address we should deliver to.')}</Text> : null}
            <Pressable onPress={() => navigation.navigate('AddressForm')} style={styles.addAddr} accessibilityRole="button">
              <Ionicons name="add-circle-outline" size={20} color={colors.goldText} />
              <Text style={styles.addAddrText}>{tp('Add a new address')}</Text>
            </Pressable>
          </Card>
        ) : null}
        {cfg && cfg.freeOver > 0 ? (
          <Text style={styles.freeNote}>
            {total - discount >= cfg.freeOver
              ? tp('Your order ships free.')
              : `${tp('Free delivery on orders over')} ${format(cfg.freeOver)}`}
          </Text>
        ) : null}

        <SectionTitle>Payment method</SectionTitle>
        {METHODS.map((m) => {
          const active = method === m.key
          return (
            <Pressable key={m.key} onPress={() => setMethod(m.key)} style={[styles.method, active && styles.methodActive]}>
              <Ionicons name={m.icon} size={24} color={active ? colors.goldText : colors.textSoft} />
              <View style={{ flex: 1, marginStart: 12 }}>
                <Text style={styles.strong}>{tp(m.title)}</Text>
                <Text style={styles.soft}>{tp(m.subtitle)}</Text>
              </View>
              <Ionicons name={active ? 'radio-button-on' : 'radio-button-off'} size={22} color={active ? colors.ink : colors.muted} />
            </Pressable>
          )
        })}

        {method === 'CreditCard' ? (
          <Card style={{ marginTop: 4 }}>
            <Text style={styles.testNote}>
              {tp('Test mode: no money is taken from your card. Use a test card such as 4242 4242 4242 4242, or pay cash.')}
            </Text>
            <Input
              label={tp('Cardholder name')}
              value={card.cardName}
              onChangeText={(v) => setCard((c) => ({ ...c, cardName: v }))}
              autoCapitalize="words"
              error={cardErrors.cardName}
            />
            <Input
              label={`${tp('Card Number')}${brand && brand !== 'Card' ? ` · ${brand}` : ''}`}
              value={card.cardNumber}
              onChangeText={(v) => setCard((c) => ({ ...c, cardNumber: formatCardNumber(v) }))}
              keyboardType="number-pad"
              ltr
              placeholder="1234 5678 9012 3456"
              maxLength={23}
              error={cardErrors.cardNumber}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Input
                style={{ flex: 1 }}
                label={tp('Expiry')}
                value={card.cardExpiry}
                onChangeText={(v) => setCard((c) => ({ ...c, cardExpiry: formatExpiry(v) }))}
                keyboardType="number-pad"
                ltr
                placeholder={tp('MM/YY')}
                maxLength={5}
                error={cardErrors.cardExpiry}
              />
              <Input
                style={{ flex: 1 }}
                label={tp('CVV')}
                value={card.cardCvv}
                onChangeText={(v) => setCard((c) => ({ ...c, cardCvv: digitsOnly(v).slice(0, 4) }))}
                keyboardType="number-pad"
                ltr
                placeholder="123"
                secure
                maxLength={4}
                error={cardErrors.cardCvv}
              />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="shield-checkmark-outline" size={16} color={colors.success} />
              <Text style={[styles.soft, { marginStart: 6, fontSize: 12 }]}>{tp('Card details are sent securely and never stored on this phone.')}</Text>
            </View>
          </Card>
        ) : null}

        <SectionTitle>Order summary</SectionTitle>
        <Card>
          {items.map((i) => (
            <Row key={i.productID} label={`${i.quantity} × ${productName(i)}`} value={format(i.price * i.quantity)} />
          ))}
          <Divider />
          <Row label={tp('Subtotal')} value={format(total)} />
          <Row label={tp('Shipping')} value={shippingFee ? format(shippingFee) : tp('Free')} />
          {coupon ? <Row label={`${tp('Discount')} (${coupon.code})`} value={`-${format(discount)}`} /> : null}
          <Row label={tp('Total')} value={format(grandTotal)} bold />

          <Divider />
          {coupon ? (
            <View style={styles.couponOn}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <Text style={styles.couponOnText}>
                {coupon.code} · {coupon.percent}% {tp('off')}
              </Text>
              <Pressable onPress={() => setCoupon(null)} hitSlop={8}>
                <Text style={styles.couponRemove}>{tp('Remove')}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.couponRow}>
              <Ionicons name="pricetag-outline" size={18} color={colors.goldText} />
              <TextInput
                value={codeInput}
                onChangeText={setCodeInput}
                placeholder={tp('Discount code')}
                placeholderTextColor={colors.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={40}
                style={styles.couponInput}
              />
              <Pressable onPress={applyCoupon} disabled={checking || !codeInput.trim()} style={[styles.couponBtn, (checking || !codeInput.trim()) && { opacity: 0.5 }]}>
                <Text style={styles.couponBtnText}>{checking ? tp('Checking…') : tp('Apply')}</Text>
              </Pressable>
            </View>
          )}
          {couponError ? <Text style={styles.couponError}>{tp(couponError)}</Text> : null}
        </Card>

        <ErrorBox message={error} />
        <Button
          title={placing ? tp('Placing order…') : `${tp('Place order')} · ${format(grandTotal)}`}
          icon="checkmark-circle"
          onPress={placeOrder}
          loading={placing}
          disabled={items.length === 0}
        />
      </Screen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  testNote: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 22, color: colors.text, backgroundColor: colors.sand, borderRadius: 10, padding: 12, marginBottom: 12 },
  strong: { fontFamily: fonts.bold, color: colors.text, fontSize: 15, textAlign: 'left' },
  soft: { fontFamily: fonts.regular, color: colors.textSoft, fontSize: 13, marginTop: 2, textAlign: 'left' },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    marginBottom: 10,
  },
  methodActive: { borderColor: colors.gold, backgroundColor: colors.sand },
  addr: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  addrBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  fee: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  addAddr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12 },
  addAddrText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.goldText },
  freeNote: { fontFamily: fonts.semibold, fontSize: 13, color: colors.success, marginBottom: 12, textAlign: 'left' },
  couponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.gold,
    backgroundColor: colors.sand,
    borderRadius: radius.sm,
    paddingStart: 12,
    padding: 4,
  },
  couponInput: { flex: 1, height: 40, fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: 'left', writingDirection: 'ltr' },
  couponBtn: { backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 14, height: 38, justifyContent: 'center' },
  couponBtnText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },
  couponOn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successSoft, borderRadius: radius.sm, padding: 10 },
  couponOnText: { flex: 1, color: colors.success, fontFamily: fonts.semibold, fontSize: 13, textAlign: 'left' },
  couponRemove: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 13 },
  couponError: { color: colors.danger, fontFamily: fonts.regular, fontSize: 13, marginTop: 6, textAlign: 'left' },
})
