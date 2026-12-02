import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { api } from '../../api/client'
import { cityName, useDelivery } from '../../api/delivery'
import { Button, Card, ErrorBox, Input, Screen } from '../../components/ui'
import { tp, useI18n } from '../../i18n'
import { colors, fonts, radius } from '../../theme'
import { formatApiError } from '../../utils/apiError'

/** Add or edit a delivery address (the map pin can be set on the website). */
export default function AddressFormScreen({ navigation, route }) {
  const existing = route.params?.address || null
  const { lang, textAlign } = useI18n()
  const cfg = useDelivery()
  const [f, setF] = useState({
    label: existing?.label || '',
    recipient: existing?.recipient || '',
    phone: existing?.phone || '',
    city: existing?.city || '',
    district: existing?.district || '',
    street: existing?.street || '',
    details: existing?.details || '',
    isDefault: !!existing?.isDefault,
  })
  const [cityOpen, setCityOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))

  async function save() {
    setError(null)
    setSaving(true)
    try {
      // Keep a pin set on the website.
      const body = { ...f, lat: existing?.lat ?? null, lng: existing?.lng ?? null }
      if (existing) await api.put(`/api/addresses/${existing.addressId}`, body)
      else await api.post('/api/addresses', body)
      navigation.goBack()
    } catch (e) {
      setError(formatApiError(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Card>
          <Input label={tp('Address name')} value={f.label} onChangeText={set('label')} placeholder={tp('Home, work…')} maxLength={60} />
          <Text style={[styles.label, { textAlign }]}>{tp('City')} *</Text>
          <Pressable onPress={() => setCityOpen(true)} style={styles.picker} accessibilityRole="button">
            <Text style={[styles.pickerText, !f.city && { color: colors.muted }]}>{f.city ? cityName(cfg, f.city, lang) : tp('Choose the city')}</Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
          <Input label={`${tp('Recipient name')} *`} value={f.recipient} onChangeText={set('recipient')} autoCapitalize="words" maxLength={120} />
          <Input label={`${tp('Mobile number')} *`} value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="05XXXXXXXX" ltr maxLength={20} />
          <Input label={tp('District')} value={f.district} onChangeText={set('district')} placeholder={tp('e.g. Al Rawdah')} maxLength={120} />
          <Input label={tp('Street')} value={f.street} onChangeText={set('street')} maxLength={200} />
          <Input label={tp('More details')} value={f.details} onChangeText={set('details')} placeholder={tp('Building, floor, apartment, landmark')} maxLength={300} />
          <View style={styles.row}>
            <Text style={[styles.label, { flex: 1, marginBottom: 0, textAlign }]}>{tp('Use as my default address')}</Text>
            <Switch value={f.isDefault} onValueChange={set('isDefault')} trackColor={{ true: colors.gold, false: colors.border }} thumbColor="#fff" />
          </View>
          <Text style={[styles.hint, { textAlign }]}>
            {existing?.lat ? tp('The map location set on the website is kept.') : tp('You can also pin the exact location on the website.')}
          </Text>
        </Card>
        <ErrorBox message={error} />
        <Button title={saving ? tp('Saving…') : tp('Save address')} onPress={save} loading={saving} icon="checkmark" />
      </Screen>

      <Modal visible={cityOpen} transparent animationType="fade" onRequestClose={() => setCityOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setCityOpen(false)}>
          <View style={styles.sheet}>
            <Text style={[styles.sheetTitle, { textAlign }]}>{tp('Choose the city')}</Text>
            <FlatList
              data={cfg?.cities || []}
              keyExtractor={(c) => c.en}
              renderItem={({ item: c }) => (
                <Pressable
                  onPress={() => {
                    set('city')(c.en)
                    setCityOpen(false)
                  }}
                  style={[styles.cityRow, f.city === c.en && { backgroundColor: colors.sand }]}
                >
                  <Text style={[styles.cityText, { textAlign }]}>{lang === 'ar' ? c.ar : c.en}</Text>
                  {f.city === c.en ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, marginBottom: 6 },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    marginBottom: 14,
    backgroundColor: '#fff',
  },
  pickerText: { fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,20,20,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  sheetTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.text, marginBottom: 8 },
  cityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 10, borderRadius: 10 },
  cityText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
})
