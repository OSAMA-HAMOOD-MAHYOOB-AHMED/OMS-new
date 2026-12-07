import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { cityName, useDelivery } from '../../api/delivery'
import { Button, Card, ErrorBox, Input, Screen, Subtitle, Title } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { colors, fonts, radius } from '../../theme'
import { validateRegistrationForm } from '../../utils/validation'
import { tp, useI18n } from '../../i18n'

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth()
  const { lang, textAlign } = useI18n()
  const cfg = useDelivery()
  const [cityOpen, setCityOpen] = useState(false)
  const [fields, setFields] = useState({
    name: '',
    email: '',
    phone: '',
    city: '',
    district: '',
    street: '',
    details: '',
    password: '',
    confirm: '',
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const set = (key) => (value) => setFields((f) => ({ ...f, [key]: value }))

  async function onSubmit() {
    const { valid, errors: errs } = validateRegistrationForm(fields)
    if (fields.password !== fields.confirm) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    if (!valid || errs.confirm) return

    setLoading(true)
    setError(null)
    const res = await register(fields)
    setLoading(false)
    if (!res.ok) {
      setError(res.message)
      return
    }
    navigation.replace('VerifyPending', { email: res.email, message: res.message, justRegistered: true })
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Title>{tp('Create account')}</Title>
        <Subtitle style={{ marginBottom: 16 }}>{tp('Register as a customer to start ordering.')}</Subtitle>
        <Card>
          <ErrorBox message={error} />
          <Input label={tp('Full name')} value={fields.name} onChangeText={set('name')} autoCapitalize="words" error={errors.name} />
          <Input
            label={tp('Email')}
            value={fields.email}
            onChangeText={set('email')}
            keyboardType="email-address"
            autoComplete="email"
            error={errors.email}
          />
          <Input label={tp('Phone')} value={fields.phone} onChangeText={set('phone')} keyboardType="phone-pad" error={errors.phone} />

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Ionicons name="location-outline" size={18} color={colors.goldText} />
              <Text style={[styles.sectionTitle, { textAlign }]}>{tp('Delivery address')}</Text>
            </View>
            <Text style={[styles.hint, { textAlign }]}>{tp('We save it to your account, so checkout is quicker.')}</Text>
          </View>
          <Text style={[styles.label, { textAlign }]}>{tp('City')} *</Text>
          <Pressable
            onPress={() => setCityOpen(true)}
            style={[styles.picker, errors.city && { borderColor: colors.danger }]}
            accessibilityRole="button"
            accessibilityLabel={tp('Choose the city')}
          >
            <Text style={[styles.pickerText, !fields.city && { color: colors.muted }]}>
              {fields.city ? cityName(cfg, fields.city, lang) : tp('Choose the city')}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
          {errors.city ? <Text style={[styles.error, { textAlign }]}>{tp(errors.city)}</Text> : null}
          <Input label={tp('District')} value={fields.district} onChangeText={set('district')} placeholder={tp('e.g. Al Rawdah')} maxLength={120} />
          <Input label={tp('Street')} value={fields.street} onChangeText={set('street')} maxLength={200} error={errors.street} />
          <Input
            label={tp('More details')}
            value={fields.details}
            onChangeText={set('details')}
            placeholder={tp('Building, floor, apartment, landmark')}
            maxLength={300}
          />
          <Text style={[styles.hint, { textAlign, marginBottom: 14 }]}>{tp('You can also pin the exact location on the website.')}</Text>
          <Input label={tp('Password')} value={fields.password} onChangeText={set('password')} secure error={errors.password} />
          <Input label={tp('Confirm password')} value={fields.confirm} onChangeText={set('confirm')} secure error={errors.confirm} />
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 12 }}>{tp('At least 8 characters, with a capital letter, a small letter, a number and a symbol. We will email you a verification link.')}</Text>
          <Button title={tp('Create account')} onPress={onSubmit} loading={loading} />
        </Card>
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
                    setErrors((e) => ({ ...e, city: null }))
                    setCityOpen(false)
                  }}
                  style={[styles.cityRow, fields.city === c.en && { backgroundColor: colors.sand }]}
                >
                  <Text style={[styles.cityText, { textAlign }]}>{lang === 'ar' ? c.ar : c.en}</Text>
                  {fields.city === c.en ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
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
  section: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 14, marginTop: 4, marginBottom: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  hint: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 4 },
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
  error: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger, marginTop: -8, marginBottom: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(20,20,20,0.5)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '70%', backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16 },
  sheetTitle: { fontFamily: fonts.heading, fontSize: 18, color: colors.text, marginBottom: 8 },
  cityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, paddingHorizontal: 10, borderRadius: 10 },
  cityText: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
})
