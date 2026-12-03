import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { Button, Card, Row, Screen, Subtitle, Title } from '../../components/ui'
import { useCurrency } from '../../context/CurrencyContext'
import { colors, fonts } from '../../theme'
import { paymentMethodLabel } from '../../utils/format'
import { tp } from '../../i18n'

export default function OrderConfirmationScreen({ navigation, route }) {
  const order = route.params?.order || {}
  const { format } = useCurrency()
  // Cash on delivery: the invoice comes after delivery. Card orders are paid, so it exists now.
  const invoiceNow = order.invoiceAvailable ?? order.paymentMethod !== 'Cash'

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginVertical: 16 }}>
        <View
          style={{
            width: 88,
            height: 88,
            borderRadius: 44,
            backgroundColor: colors.successSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="checkmark" size={52} color={colors.success} />
        </View>
        <Title style={{ marginTop: 16, textAlign: 'center' }}>{tp('Thank you for your order!')}</Title>
        <Subtitle style={{ textAlign: 'center', marginTop: 6 }}>
          {invoiceNow
            ? tp('A confirmation email with your invoice is on its way.')
            : tp('We emailed your order confirmation. Your invoice will be sent to you after you receive your order.')}
        </Subtitle>
      </View>

      <Card>
        <Row label={tp('Order ID')} value={order.orderID} />
        {order.discount > 0 ? (
          <Row label={`${tp('Discount')}${order.couponCode ? ` (${order.couponCode})` : ''}`} value={`-${format(order.discount)}`} />
        ) : null}
        <Row
          label={tp(order.paymentMethod === 'Cash' ? 'Amount due on delivery' : 'Total paid')}
          value={format(order.totalPrice)}
          bold
        />
        <Row label={tp('Payment')} value={tp(paymentMethodLabel(order.paymentMethod))} />
        {order.transactionId ? <Row label={tp('Transaction')} value={order.transactionId} /> : null}
      </Card>

      <Card>
        <Text style={{ fontFamily: fonts.heading, fontSize: 16, color: colors.text, marginBottom: 6, textAlign: 'left' }}>
          {tp('Shipping')}
        </Text>
        <Row label={tp('Delivery')} value={tp(order.shippingService || 'Standard delivery')} />
        <Row label={tp('Cost')} value={order.shippingFee > 0 ? format(order.shippingFee) : tp('Free')} />
        {order.shippingEstimatedDelivery ? <Row label={tp('Estimated delivery')} value={tp(order.shippingEstimatedDelivery)} /> : null}
        {order.shippingAddress ? <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: colors.textSoft, textAlign: 'left', marginTop: 4 }}>{order.shippingAddress}</Text> : null}
      </Card>

      {invoiceNow ? (
        <Button title={tp('View invoice')} icon="document-text" onPress={() => navigation.replace('Invoice', { orderID: order.orderID })} />
      ) : null}
      <Button
        title={tp('Continue shopping')}
        variant="secondary"
        style={{ marginTop: 10 }}
        onPress={() => navigation.navigate('CustomerHome', { screen: 'Shop' })}
      />
      <Button
        title={tp('My orders')}
        variant="ghost"
        style={{ marginTop: 4 }}
        onPress={() => navigation.navigate('CustomerHome', { screen: 'MyOrders' })}
      />
    </Screen>
  )
}
