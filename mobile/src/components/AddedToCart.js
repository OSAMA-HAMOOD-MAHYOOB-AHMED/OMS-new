import { Ionicons } from '@expo/vector-icons'
import { useEffect, useRef } from 'react'
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { productName, tp } from '../i18n'
import { colors, fonts } from '../theme'
import { productImageSource } from '../utils/images'

const EASE = Easing.bezier(0.22, 1, 0.36, 1)
const SHOW_MS = 2800

/**
 * The small card that says an item went into the cart, with a way straight to the cart.
 * It sits above the tab bar and the product page's buy bar, then goes away on its own.
 */
export default function AddedToCart({ navigationRef }) {
  const { notice, dismissNotice, count } = useCart()
  const { role } = useAuth()
  const insets = useSafeAreaInsets()
  const shown = useRef(new Animated.Value(0)).current
  const timer = useRef(null)

  useEffect(() => {
    if (!notice) return undefined
    clearTimeout(timer.current)
    shown.setValue(0)
    Animated.timing(shown, { toValue: 1, duration: 220, easing: EASE, useNativeDriver: true }).start()
    AccessibilityInfo.announceForAccessibility?.(`${tp('Added to cart')}: ${notice.product?.name || ''}`)
    timer.current = setTimeout(hide, SHOW_MS)
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notice?.at])

  function hide() {
    Animated.timing(shown, { toValue: 0, duration: 160, easing: EASE, useNativeDriver: true }).start(({ finished }) => {
      if (finished) dismissNotice()
    })
  }

  function openCart() {
    clearTimeout(timer.current)
    dismissNotice()
    if (navigationRef?.isReady()) navigationRef.navigate(role ? 'CustomerHome' : 'GuestHome', { screen: 'Cart' })
  }

  if (!notice) return null
  const p = notice.product || {}
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [8, 0] })

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.wrap, { bottom: insets.bottom + 92, opacity: shown, transform: [{ translateY }] }]}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.card}>
        <Image source={productImageSource(p)} style={styles.thumb} resizeMode="cover" />
        <View style={styles.texts}>
          <View style={styles.titleRow}>
            <Ionicons name="checkmark-circle" size={16} color={colors.goldLight} />
            <Text style={styles.title} numberOfLines={1}>
              {tp('Added to cart')}
            </Text>
          </View>
          <Text style={styles.name} numberOfLines={1}>
            {notice.qty > 1 ? `⁨${productName(p)}⁩ × ${notice.qty}` : productName(p)}
          </Text>
        </View>
        <Pressable onPress={openCart} style={styles.action} hitSlop={6} accessibilityRole="button">
          <Text style={styles.actionText}>{tp('View cart')}</Text>
          {count > 0 ? <Text style={styles.count}>{`(${count})`}</Text> : null}
        </Pressable>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', start: 16, end: 16, zIndex: 50, elevation: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.night,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#2B261E',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: '#fff' },
  texts: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: '#fff', flexShrink: 1 },
  name: { fontFamily: fonts.regular, fontSize: 12, color: '#B9AD94', marginTop: 2, textAlign: 'auto' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 8 },
  actionText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.goldLight },
  count: { fontFamily: fonts.regular, fontSize: 13, color: '#B9AD94' },
})
