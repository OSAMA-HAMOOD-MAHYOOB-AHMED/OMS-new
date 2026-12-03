import { Ionicons } from '@expo/vector-icons'
import { useNavigation } from '@react-navigation/native'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import SocialLinks from '../components/SocialLinks'
import { tp, useI18n } from '../i18n'
import { colors, fonts } from '../theme'
import { logo } from '../utils/images'
import { ROLES, useAuth } from './AuthContext'
import { useCart } from './CartContext'
import { useShopper } from './ShopperContext'

const MenuContext = createContext({ openMenu: () => {} })
export const useMenu = () => useContext(MenuContext)

/**
 * Side menu like the website's. The ☰ button sits at the end of the header (the left in Arabic,
 * the right in English) and the menu slides in from the side the button is on.
 */
export function MenuProvider({ children }) {
  const [open, setOpen] = useState(false)
  // 'left' or 'right' on screen; set from where the button that opened the menu is.
  const [side, setSide] = useState(null)
  const openMenu = useCallback((from) => {
    setSide(from === 'left' || from === 'right' ? from : null)
    setOpen(true)
  }, [])
  const value = useMemo(() => ({ openMenu }), [openMenu])
  return (
    <MenuContext.Provider value={value}>
      {children}
      <SideMenu open={open} side={side} onClose={() => setOpen(false)} />
    </MenuContext.Provider>
  )
}

/** The ☰ button for headers and the home screen. */
export function MenuButton({ color = '#fff', style }) {
  const { openMenu } = useMenu()
  const { width } = useWindowDimensions()
  const ref = useRef(null)
  // Open the menu on the side of the screen where this button is drawn.
  const onPress = () => {
    if (!ref.current?.measureInWindow) return openMenu()
    ref.current.measureInWindow((x, y, w) => openMenu(x + w / 2 < width / 2 ? 'left' : 'right'))
  }
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }, style]}
      accessibilityRole="button"
      accessibilityLabel={tp('Menu')}
    >
      <Ionicons name="menu" size={26} color={color} />
    </Pressable>
  )
}

// Where each menu item goes. Tab screens are reached through their parent so they open from anywhere.
function menuItems(role, t, counts) {
  const tab = (parent, screen, params) => [parent, { screen, params }]
  switch (role) {
    case ROLES.Customer:
      return [
        { icon: 'home', label: t('tabs.home'), to: tab('CustomerHome', 'Shop', { view: 'home' }) },
        { icon: 'grid', label: tp('Products'), to: tab('CustomerHome', 'Shop', { view: 'all' }) },
        { icon: 'pricetags', label: tp('Offers'), to: tab('CustomerHome', 'Shop', { view: 'offers' }) },
        { icon: 'ticket', label: tp('Vouchers'), to: ['Vouchers'] },
        { divider: true },
        { icon: 'cart', label: t('tabs.cart'), to: tab('CustomerHome', 'Cart'), badge: counts.cart },
        { icon: 'receipt', label: t('tabs.orders'), to: tab('CustomerHome', 'MyOrders') },
        { icon: 'heart', label: tp('My favourites'), to: ['Favourites'], badge: counts.favourites },
        { icon: 'notifications', label: tp('Notifications'), to: ['Notifications'], badge: counts.unread, alert: true },
        { icon: 'location', label: tp('My addresses'), to: ['Addresses'] },
        { icon: 'person', label: tp('My account'), to: tab('CustomerHome', 'Profile') },
        { divider: true },
        { icon: 'chatbubbles', label: tp('Ask our assistant'), to: ['Chat'] },
        { icon: 'call', label: tp('Contact us'), to: ['Contact'] },
        { icon: 'document-text', label: tp('Store policies'), to: ['Policies'] },
      ]
    case ROLES.Sales:
      return [
        { icon: 'stats-chart', label: t('tabs.dashboard'), to: tab('SalesHome', 'SalesDashboard') },
        { icon: 'receipt', label: t('tabs.salesOrders'), to: tab('SalesHome', 'SalesOrders') },
        { icon: 'person', label: t('tabs.profile'), to: tab('SalesHome', 'Profile') },
      ]
    case ROLES.Warehouse:
      return [
        { icon: 'grid', label: t('tabs.dashboard'), to: tab('WarehouseHome', 'WarehouseDashboard') },
        { icon: 'cube', label: t('tabs.inventory'), to: tab('WarehouseHome', 'Inventory') },
        { icon: 'pricetags', label: t('tabs.products'), to: tab('WarehouseHome', 'Catalog') },
        { icon: 'person', label: t('tabs.profile'), to: tab('WarehouseHome', 'Profile') },
      ]
    case ROLES.Admin:
      return [
        { icon: 'speedometer', label: t('tabs.dashboard'), to: tab('AdminHome', 'AdminDashboard') },
        { icon: 'pricetags', label: t('tabs.products'), to: tab('AdminHome', 'AdminProducts') },
        { icon: 'receipt', label: t('tabs.salesOrders'), to: tab('AdminHome', 'AdminOrders') },
        { icon: 'people', label: t('tabs.customers'), to: tab('AdminHome', 'AdminCustomers') },
        { icon: 'bar-chart', label: tp('Sales reports'), to: ['AdminReports'] },
        { icon: 'pricetag', label: tp('Discount codes'), to: ['AdminCoupons'] },
        { icon: 'settings', label: tp('Store settings'), to: ['AdminSettings'] },
        { icon: 'person', label: t('tabs.profile'), to: tab('AdminHome', 'Profile') },
      ]
    default:
      // Not signed in: browse the store, then sign in or create an account.
      return [
        { icon: 'home', label: t('tabs.home'), to: tab('GuestHome', 'Shop', { view: 'home' }) },
        { icon: 'grid', label: tp('Products'), to: tab('GuestHome', 'Shop', { view: 'all' }) },
        { icon: 'pricetags', label: tp('Offers'), to: tab('GuestHome', 'Shop', { view: 'offers' }) },
        { icon: 'ticket', label: tp('Vouchers'), to: ['Vouchers'] },
        { icon: 'cart', label: t('tabs.cart'), to: tab('GuestHome', 'Cart'), badge: counts.cart },
        { divider: true },
        { icon: 'log-in', label: tp('Sign in'), to: tab('GuestHome', 'Account') },
        { icon: 'person-add', label: tp('Create account'), to: ['Register'] },
        { divider: true },
        { icon: 'chatbubbles', label: tp('Ask our assistant'), to: ['Chat'] },
        { icon: 'call', label: tp('Contact us'), to: ['Contact'] },
        { icon: 'document-text', label: tp('Store policies'), to: ['Policies'] },
      ]
  }
}

