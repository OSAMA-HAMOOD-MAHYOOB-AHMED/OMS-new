import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { useDelivery } from '../../api/delivery'
import { api } from '../../api/client'
import { loadSettings } from '../../api/settings'
import { Button, Card, ErrorBox, InfoBox, Input, Loading, Screen, SectionTitle } from '../../components/ui'
import { tp, useI18n } from '../../i18n'
import { colors, fonts } from '../../theme'
import { formatApiError } from '../../utils/apiError'

// Same fields as "Store settings" on the website. `ltr` keeps numbers and links left to right.
const SECTIONS = [
  ['Promo strip', null, [['promoEn', 'Text in English', { ltr: true }], ['promoAr', 'Text in Arabic']]],
  [
    'Contact',
    null,
    [
      ['whatsapp', 'WhatsApp number (with country code)', { ltr: true, keyboardType: 'phone-pad', placeholder: '9665XXXXXXXX' }],
      ['phone', 'Phone', { ltr: true, keyboardType: 'phone-pad' }],
      ['email', 'Email', { ltr: true, keyboardType: 'email-address' }],
    ],
  ],
  [
    'Store location',
    null,
    [
      ['addressEn', 'Address in English', { ltr: true }],
      ['addressAr', 'Address in Arabic'],
      ['hoursEn', 'Opening hours in English', { ltr: true }],
      ['hoursAr', 'Opening hours in Arabic'],
      ['mapUrl', 'Google Maps link', { ltr: true, keyboardType: 'url', placeholder: 'https://maps.app.goo.gl/...' }],
    ],
  ],
  [
    'Delivery fees',
    null,
    [
      ['shipLocalFee', 'Delivery inside the shop city (SAR)', { ltr: true, keyboardType: 'numeric', placeholder: '20' }],
      ['shipOtherFee', 'Delivery to other cities (SAR)', { ltr: true, keyboardType: 'numeric', placeholder: '35' }],
      ['shipFreeOver', 'Free delivery for orders over (SAR, 0 = off)', { ltr: true, keyboardType: 'numeric', placeholder: '200' }],
    ],
  ],
  [
    'Legal details',
    'Saudi e-commerce rules ask stores to show these. They appear at the bottom of every page.',
    [
      ['crNumber', 'Commercial registration (CR) number', { ltr: true, maxLength: 20 }],
      ['businessCenterUrl', 'Saudi Business Center authentication link', { ltr: true, keyboardType: 'url', placeholder: 'https://...' }],
    ],
  ],
  [
    'Social accounts',
    null,
    [
      ['instagram', 'Instagram', { ltr: true, placeholder: 'alwakeel.store' }],
      ['snapchat', 'Snapchat', { ltr: true, placeholder: 'alwakeel.store' }],
      ['tiktok', 'TikTok', { ltr: true, placeholder: 'alwakeel.store' }],
      ['x', 'X (Twitter)', { ltr: true, placeholder: 'alwakeel_store' }],
    ],
  ],
  [
    'Store policies',
    'Leave empty to use the standard text written for the store. Write your own to replace it.',
    [
      ['returnPolicyAr', 'Return and exchange policy (Arabic)', { multiline: true, maxLength: 8000 }],
      ['returnPolicyEn', 'Return and exchange policy (English)', { multiline: true, maxLength: 8000, ltr: true }],
      ['shippingPolicyAr', 'Shipping policy (Arabic)', { multiline: true, maxLength: 8000 }],
      ['shippingPolicyEn', 'Shipping policy (English)', { multiline: true, maxLength: 8000, ltr: true }],
      ['termsAr', 'Terms and conditions (Arabic)', { multiline: true, maxLength: 8000 }],
      ['termsEn', 'Terms and conditions (English)', { multiline: true, maxLength: 8000, ltr: true }],
    ],
  ],
]

