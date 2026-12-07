import { Ionicons } from '@expo/vector-icons'
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { Button, Card, Divider, Empty, Row, Screen } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import { useCurrency } from '../../context/CurrencyContext'
import { colors, fonts, radius } from '../../theme'
import { productImageSource } from '../../utils/images'
import { productName, tp } from '../../i18n'

export default function CartScreen({ navigation }) {
  const { items, total, count, setQuantity, remove, clear } = useCart()
  const { role } = useAuth()
  const isGuest = !role
  const { format } = useCurrency()

  if (items.length === 0) {
    return (
      <Screen contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <Empty
          icon="cart-outline"
          title={tp('Your cart is empty')}
          message={tp('Browse the shop and add some products.')}
          action={<Button title={tp('Start shopping')} onPress={() => navigation.navigate('Shop')} />}
        />
      </Screen>
    )
  }

  function confirmClear() {
    Alert.alert(tp('Clear cart?'), tp('Remove all items from your cart.'), [
      { text: tp('Cancel'), style: 'cancel' },
      { text: tp('Clear'), style: 'destructive', onPress: clear },
    ])
  }

  return (
    <Screen>
      {items.map((it) => (
        <Card key={it.productID} style={styles.item}>
          <Image source={productImageSource(it)} style={styles.thumb} />
          <View style={{ flex: 1, marginStart: 12 }}>
            <Text style={styles.name} numberOfLines={2}>
              {productName(it)}
            </Text>
            <Text style={styles.unit}>
              {format(it.price)} {tp('each')}
            </Text>
            <View style={styles.row}>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => (it.quantity <= 1 ? remove(it.productID) : setQuantity(it.productID, it.quantity - 1))}
                  style={styles.stepBtn}
                  accessibilityLabel={tp('Decrease quantity')}
                >
                  <Ionicons name={it.quantity <= 1 ? 'trash-outline' : 'remove'} size={18} color={colors.text} />
                </Pressable>
                <Text style={styles.qty}>{it.quantity}</Text>
                <Pressable
                  onPress={() => setQuantity(it.productID, it.quantity + 1)}
                  style={styles.stepBtn}
                  accessibilityLabel={tp('Increase quantity')}
                  disabled={it.stockLevel != null && it.quantity >= it.stockLevel}
                >
                  <Ionicons name="add" size={18} color={colors.text} />
                </Pressable>
              </View>
              <Text style={styles.subtotal}>{format(it.price * it.quantity)}</Text>
            </View>
          </View>
        </Card>
      ))}

      <Card>
        <Row label={`${tp('Items')} (${count})`} value={format(total)} />
        <Row label={tp('Shipping')} value={tp('Calculated at checkout')} />
        <Divider />
        <Row label={tp('Total')} value={format(total)} bold />
      </Card>

      {isGuest ? (
        <Button
          title={tp('Sign in to check out')}
          icon="person"
          onPress={() => navigation.navigate('SignIn', { reason: 'Sign in or create an account to check out. Your cart stays saved.' })}
        />
      ) : (
        <Button title={tp('Proceed to checkout')} icon="lock-closed" onPress={() => navigation.navigate('Checkout')} />
      )}
      <Button title={tp('Clear cart')} variant="ghost" onPress={confirmClear} style={{ marginTop: 8 }} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', padding: 12 },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: '#F4F0E8' },
  name: { fontFamily: fonts.bold, color: colors.text, textAlign: 'left' },
  unit: { fontFamily: fonts.regular, color: colors.textSoft, fontSize: 12, marginTop: 2, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 8 },
  stepBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  qty: { minWidth: 28, textAlign: 'center', fontFamily: fonts.bold, color: colors.text },
  subtotal: { fontFamily: fonts.bold, color: colors.text },
})