function SideMenu({ open, side, onClose }) {
  const navigation = useNavigation()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { t, isRtl, lang, toggleLanguage } = useI18n()
  const { role, user, logout } = useAuth()
  const { count } = useCart()
  const { favouriteIds, unread } = useShopper()
  // Narrow panel so most of the page stays visible behind it.
  const panelWidth = Math.min(272, Math.round(width * 0.7))
  const anim = useRef(new Animated.Value(0)).current
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (open) {
      setVisible(true)
      Animated.timing(anim, { toValue: 1, duration: 220, useNativeDriver: true }).start()
    } else if (visible) {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => setVisible(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!visible) return null

  const items = menuItems(role, t, { cart: count, favourites: favouriteIds.length, unread })
  const go = (to) => {
    onClose()
    const [name, p] = to
    navigation.navigate(name, p?.params ? { ...p, params: { ...p.params, at: Date.now() } } : p)
  }
  // The end side by default: the left in Arabic, the right in English.
  const fromLeft = (side || (isRtl ? 'left' : 'right')) === 'left'
  const hidden = fromLeft ? -panelWidth : panelWidth
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [hidden, 0] })

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, direction: isRtl ? 'rtl' : 'ltr' }}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: anim }]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={tp('Close menu')} />
        </Animated.View>
        <Animated.View
          style={[
            styles.panel,
            fromLeft ? styles.panelLeft : styles.panelRight,
            { width: panelWidth, paddingTop: insets.top + 8, transform: [{ translateX }] },
          ]}
          accessibilityViewIsModal
        >
          <View style={styles.head}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
            <View style={{ flex: 1 }}>
              <Text style={styles.store} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {tp('Al-Wakeel Al-Shamel')}
              </Text>
              {user?.email ? (
                <Text style={styles.email} numberOfLines={1}>
                  {user.email}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel={tp('Close menu')}>
              <Ionicons name="close" size={24} color={colors.goldLight} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 20 }} showsVerticalScrollIndicator={false}>
            {items.map((it, i) =>
              it.divider ? (
                <View key={`d${i}`} style={styles.divider} />
              ) : (
                <Pressable
                  key={it.label}
                  onPress={() => go(it.to)}
                  style={({ pressed }) => [styles.item, pressed && { backgroundColor: 'rgba(212,178,122,0.12)' }]}
                  accessibilityRole="button"
                >
                  <Ionicons name={`${it.icon}-outline`} size={21} color={colors.goldLight} />
                  <Text style={styles.label} numberOfLines={1}>
                    {it.label}
                  </Text>
                  {it.badge ? (
                    <View style={[styles.badge, it.alert && { backgroundColor: colors.danger }]}>
                      <Text style={[styles.badgeText, it.alert && { color: '#fff' }]}>{it.badge > 9 ? '9+' : it.badge}</Text>
                    </View>
                  ) : null}
                </Pressable>
              ),
            )}

            <View style={styles.divider} />
            <Pressable
              onPress={() => {
                onClose()
                toggleLanguage()
              }}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: 'rgba(212,178,122,0.12)' }]}
              accessibilityRole="button"
            >
              <Ionicons name="globe-outline" size={21} color={colors.goldLight} />
              <Text style={styles.label}>{lang === 'ar' ? 'English' : 'العربية'}</Text>
            </Pressable>
            {role ? (
            <Pressable
              onPress={() => {
                onClose()
                logout()
              }}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: 'rgba(212,178,122,0.12)' }]}
              accessibilityRole="button"
            >
              <Ionicons name="log-out-outline" size={21} color={colors.goldLight} />
              <Text style={styles.label}>{tp('Sign out')}</Text>
            </Pressable>
            ) : null}

            <View style={{ paddingHorizontal: 16, paddingTop: 18 }}>
              <SocialLinks dark />
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: colors.night,
  },
  // left/right are screen sides here (not start/end), so the panel lands next to the button.
  panelLeft: { left: 0, borderRightWidth: 1, borderRightColor: colors.nightBorder },
  panelRight: { right: 0, borderLeftWidth: 1, borderLeftColor: colors.nightBorder },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.nightBorder,
    marginBottom: 6,
  },
  logo: { width: 38, height: 38, borderRadius: 10, backgroundColor: '#fff' },
  store: { fontFamily: fonts.heading, fontSize: 16, color: '#fff', textAlign: 'left' },
  email: { fontFamily: fonts.regular, fontSize: 12, color: colors.nightText, textAlign: 'left', writingDirection: 'ltr' },
  close: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  label: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: '#fff', textAlign: 'left' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.nightBorder, marginVertical: 6, marginHorizontal: 16 },
})
