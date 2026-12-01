import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet } from 'react-native'
import { useShopper } from '../context/ShopperContext'
import { tp } from '../i18n'
import { colors } from '../theme'

/** Heart that saves a product to the customer's favourites (shown only to customers). */
export default function FavButton({ productID, size = 18, style }) {
  const { isCustomer, isFavourite, toggleFavourite } = useShopper()
  if (!isCustomer) return null
  const on = isFavourite(productID)
  return (
    <Pressable
      onPress={() => toggleFavourite(productID)}
      hitSlop={8}
      style={({ pressed }) => [styles.btn, style, pressed && { transform: [{ scale: 0.9 }] }]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? tp('Remove from favourites') : tp('Add to favourites')}
    >
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={size} color={on ? colors.danger : colors.ink} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  btn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
})
