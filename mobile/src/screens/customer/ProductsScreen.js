import { Ionicons } from '@expo/vector-icons'
import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useCategories } from '../../api/categories'
import { useApi } from '../../api/useApi'
import { Chip, Empty, ErrorBox, Loading } from '../../components/ui'
import { ROLES, useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import { MenuButton } from '../../context/MenuContext'
import FavButton from '../../components/FavButton'
import { categoryGroup, productName, tp, useI18n } from '../../i18n'
import { discountPercent, isOnSale } from '../../utils/pricing'
import { colors, fonts, radius } from '../../theme'
import { hero, logo, productImageSource } from '../../utils/images'

// Icons for the usual kinds of products; any new category the admin adds gets a generic one.
const GROUP_ICONS = {
  chargers: 'flash-outline',
  powerbanks: 'battery-charging-outline',
  earphones: 'headset-outline',
  cases: 'phone-portrait-outline',
}
const iconFor = (name) => GROUP_ICONS[categoryGroup(name)] || 'grid-outline'

const SORTS = ['featured', 'newest', 'popular', 'rating', 'priceAsc', 'priceDesc', 'name']
const SORT_KEYS = { featured: 'home.sortFeatured', priceAsc: 'home.sortPriceAsc', priceDesc: 'home.sortPriceDesc', name: 'home.sortName' }
const SORT_PHRASES = { newest: 'Newest', popular: 'Best selling', rating: 'Top rated' }
const sortLabel = (s, t) => (SORT_KEYS[s] ? t(SORT_KEYS[s]) : tp(SORT_PHRASES[s]))

/** Small star line: ★ 4.5 (3). */
export function Stars({ rating, count, size = 12 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Ionicons name="star" size={size} color={colors.gold} />
      <Text style={{ fontSize: size, fontFamily: fonts.semibold, color: colors.text }}>{Number(rating).toFixed(1)}</Text>
      {count != null ? <Text style={{ fontSize: size - 1, fontFamily: fonts.regular, color: colors.muted }}>({count})</Text> : null}
    </View>
  )
}

// `style` lets a page that places the card in its own column (favourites) let it fill that column.
export function ProductCard({ product: p, onOpen, onAdd, canBuy, style }) {
  const { t, categoryLabel, textAlign } = useI18n()
  const { format } = useCurrency()
  const [justAdded, setJustAdded] = useState(false)
  const out = p.stockLevel <= 0
  const low = !out && p.stockLevel <= 15
  const sale = isOnSale(p)

  return (
    <Pressable style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.92 }]} onPress={onOpen}>
      <View>
        <Image source={productImageSource(p)} style={styles.image} resizeMode="cover" />
        {out || low ? (
          <View style={[styles.flag, sale && { top: 36 }, out && { backgroundColor: '#EEEBE5' }]}>
            <Text style={[styles.flagText, out && { color: '#57514A' }]}>
              {out ? tp('Sold out') : t('common.onlyLeft', { n: p.stockLevel })}
            </Text>
          </View>
        ) : null}
        {sale ? (
          <View style={styles.saleBadge}>
            <Text style={styles.saleText}>{`\u200E-${discountPercent(p)}%`}</Text>
          </View>
        ) : null}
        <FavButton productID={p.productID} style={styles.fav} />
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.cat, { textAlign }]} numberOfLines={1}>
          {categoryLabel(p.category)}
          {p.optionCount > 1 ? ` · ${p.optionCount} ${tp('options')}` : ''}
        </Text>
        <Text style={[styles.name, { textAlign }]} numberOfLines={2}>
          {productName(p)}
        </Text>
        {p.reviewCount || p.soldCount > 0 ? (
          <View style={styles.metaRow}>
            {p.reviewCount ? <Stars rating={p.rating} count={p.reviewCount} /> : null}
            {p.soldCount > 0 ? (
              <Text style={styles.sold} numberOfLines={1}>
                {t('common.sold', { n: p.soldCount })}
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={styles.cardBottom}>
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.price}>{format(p.price)}</Text>
            {sale ? <Text style={styles.was}>{format(p.compareAtPrice)}</Text> : null}
          </View>
          {canBuy ? (
            <Pressable
              disabled={out}
              onPress={() => {
                onAdd()
                setJustAdded(true)
                setTimeout(() => setJustAdded(false), 1200)
              }}
              hitSlop={6}
              style={({ pressed }) => [styles.addBtn, out && { backgroundColor: colors.border }, pressed && { opacity: 0.8 }]}
              accessibilityRole="button"
              accessibilityLabel={`${t('common.addToCart')}: ${productName(p)}`}
            >
              <Ionicons name={justAdded ? 'checkmark' : 'add'} size={18} color={out ? colors.muted : colors.goldLight} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  )
}

// Same promises as the "why shop with us" strip on the website.
const WHY = [
  ['cash-outline', 'Cash on delivery', 'Pay in cash when your order arrives.'],
  ['card-outline', 'Card payment (test mode)', 'No money is charged by card yet. Pay cash on delivery.'],
  ['navigate-outline', 'Order tracking', 'Follow your order from placement to delivery.'],
  ['chatbubbles-outline', 'Instant assistant', 'Ask the smart assistant about any product.'],
]

export default function ProductsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets()
  const listRef = useRef(null)
  const productsY = useRef(420)
  const { role } = useAuth()
  const isCustomer = role === ROLES.Customer
  // Visitors who have not signed in can browse and fill a cart, like on the website.
  const isGuest = !role
  const isShopper = isCustomer || isGuest
  const { add } = useCart()
  const { t, textAlign, inputAlign, categoryLabel } = useI18n()
  const { format } = useCurrency()
  const { data: catData } = useCategories()
  const cats = (catData || []).filter((c) => c.productCount > 0)
  const { data, error, loading, refreshing, refresh, reload } = useApi('/api/products', { initial: [] })

  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('all')
  const [sort, setSort] = useState('featured')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [offersOnly, setOffersOnly] = useState(false)
  const [minRating, setMinRating] = useState(0)
  const [myPhone, setMyPhone] = useState('')
  const [phoneOpen, setPhoneOpen] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  const shopper = useShopper()
  const { favouriteIds, unread, recentIds, recentSearches, addSearch, clearSearches } = shopper

  const products = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = (data || []).filter((p) => {
      if (cat !== 'all' && p.category !== cat) return false
      if (inStockOnly && p.stockLevel <= 0) return false
      if (offersOnly && !isOnSale(p)) return false
      if (minRating && (Number(p.rating) || 0) < minRating) return false
      if (myPhone) {
        const list = String(p.compatible || '').split(',').map((s) => s.trim().toLowerCase())
        if (!list.includes('*') && !list.includes(myPhone.toLowerCase())) return false
      }
      if (q && !`${p.name} ${p.nameAr || ''} ${p.category} ${p.productID} ${categoryLabel(p.category)}`.toLowerCase().includes(q)) return false
      return true
    })
    // Options of one product (models, colours) show as one card.
    const seen = new Map()
    list = list.reduce((acc, p) => {
      if (!p.variantGroup) return [...acc, p]
      const at = seen.get(p.variantGroup)
      if (at === undefined) {
        seen.set(p.variantGroup, acc.length)
        return [...acc, { ...p, optionCount: 1 }]
      }
      const cur = acc[at]
      acc[at] = cur.stockLevel <= 0 && p.stockLevel > 0 ? { ...p, optionCount: cur.optionCount + 1 } : { ...cur, optionCount: cur.optionCount + 1 }
      return acc
    }, [])
    if (sort === 'priceAsc') list = [...list].sort((a, b) => a.price - b.price)
    if (sort === 'priceDesc') list = [...list].sort((a, b) => b.price - a.price)
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'featured') list = [...list].sort((a, b) => (b.stockLevel > 0) - (a.stockLevel > 0))
    if (sort === 'newest') list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    if (sort === 'popular') list = [...list].sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
    if (sort === 'rating')
      list = [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0))
    return list
  }, [data, query, cat, sort, inStockOnly, offersOnly, minRating, myPhone, categoryLabel])
  const phoneModels = useMemo(() => {
    const set = new Map()
    for (const p of data || []) for (const m of String(p.compatible || '').split(',').map((s) => s.trim())) if (m && m !== '*') set.set(m.toLowerCase(), m)
    return [...set.values()].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  }, [data])
  const hasOffers = (data || []).some(isOnSale)
  const recent = useMemo(() => {
    const byId = new Map((data || []).map((p) => [p.productID, p]))
    return recentIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 10)
  }, [data, recentIds])
  const offers = useMemo(() => (data || []).filter((p) => isOnSale(p) && p.stockLevel > 0).slice(0, 10), [data])
  const scrollToProducts = () =>
    setTimeout(() => listRef.current?.scrollToOffset({ offset: Math.max(0, productsY.current), animated: true }), 250)

  // The side menu opens this screen as Home, Products or Offers.
  useEffect(() => {
    const view = route?.params?.view
    if (!view) return
    setQuery('')
    setCat('all')
    setMinRating(0)
    setMyPhone('')
    setInStockOnly(false)
    setOffersOnly(view === 'offers')
    if (view === 'home') listRef.current?.scrollToOffset({ offset: 0, animated: true })
    else scrollToProducts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route?.params?.at])

  const openProduct = (p) => {
    if (query.trim()) addSearch(query)
    navigation.navigate('ProductDetails', { productID: p.productID, product: p })
  }

  if (loading) return <Loading label={t('home.loadingProducts')} />

  const header = (
    <View>
      <View style={[styles.darkTop, { marginTop: -(insets.top + 12), paddingTop: insets.top + 12 }]}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <Image source={logo} style={styles.logo} resizeMode="contain" />
          <View>
            <Text style={[styles.welcome, { textAlign }]}>{isShopper ? t('home.welcome') : t('home.catalog')}</Text>
            <Text style={[styles.brand, { textAlign }]}>{t('home.offerTag')}</Text>
          </View>
        </View>
        <View style={styles.topEnd}>
        {isCustomer ? (
          <View style={styles.topIcons}>
            <Pressable
              onPress={() => navigation.navigate('Favourites')}
              style={styles.topIcon}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={tp('My favourites')}
            >
              <Ionicons name="heart-outline" size={22} color="#fff" />
              {favouriteIds.length ? (
                <View style={styles.topBadge}>
                  <Text style={styles.topBadgeText}>{favouriteIds.length}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              style={styles.topIcon}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel={tp('Notifications')}
            >
              <Ionicons name="notifications-outline" size={22} color="#fff" />
              {unread ? (
                <View style={[styles.topBadge, { backgroundColor: colors.danger }]}>
                  <Text style={[styles.topBadgeText, { color: '#fff' }]}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        ) : isGuest ? (
          <Pressable
            onPress={() => navigation.navigate('Account')}
            style={({ pressed }) => [styles.signInPill, pressed && { opacity: 0.8 }]}
            accessibilityRole="button"
          >
            <Ionicons name="person-outline" size={17} color={colors.ink} />
            <Text style={styles.signInText}>{tp('Sign in')}</Text>
          </Pressable>
        ) : null}
        <MenuButton style={{ marginStart: -4 }} />
        </View>
      </View>

      <View style={styles.search}>
        <Ionicons name="search" size={19} color={colors.goldLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('home.search')}
          placeholderTextColor="#8F8675"
          style={[styles.searchInput, { textAlign: inputAlign }]}
          returnKeyType="search"
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          onSubmitEditing={() => addSearch(query)}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color="#8F8675" />
          </Pressable>
        ) : null}
      </View>
      </View>

      {searchFocused && !query && recentSearches.length ? (
        <View style={styles.recentSearch}>
          <View style={styles.recentHead}>
            <Text style={styles.recentTitle}>{tp('Recent searches')}</Text>
            <Pressable onPress={clearSearches} hitSlop={8}>
              <Text style={styles.recentClear}>{tp('Clear')}</Text>
            </Pressable>
          </View>
          <View style={styles.recentChips}>
            {recentSearches.map((s) => (
              <Pressable key={s} onPress={() => setQuery(s)} style={styles.recentChip}>
                <Ionicons name="time-outline" size={13} color={colors.muted} />
                <Text style={styles.recentChipText} numberOfLines={1}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {!query && cat === 'all' ? (
        <View style={styles.banner}>
          <Image source={hero} style={styles.bannerImg} resizeMode="cover" />
          <View style={styles.bannerText}>
            <Text style={[styles.bannerTag, { textAlign }]}>{t('home.offerTag')}</Text>
            <Text style={[styles.bannerTitle, { textAlign }]}>{t('home.offerTitle')}</Text>
            <Pressable
              style={styles.bannerBtn}
              onPress={scrollToProducts}
              accessibilityRole="button"
            >
              <Text style={styles.bannerBtnText}>{t('home.shopNow')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
        {cats.map((c) => {
          const active = cat === c.name
          return (
            <Pressable
              key={c.name}
              style={styles.catItem}
              onPress={() => setCat(active ? 'all' : c.name)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.catIcon, active && { backgroundColor: colors.gold, borderColor: colors.gold }]}>
                <Ionicons name={iconFor(c.name)} size={24} color={active ? colors.ink : colors.goldLight} />
              </View>
              <Text style={[styles.catLabel, active && { fontFamily: fonts.bold }]} numberOfLines={1}>
                {categoryLabel(c.name)}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {isShopper && !query && cat === 'all' && !offersOnly && offers.length ? (
        <View style={{ marginBottom: 16 }}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>{`% ${tp('Offers')}`}</Text>
            <Pressable
              onPress={() => {
                setOffersOnly(true)
                scrollToProducts()
              }}
              hitSlop={8}
            >
              <Text style={styles.seeAll}>{tp('See all')}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {offers.map((p) => (
              <Pressable key={p.productID} onPress={() => openProduct(p)} style={styles.recentCard}>
                <Image source={productImageSource(p)} style={styles.recentImg} resizeMode="cover" />
                <View style={styles.offerBadge}>
                  <Text style={styles.saleText}>{`\u200E-${discountPercent(p)}%`}</Text>
                </View>
                <Text style={styles.recentName} numberOfLines={1}>
                  {productName(p)}
                </Text>
                <Text style={styles.recentPrice}>{format(p.price)}</Text>
                <Text style={[styles.recentPrice, styles.was]}>{format(p.compareAtPrice)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {!query && cat === 'all' && recent.length ? (
        <View style={{ marginBottom: 16 }}>
          <Text style={[styles.sectionTitle, { textAlign, marginBottom: 10 }]}>{tp('Recently viewed')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {recent.map((p) => (
              <Pressable key={p.productID} onPress={() => openProduct(p)} style={styles.recentCard}>
                <Image source={productImageSource(p)} style={styles.recentImg} resizeMode="cover" />
                <Text style={styles.recentName} numberOfLines={1}>
                  {productName(p)}
                </Text>
                <Text style={styles.recentPrice}>{format(p.price)}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginBottom: 12 }}
        onLayout={(e) => {
          productsY.current = e.nativeEvent.layout.y + insets.top + 4
        }}
      >
        <Chip label={`% ${tp('Offers')}`} active={offersOnly} onPress={() => setOffersOnly((v) => !v)} />
        <Chip label={t('home.inStockOnly')} active={inStockOnly} onPress={() => setInStockOnly((v) => !v)} />
        <Chip label={`\u200E★ 4+`} active={minRating === 4} onPress={() => setMinRating((r) => (r === 4 ? 0 : 4))} />
        {phoneModels.length ? (
          <Chip icon="phone-portrait-outline" label={myPhone || tp('My phone')} active={!!myPhone} onPress={() => setPhoneOpen(true)} />
        ) : null}
        {SORTS.map((s) => (
          <Chip key={s} label={sortLabel(s, t)} active={sort === s} onPress={() => setSort(s)} />
        ))}
      </ScrollView>

      <ErrorBox message={error} onRetry={reload} />

      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>{offersOnly ? tp('Offers') : cat === 'all' ? t('home.allProducts') : categoryLabel(cat)}</Text>
        <Text style={styles.count}>{t('home.count', { n: products.length })}</Text>
      </View>
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        ref={listRef}
        data={products}
        keyExtractor={(p) => p.productID}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ padding: 16, paddingTop: insets.top + 12, paddingBottom: isShopper ? 96 : 32 }}
        style={{ backgroundColor: colors.bg }}
        ListHeaderComponent={header}
        refreshing={refreshing}
        onRefresh={refresh}
        ListFooterComponent={
          isShopper && products.length ? (
            <View style={styles.why}>
              {WHY.map(([icon, title, body]) => (
                <View key={title} style={styles.whyItem}>
                  <View style={styles.whyIcon}>
                    <Ionicons name={icon} size={20} color={colors.goldLight} />
                  </View>
                  <Text style={styles.whyTitle}>{tp(title)}</Text>
                  <Text style={styles.whyBody}>{tp(body)}</Text>
                </View>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          error ? null : offersOnly && !hasOffers ? (
            <Empty
              icon="pricetags-outline"
              title="No offers right now"
              message="New offers are added here. Meanwhile, check our discount codes."
              action={isShopper ? <Chip label={tp('Vouchers')} active onPress={() => navigation.navigate('Vouchers')} /> : null}
            />
          ) : (
            <Empty icon="search" title={t('home.noResults')} message={t('home.noResultsHint')} />
          )
        }
        renderItem={({ item: p }) => (
          <ProductCard
            product={p}
            canBuy={isShopper}
            onOpen={() => openProduct(p)}
            onAdd={() => add(p, 1)}
          />
        )}
      />
      <Modal visible={phoneOpen} transparent animationType="fade" onRequestClose={() => setPhoneOpen(false)}>
        <Pressable style={styles.phoneBackdrop} onPress={() => setPhoneOpen(false)}>
          <View style={styles.phoneSheet}>
            <Text style={[styles.sectionTitle, { textAlign, marginBottom: 8 }]}>{tp('My phone')}</Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {['', ...phoneModels].map((m) => (
                <Pressable
                  key={m || 'any'}
                  onPress={() => {
                    setMyPhone(m)
                    setPhoneOpen(false)
                  }}
                  style={[styles.phoneRow, myPhone === m && { backgroundColor: colors.sand }]}
                >
                  <Text style={[styles.phoneText, { textAlign }]}>{m || tp('Any phone')}</Text>
                  {myPhone === m ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
      {isShopper ? (
        <Pressable
          onPress={() => navigation.navigate('Chat')}
          style={({ pressed }) => [styles.chatFab, pressed && { transform: [{ scale: 0.95 }] }]}
          accessibilityRole="button"
          accessibilityLabel={tp('Ask our assistant')}
        >
          <Ionicons name="chatbubbles" size={24} color={colors.gold} />
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  phoneBackdrop: { flex: 1, backgroundColor: 'rgba(20,20,20,0.5)', justifyContent: 'flex-end' },
  phoneSheet: { backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 28 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 10, borderRadius: 10 },
  phoneText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  chatFab: {
    position: 'absolute',
    bottom: 18,
    end: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  darkTop: {
    backgroundColor: colors.night,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    marginBottom: 18,
  },
  topEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  topIcons: { flexDirection: 'row', gap: 4 },
  topIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night2, borderWidth: 1, borderColor: colors.nightBorder },
  topBadge: {
    position: 'absolute',
    top: -3,
    end: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.night,
  },
  topBadgeText: { fontSize: 10, fontFamily: fonts.bold, color: colors.ink },
  fav: { position: 'absolute', top: 8, end: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  sold: { fontSize: 11, fontFamily: fonts.regular, color: colors.muted },
  recentSearch: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 12, marginTop: -6, marginBottom: 14 },
  recentHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  recentTitle: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSoft },
  recentClear: { fontFamily: fonts.semibold, fontSize: 13, color: colors.goldText },
  recentChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recentChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.sand2, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, maxWidth: '100%' },
  recentChipText: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  recentCard: { width: 112, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', paddingBottom: 8 },
  recentImg: { width: '100%', height: 90, backgroundColor: colors.sand2 },
  recentName: { fontFamily: fonts.medium, fontSize: 11, color: colors.text, paddingHorizontal: 8, marginTop: 6, textAlign: 'left' },
  recentPrice: { fontFamily: fonts.bold, fontSize: 12, color: colors.text, paddingHorizontal: 8, marginTop: 2, textAlign: 'left' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.border },
  welcome: { fontSize: 12, fontFamily: fonts.regular, color: colors.nightText },
  brand: { fontSize: 17, fontFamily: fonts.heading, color: '#fff' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.night2,
    borderWidth: 1,
    borderColor: colors.nightBorder,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, minHeight: 48, fontSize: 15, fontFamily: fonts.regular, color: '#fff' },
  banner: { height: 160, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.ink, marginBottom: 18 },
  bannerImg: { position: 'absolute', top: 0, bottom: 0, end: 0, width: '40%', height: '100%', opacity: 0.85 },
  bannerText: { flex: 1, padding: 18, justifyContent: 'space-between', width: '62%', maxWidth: '62%' },
  bannerTag: { color: colors.gold, fontSize: 12, fontFamily: fonts.medium },
  bannerTitle: { color: '#fff', fontSize: 19, lineHeight: 30, fontFamily: fonts.headingHeavy },
  bannerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.gold,
    borderRadius: 10,
    paddingHorizontal: 16,
    height: 38,
    justifyContent: 'center',
  },
  bannerBtnText: { color: colors.ink, fontFamily: fonts.semibold, fontSize: 13 },
  cats: { gap: 14, paddingBottom: 16, paddingHorizontal: 2 },
  catItem: { alignItems: 'center', width: 72, gap: 6 },
  catIcon: {
    width: 62,
    height: 62,
    borderRadius: 18,
    backgroundColor: colors.night,
    borderWidth: 1,
    borderColor: colors.nightBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: { fontSize: 12, fontFamily: fonts.medium, color: colors.text },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontFamily: fonts.heading, color: colors.text },
  signInPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: colors.goldLight },
  signInText: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  seeAll: { fontFamily: fonts.semibold, fontSize: 13, color: colors.goldText },
  offerBadge: { position: 'absolute', top: 6, start: 6, backgroundColor: colors.danger, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  why: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 18 },
  whyItem: { width: '48%', flexGrow: 1, backgroundColor: colors.night, borderRadius: radius.md, padding: 14, gap: 6 },
  whyIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night2, borderWidth: 1, borderColor: colors.nightBorder },
  whyTitle: { fontFamily: fonts.bold, fontSize: 14, color: '#fff', textAlign: 'left' },
  whyBody: { fontFamily: fonts.regular, fontSize: 12, color: colors.nightText, textAlign: 'left' },
  count: { color: colors.textSoft, fontSize: 13, fontFamily: fonts.regular },
  card: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    overflow: 'hidden',
    maxWidth: '48.5%',
  },
  // Fixed height: local (bundled) images ignore aspectRatio and would stretch the card.
  image: { width: '100%', height: 165, backgroundColor: colors.sand2 },
  flag: {
    position: 'absolute',
    top: 8,
    start: 8,
    backgroundColor: colors.dangerSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  flagText: { color: colors.danger, fontSize: 11, fontFamily: fonts.semibold },
  saleBadge: {
    position: 'absolute',
    top: 8,
    start: 8,
    backgroundColor: colors.danger,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  saleText: { color: '#fff', fontSize: 11, fontFamily: fonts.bold, writingDirection: 'ltr' },
  was: { fontSize: 11, fontFamily: fonts.regular, color: colors.muted, textDecorationLine: 'line-through' },
  cardBody: { padding: 12, paddingTop: 10, flex: 1 },
  cat: { fontSize: 11, color: colors.goldText, fontFamily: fonts.medium },
  name: { fontSize: 13, lineHeight: 20, fontFamily: fonts.semibold, color: colors.text, marginTop: 2, minHeight: 40 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  price: { fontSize: 16, fontFamily: fonts.headingHeavy, color: colors.text, flexShrink: 1 },
  addBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
