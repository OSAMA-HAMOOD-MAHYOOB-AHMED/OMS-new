import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useApi } from '../../api/useApi'
import { Button, Empty, ErrorBox, Loading, Screen, SectionTitle } from '../../components/ui'
import { useCart } from '../../context/CartContext'
import { useShopper } from '../../context/ShopperContext'
import { tp, useI18n } from '../../i18n'
import { colors, fonts } from '../../theme'
import { ProductCard } from './ProductsScreen'

/** Saved products (the heart), plus recently viewed ones. */
export default function FavouritesScreen({ navigation }) {
  const { t } = useI18n()
  const { add } = useCart()
  const { favouriteIds, recentIds, clearRecent } = useShopper()
  const { data, error, loading, refreshing, refresh, reload } = useApi('/api/products', { initial: [] })

  const byId = useMemo(() => new Map((data || []).map((p) => [p.productID, p])), [data])
  const favourites = favouriteIds.map((id) => byId.get(id)).filter(Boolean)
  const recent = recentIds.map((id) => byId.get(id)).filter(Boolean).slice(0, 6)

  if (loading) return <Loading />

  const open = (p) => navigation.navigate('ProductDetails', { productID: p.productID, product: p })

  const grid = (list) => (
    <View style={styles.grid}>
      {list.map((p) => (
        <View key={p.productID} style={styles.cell}>
          <ProductCard product={p} canBuy style={styles.card} onOpen={() => open(p)} onAdd={() => add(p, 1)} />
        </View>
      ))}
    </View>
  )

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ErrorBox message={error} onRetry={reload} />
      {favourites.length === 0 ? (
        <Empty
          icon="heart-outline"
          title="No favourites yet. Tap the heart on any product to save it here."
          action={<Button title={t('orders.startShopping')} onPress={() => navigation.navigate('CustomerHome', { screen: 'Shop' })} />}
        />
      ) : (
        grid(favourites)
      )}

      {recent.length ? (
        <>
          <SectionTitle
            right={
              <Pressable onPress={clearRecent} hitSlop={8}>
                <Text style={styles.link}>{tp('Clear')}</Text>
              </Pressable>
            }
          >
            {tp('Recently viewed')}
          </SectionTitle>
          {grid(recent)}
        </>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  cell: { width: '48.5%' },
  // The cell is already half the row, so the card fills it (its own 48.5% cap is for the home grid).
  card: { maxWidth: '100%' },
  link: { color: colors.goldText, fontFamily: fonts.semibold, fontSize: 13 },
})
