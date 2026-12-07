import { useFocusEffect } from '@react-navigation/native'
import { setStatusBarStyle } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useApi } from '../../api/useApi'
import { ErrorBox, Loading, Screen } from '../../components/ui'
import { ROLES, useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import FavButton from '../../components/FavButton'
import { productName, tp, useI18n } from '../../i18n'
import ProductTabs from '../../components/ProductTabs'
import ProductGallery from '../../components/ProductGallery'
import { discountPercent, isOnSale } from '../../utils/pricing'
import { Stars } from './ProductsScreen'
import { colors, fonts, radius } from '../../theme'
import { productGallerySources } from '../../utils/images'

export default function ProductDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets()
  const { productID, product: initial } = route.params || {}
  const { role } = useAuth()
  const isGuest = !role
  // Guests add to a cart saved on the phone and sign in at checkout.
  const isCustomer = role === ROLES.Customer || isGuest
  const { add, items, count } = useCart()
  const { format } = useCurrency()
  const { t, isRtl, textAlign, categoryLabel } = useI18n()
  const { data, error, loading, reload } = useApi(`/api/products/${encodeURIComponent(productID)}`, { initial })
  const [qty, setQty] = useState(1)
  const { addRecent, alertIds, toggleAlert } = useShopper()
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark')
      return () => setStatusBarStyle('light')
    }, []),
  )
  // Other options (models / colours) of this product, from the full list.
  const { data: all } = useApi('/api/products', { initial: [] })
  useEffect(() => {
    if (productID) addRecent(productID)
  }, [productID, addRecent])

  const p = data
  if (loading && !p) return <Loading />
  if (!p)
    return (
      <Screen>
        <ErrorBox message={error || t('product.notFound')} onRetry={reload} />
      </Screen>
    )

  const inCart = items.find((i) => i.productID === p.productID)?.quantity || 0
  const maxQty = Math.max(0, p.stockLevel - inCart)
  const out = p.stockLevel <= 0
  const low = !out && p.stockLevel <= 15
  const sale = isOnSale(p)

  const compat = String(p.compatible || '').split(',').map((s) => s.trim()).filter(Boolean)
  const worksWith = compat.length ? (compat.includes('*') ? tp('Works with all phones') : `${tp('Works with')}: ${compat.join('، ')}`) : ''
  const group = p.variantGroup ? (all || []).filter((x) => x.variantGroup === p.variantGroup) : []
  const models = [...new Set(group.map((x) => x.variantModel).filter(Boolean))]
  const colours = [...new Set(group.filter((x) => !p.variantModel || x.variantModel === p.variantModel).map((x) => x.variantColor).filter(Boolean))]
  function pickOption(model, colour) {
    const hit =
      group.find((x) => x.variantModel === model && x.variantColor === colour) ||
      group.find((x) => x.variantModel === model) ||
      group.find((x) => x.variantColor === colour)
    if (hit && hit.productID !== p.productID) navigation.replace('ProductDetails', { productID: hit.productID, product: hit })
  }
  const alertOn = alertIds.includes(p.productID)

  function share() {
    // The website's product page, so the link opens for anyone.
    Share.share({ message: `${productName(p)}\nhttps://alwakeel-alshamel.vercel.app/products/${encodeURIComponent(p.productID)}` }).catch(() => {})
  }

  function onAdd() {
    add(p, qty)
    setQty(1)
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: isCustomer ? 120 : 32 }}>
        <ProductGallery sources={productGallerySources(p)}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={[styles.roundBtn, { top: insets.top + 10, start: 16 }]}
            accessibilityRole="button"
            accessibilityLabel={t('product.back')}
            hitSlop={6}
          >
            <Ionicons name={isRtl ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.ink} />
          </Pressable>
          <Pressable
            onPress={share}
            style={[styles.roundBtn, { top: insets.top + 10, start: 68 }]}
            accessibilityRole="button"
            accessibilityLabel={tp('Share')}
            hitSlop={6}
          >
            <Ionicons name="share-social-outline" size={20} color={colors.ink} />
          </Pressable>
          <FavButton productID={p.productID} size={21} style={[styles.favBtn, { top: insets.top + 10, end: isCustomer ? 68 : 16 }]} />
          {isCustomer ? (
            <CartButton
              count={count}
              style={{ top: insets.top + 10, end: 16 }}
              onPress={() => navigation.navigate(isGuest ? 'GuestHome' : 'CustomerHome', { screen: 'Cart' })}
            />
          ) : null}
          {sale ? (
            <View style={styles.saleBadge} pointerEvents="none">
              <Text style={styles.saleText}>{`\u200E-${discountPercent(p)}%`}</Text>
            </View>
          ) : null}
        </ProductGallery>

        <View style={styles.sheet}>
          <View style={styles.metaRow}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>{categoryLabel(p.category)}</Text>
            </View>
            <View style={styles.stockRow}>
              <View style={[styles.dot, (out || low) && { backgroundColor: colors.danger }]} />
              <Text style={[styles.stockText, (out || low) && { color: colors.danger }]}>
                {out ? t('common.outOfStock') : low ? t('common.onlyLeft', { n: p.stockLevel }) : t('common.available', { n: p.stockLevel })}
              </Text>
            </View>
          </View>

          <Text style={[styles.name, { textAlign }]}>{productName(p)}</Text>
          {p.reviewCount || p.soldCount > 0 ? (
            <View style={{ marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {p.reviewCount ? <Stars rating={p.rating} count={p.reviewCount} size={14} /> : null}
              {p.soldCount > 0 ? <Text style={styles.sold}>{t('common.sold', { n: p.soldCount })}</Text> : null}
            </View>
          ) : null}
          {!isCustomer ? <Text style={[styles.priceBig, { textAlign }]}>{format(p.price)}</Text> : null}
          {sale ? (
            <View style={styles.saveRow}>
              <Text style={styles.wasBig}>{format(p.compareAtPrice)}</Text>
              <View style={styles.savePill}>
                <Text style={styles.saveText}>
                  {tp('You save')} {format(p.compareAtPrice - p.price)}
                </Text>
              </View>
            </View>
          ) : null}

          {worksWith ? (
            <View style={styles.worksRow}>
              <Ionicons name="phone-portrait-outline" size={16} color={colors.goldText} />
              <Text style={styles.worksText}>{worksWith}</Text>
            </View>
          ) : null}

          {models.length > 1 ? (
            <View style={{ marginTop: 14 }}>
              <Text style={[styles.optLabel, { textAlign }]}>{tp('Phone model')}</Text>
              <View style={styles.optRow}>
                {models.map((m) => (
                  <Pressable key={m} onPress={() => pickOption(m, p.variantColor)} style={[styles.opt, m === p.variantModel && styles.optOn]}>
                    <Text style={[styles.optText, m === p.variantModel && { fontFamily: fonts.bold }]}>{m}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {colours.length > 1 ? (
            <View style={{ marginTop: 12 }}>
              <Text style={[styles.optLabel, { textAlign }]}>{tp('Colour')}</Text>
              <View style={styles.optRow}>
                {colours.map((c) => (
                  <Pressable key={c} onPress={() => pickOption(p.variantModel, c)} style={[styles.opt, c === p.variantColor && styles.optOn]}>
                    <Text style={[styles.optText, c === p.variantColor && { fontFamily: fonts.bold }]}>{tp(c)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {isCustomer && !isGuest && out ? (
            <Pressable onPress={() => toggleAlert(p.productID)} style={[styles.alertBtn, alertOn && styles.alertOn]} accessibilityRole="button">
              <Ionicons name={alertOn ? 'checkmark-circle' : 'notifications-outline'} size={19} color={alertOn ? colors.goldText : colors.ink} />
              <Text style={[styles.alertText, alertOn && { color: colors.goldText }]}>
                {alertOn ? tp("We'll let you know when it's back") : tp('Notify me when available')}
              </Text>
            </Pressable>
          ) : null}

          <ProductTabs product={p} onChanged={reload} />

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Ionicons name="cash-outline" size={20} color={colors.goldText} />
              <Text style={styles.infoText}>{t('product.cod')}</Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="car-outline" size={20} color={colors.goldText} />
              <Text style={styles.infoText}>
                {tp('Fast delivery in the shop city, or pick up from the shop')}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="return-down-back-outline" size={20} color={colors.goldText} />
              <Text style={styles.infoText}>{tp('Return within 7 days of delivery')}</Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="pricetag-outline" size={20} color={colors.goldText} />
              <Text style={styles.infoText}>
                {t('product.sku')}: {p.productID}
              </Text>
            </View>
          </View>

          {isCustomer && inCart > 0 ? (
            <Text style={[styles.inCart, { textAlign }]}>{t('product.inCart', { n: inCart })}</Text>
          ) : null}
        </View>
      </ScrollView>

      {isCustomer ? (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
          <View>
            <Text style={styles.priceLabel}>{t('product.price')}</Text>
            <Text style={styles.price}>{format(p.price)}</Text>
          </View>
          {!out ? (
            <View style={styles.stepper}>
              <Pressable
                onPress={() => setQty((q) => Math.max(1, q - 1))}
                style={styles.stepBtn}
                accessibilityLabel={t('product.decrease')}
                hitSlop={4}
              >
                <Ionicons name="remove" size={18} color={colors.text} />
              </Pressable>
              <Text style={styles.qty}>{qty}</Text>
              <Pressable
                onPress={() => setQty((q) => Math.min(maxQty || 1, q + 1))}
                style={styles.stepBtn}
                accessibilityLabel={t('product.increase')}
                hitSlop={4}
              >
                <Ionicons name="add" size={18} color={colors.text} />
              </Pressable>
            </View>
          ) : null}
          <Pressable
            onPress={onAdd}
            disabled={out || maxQty <= 0}
            style={({ pressed }) => [styles.addBtn, (out || maxQty <= 0) && { backgroundColor: colors.border }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <Ionicons name="cart-outline" size={19} color={colors.ink} />
            <Text style={styles.addText} numberOfLines={1}>
              {out ? t('common.outOfStock') : t('common.addToCart')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

// The cart at the top of the product page. Its count gives a short nudge each time something is added.
function CartButton({ count, style, onPress }) {
  const scale = useRef(new Animated.Value(1)).current
  const last = useRef(count)
  useEffect(() => {
    if (count > last.current) {
      const ease = Easing.bezier(0.22, 1, 0.36, 1)
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.25, duration: 120, easing: ease, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 180, easing: ease, useNativeDriver: true }),
      ]).start()
    }
    last.current = count
  }, [count, scale])
  return (
    <Pressable
      onPress={onPress}
      style={[styles.roundBtn, style]}
      accessibilityRole="button"
      accessibilityLabel={`${tp('View cart')} (${count})`}
      hitSlop={6}
    >
      <Ionicons name="cart-outline" size={21} color={colors.ink} />
      {count > 0 ? (
        <Animated.View style={[styles.cartBadge, { transform: [{ scale }] }]}>
          <Text style={styles.cartBadgeText}>{count > 99 ? '99+' : count}</Text>
        </Animated.View>
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cartBadge: {
    position: 'absolute',
    top: -2,
    end: -2,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: { color: colors.goldLight, fontFamily: fonts.semibold, fontSize: 10, lineHeight: 13 },
  hero: { height: 340, backgroundColor: '#fff' },
  worksRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  worksText: { fontFamily: fonts.regular, fontSize: 13, color: colors.text, flexShrink: 1 },
  optLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, marginBottom: 8 },
  optRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { minHeight: 38, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center', backgroundColor: '#fff' },
  optOn: { borderWidth: 2, borderColor: colors.ink },
  optText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  alertBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.ink, marginTop: 16 },
  alertOn: { borderColor: colors.gold, backgroundColor: colors.sand },
  alertText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.ink },
  favBtn: { position: 'absolute', width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(250,248,244,0.95)' },
  sold: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  saleBadge: {
    position: 'absolute',
    bottom: 44,
    start: 16,
    backgroundColor: colors.danger,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  saleText: { color: '#fff', fontFamily: fonts.bold, fontSize: 13 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  wasBig: { fontFamily: fonts.regular, fontSize: 15, color: colors.muted, textDecorationLine: 'line-through' },
  savePill: { backgroundColor: colors.dangerSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  saveText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 12 },
  heroImg: { width: '100%', height: '100%' },
  roundBtn: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(250,248,244,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheet: {
    marginTop: -24,
    backgroundColor: colors.bg,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  chip: { backgroundColor: colors.sand, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  chipText: { color: colors.goldText, fontSize: 12, fontFamily: fonts.semibold },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  stockText: { color: colors.success, fontSize: 13, fontFamily: fonts.medium },
  name: { fontSize: 22, lineHeight: 34, fontFamily: fonts.headingHeavy, color: colors.text, marginTop: 12 },
  priceBig: { fontSize: 26, fontFamily: fonts.headingHeavy, color: colors.text, marginTop: 6 },
  h2: { fontSize: 15, fontFamily: fonts.semibold, color: colors.text, marginBottom: 4 },
  desc: { fontSize: 14, lineHeight: 24, fontFamily: fonts.regular, color: '#3A352D' },
  infoBox: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 14,
    gap: 12,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  infoText: { fontSize: 13, fontFamily: fonts.regular, color: colors.text, flexShrink: 1 },
  inCart: { marginTop: 12, color: colors.textSoft, fontFamily: fonts.regular },
  linkBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  linkText: { color: colors.goldText, fontFamily: fonts.semibold, fontSize: 14, textDecorationLine: 'underline' },
  bottomBar: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  priceLabel: { fontSize: 11, fontFamily: fonts.regular, color: colors.textSoft },
  price: { fontSize: 20, fontFamily: fonts.headingHeavy, color: colors.text },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    height: 46,
  },
  stepBtn: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 20, textAlign: 'center', fontSize: 15, fontFamily: fonts.semibold, color: colors.text },
  addBtn: {
    flex: 1,
    height: 50,
    borderRadius: radius.sm,
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
  addText: { color: colors.ink, fontFamily: fonts.bold, fontSize: 14, flexShrink: 1 },
})