export default function AdminSettingsScreen() {
  const { lang } = useI18n()
  const cfg = useDelivery()
  const [form, setForm] = useState(null)
  const [error, setError] = useState(null)
  const [ok, setOk] = useState(null)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [emailResult, setEmailResult] = useState(null)

  const load = async () => {
    setError(null)
    try {
      const res = await api.get('/api/settings')
      setForm(res.data || {})
    } catch (e) {
      setError(formatApiError(e))
    }
  }
  useEffect(() => {
    load()
  }, [])

  if (!form) return error ? <ErrorBox message={error} onRetry={load} /> : <Loading />

  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v }))
  const cities = (cfg?.cities || []).filter((c) => c.en !== 'Other')
  const shopCity = form.shipLocalCity || 'Jeddah'

  const save = async () => {
    setError(null)
    setOk(null)
    setSaving(true)
    try {
      await api.put('/api/settings', form)
      setOk('Settings saved.')
      loadSettings(true)
    } catch (e) {
      setError(formatApiError(e))
    } finally {
      setSaving(false)
    }
  }

  const testEmail = async () => {
    setTesting(true)
    setEmailResult(null)
    try {
      setEmailResult((await api.post('/api/settings/email-test')).data)
    } catch (e) {
      setEmailResult({ ok: false, service: '', error: formatApiError(e) })
    } finally {
      setTesting(false)
    }
  }

  return (
    <Screen>
      <Text style={styles.intro}>{tp('These details appear on the website. Leave a field empty to hide it.')}</Text>
      {SECTIONS.map(([title, note, fields]) => (
        <View key={title}>
          <SectionTitle>{tp(title)}</SectionTitle>
          {note ? <Text style={styles.note}>{tp(note)}</Text> : null}
          <Card>
            {title === 'Delivery fees' ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.label}>{tp('Shop city')}</Text>
                <View style={styles.chips}>
                  {(cities.length ? cities : [{ en: 'Jeddah', ar: 'جدة' }]).map((c) => {
                    const on = shopCity === c.en
                    return (
                      <Pressable
                        key={c.en}
                        onPress={() => set('shipLocalCity')(c.en)}
                        style={[styles.chip, on && styles.chipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.chipText, on && { color: '#fff' }]}>{lang === 'ar' ? c.ar : c.en}</Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            ) : null}
            {fields.map(([key, label, opts = {}]) => (
              <Input
                key={key}
                label={label}
                value={form[key] == null ? '' : String(form[key])}
                onChangeText={set(key)}
                {...opts}
              />
            ))}
            {title === 'Delivery fees' ? (
              <View style={styles.switchRow}>
                <Text style={[styles.label, { flex: 1, marginBottom: 0 }]}>{tp('Customers can pick up from the shop')}</Text>
                <Switch
                  value={form.shipPickup !== '0'}
                  onValueChange={(v) => set('shipPickup')(v ? '1' : '0')}
                  trackColor={{ true: colors.gold, false: colors.border }}
                  thumbColor="#fff"
                />
              </View>
            ) : null}
          </Card>
        </View>
      ))}

      <SectionTitle>{tp('Store emails')}</SectionTitle>
      <Text style={styles.note}>
        {tp('Order updates, password resets and sign-in codes are sent by email. Send yourself a test to check they arrive.')}
      </Text>
      <Card>
        <Button title={testing ? tp('Sending…') : tp('Send me a test email')} icon="mail-outline" variant="secondary" onPress={testEmail} loading={testing} />
        {emailResult ? (
          <Text style={[styles.note, { marginTop: 10, color: emailResult.ok ? colors.success : colors.danger }]}>
            {emailResult.ok
              ? `${tp('Test email sent to')} ${emailResult.to} — ${tp('check your inbox and spam folder.')}`
              : `${tp('The email could not be sent.')} ${emailResult.service ? `(${emailResult.service}) ` : ''}${emailResult.error || ''}`}
          </Text>
        ) : null}
      </Card>

      <View style={{ marginTop: 16, gap: 10 }}>
        <ErrorBox message={error} />
        {ok ? <InfoBox message={ok} tone="success" /> : null}
        <Button title={saving ? tp('Saving…') : tp('Save settings')} icon="save-outline" onPress={save} loading={saving} />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.regular, fontSize: 13, color: colors.textSoft, textAlign: 'left', marginBottom: 4 },
  note: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSoft, textAlign: 'left', marginBottom: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 13, color: colors.text, textAlign: 'left', marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.medium, fontSize: 13, color: colors.text },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 4 },
})
