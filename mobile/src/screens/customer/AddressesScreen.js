import { Alert, Pressable, StyleSheet, Text, View } from 'react-native'
import { api } from '../../api/client'
import { addressLine, useDelivery } from '../../api/delivery'
import { useApi } from '../../api/useApi'
import { Button, Card, Empty, ErrorBox, Loading, Screen } from '../../components/ui'
import { tp, useI18n } from '../../i18n'
import { colors, fonts } from '../../theme'

export default function AddressesScreen({ navigation }) {
  const { lang, textAlign } = useI18n()
  const cfg = useDelivery()
  const { data, error, loading, refreshing, refresh, reload } = useApi('/api/addresses', { initial: [] })

  if (loading) return <Loading />

  function remove(a) {
    Alert.alert(tp('Delete this address?'), '', [
      { text: tp('Cancel'), style: 'cancel' },
      {
        text: tp('Delete'),
        style: 'destructive',
        onPress: async () => {
          await api.delete(`/api/addresses/${a.addressId}`).catch(() => {})
          reload()
        },
      },
    ])
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ErrorBox message={error} onRetry={reload} />
      {(data || []).length === 0 ? <Empty icon="location-outline" title="No saved addresses yet. Add one to check out faster." /> : null}
      {(data || []).map((a) => (
        <Card key={a.addressId}>
          <View style={styles.head}>
            <Text style={[styles.title, { textAlign }]}>{a.label || tp('Address')}</Text>
            {a.isDefault ? <Text style={styles.tag}>{tp('Default')}</Text> : null}
          </View>
          <Text style={[styles.text, { textAlign }]}>
            {a.recipient} · {`‎${a.phone}`}
          </Text>
          <Text style={[styles.soft, { textAlign }]}>{addressLine(cfg, a, lang)}</Text>
          <View style={styles.actions}>
            <Pressable onPress={() => navigation.navigate('AddressForm', { address: a })} hitSlop={6}>
              <Text style={styles.link}>{tp('Edit')}</Text>
            </Pressable>
            <Pressable onPress={() => remove(a)} hitSlop={6}>
              <Text style={[styles.link, { color: colors.danger }]}>{tp('Delete')}</Text>
            </Pressable>
          </View>
        </Card>
      ))}
      <Button title={tp('Add a new address')} icon="add" variant="secondary" onPress={() => navigation.navigate('AddressForm')} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  tag: { fontFamily: fonts.semibold, fontSize: 11, color: colors.goldText, backgroundColor: colors.sand, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  text: { fontFamily: fonts.regular, fontSize: 14, color: colors.text, marginTop: 4 },
  soft: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSoft, marginTop: 2, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: 18, marginTop: 10 },
  link: { fontFamily: fonts.semibold, fontSize: 14, color: colors.goldText },
})
