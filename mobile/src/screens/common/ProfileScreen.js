import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { useNavigation } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { api } from '../../api/client'
import { useApi } from '../../api/useApi'
import { Button, Card, ErrorBox, Input, Loading, Screen, SectionTitle } from '../../components/ui'
import ContactCard from '../../components/ContactCard'
import SocialLinks from '../../components/SocialLinks'
import { API_URL } from '../../config'
import { ROLES, useAuth } from '../../context/AuthContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import { useI18n, tp } from '../../i18n'
import { colors, fonts, radius } from '../../theme'
import { formatApiError } from '../../utils/apiError'
import { formatDate } from '../../utils/format'
import { validateAddress, validateName, validatePassword, validatePhone } from '../../utils/validation'

// The same layout as the website's profile page: who you are and your order figures, personal info,
// password, then the shop links, language, contact, sign out, and account deletion (closed until asked for).
export default function ProfileScreen() {
  const { logout, role, replaceToken } = useAuth()
  const { t, lang, setLanguage, isRtl } = useI18n()
  const navigation = useNavigation()
  const { favouriteIds, unread } = useShopper()
  const { format } = useCurrency()
  const isCustomer = role === ROLES.Customer
  const { data: profile, error, loading, refreshing, refresh, reload, setData } = useApi('/api/profile')
  const { data: orders, refresh: refreshOrders } = useApi(isCustomer ? '/api/orders/mine' : null, { initial: [] })

  // One message at a time, shown inside the card whose action it answers.
  const [msg, setMsg] = useState({ at: null, kind: 'ok', text: '' })
  const say = (at, kind, text) => setMsg({ at, kind, text: String(text ?? '') })
  const clearMsg = () => setMsg({ at: null, kind: 'ok', text: '' })

  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: '', phoneNumber: '', address: '' })
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' })
  const [pwErrors, setPwErrors] = useState({})
  const [pwSaving, setPwSaving] = useState(false)

  const [avatarBusy, setAvatarBusy] = useState(false)

  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deletePw, setDeletePw] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (profile && !editing) setForm({ name: profile.name, phoneNumber: profile.phoneNumber, address: profile.address })
  }, [profile, editing])

  async function saveProfile() {
    const errs = Object.fromEntries(
      Object.entries({
        name: validateName(form.name),
        phoneNumber: validatePhone(form.phoneNumber),
        address: validateAddress(form.address),
      }).filter(([, v]) => v),
    )
    setFormErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    clearMsg()
    try {
      const body = { name: form.name.trim(), phoneNumber: form.phoneNumber.trim(), address: form.address.trim() }
      await api.put('/api/profile', body)
      setData({ ...profile, ...body })
      setEditing(false)
      say('profile', 'ok', 'Profile updated.')
    } catch (e) {
      say('profile', 'bad', formatApiError(e))
    } finally {
      setSaving(false)
    }
  }

  async function changePassword() {
    const errs = {}
    if (!pw.current) errs.current = 'Enter your current password.'
    const nextErr = validatePassword(pw.next)
    if (nextErr) errs.next = nextErr
    if (pw.next !== pw.confirm) errs.confirm = 'Passwords do not match.'
    setPwErrors(errs)
    if (Object.keys(errs).length) return
    setPwSaving(true)
    clearMsg()
    try {
      const res = await api.post('/api/profile/password', { currentPassword: pw.current, newPassword: pw.next })
      // The old token stops working when the password changes; keep this device signed in with the new one.
      if (res.data?.token) await replaceToken(res.data.token)
      setPw({ current: '', next: '', confirm: '' })
      say('password', 'ok', 'Password updated.')
    } catch (e) {
      say('password', 'bad', formatApiError(e))
    } finally {
      setPwSaving(false)
    }
  }

  async function pickAvatar() {
    clearMsg()
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) {
      say('photo', 'bad', 'Allow photo access to change your profile picture.')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
      base64: true,
    })
    if (result.canceled || !result.assets?.[0]?.base64) return
    const asset = result.assets[0]
    const dataUrl = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
    if (dataUrl.length > 2_000_000) {
      say('photo', 'bad', 'Image too large. Please choose a smaller picture.')
      return
    }
    setAvatarBusy(true)
    try {
      await api.put('/api/profile/avatar', { avatarUrl: dataUrl })
      setData({ ...profile, avatarUrl: dataUrl })
      say('photo', 'ok', 'Profile photo updated.')
    } catch (e) {
      say('photo', 'bad', formatApiError(e))
    } finally {
      setAvatarBusy(false)
    }
  }

  function removeAvatar() {
    Alert.alert(tp('Remove your profile photo?'), '', [
      { text: tp('Cancel'), style: 'cancel' },
      {
        text: tp('Remove photo'),
        style: 'destructive',
        onPress: async () => {
          setAvatarBusy(true)
          clearMsg()
          try {
            await api.delete('/api/profile/avatar')
            setData({ ...profile, avatarUrl: null })
            say('photo', 'ok', 'Profile photo removed.')
          } catch (e) {
            say('photo', 'bad', formatApiError(e))
          } finally {
            setAvatarBusy(false)
          }
        },
      },
    ])
  }

  function confirmLogout() {
    Alert.alert(tp('Sign out?'), tp('You will need to sign in again.'), [
      { text: tp('Cancel'), style: 'cancel' },
      { text: tp('Sign out'), style: 'destructive', onPress: logout },
    ])
  }

  function closeDelete() {
    setDeleteOpen(false)
    setDeletePw('')
    clearMsg()
  }

  function deleteAccount() {
    if (!deletePw) {
      say('delete', 'bad', 'Enter your password to confirm account deletion.')
      return
    }
    Alert.alert(tp('Delete account'), tp('This permanently deletes your account and all associated order history. This cannot be undone. Continue?'), [
      { text: tp('Cancel'), style: 'cancel' },
      {
        text: tp('Delete permanently'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true)
          clearMsg()
          try {
            await api.post('/api/profile/delete', { password: deletePw })
            logout()
          } catch (e) {
            say('delete', 'bad', formatApiError(e))
          } finally {
            setDeleting(false)
          }
        },
      },
    ])
  }

  if (loading) return <Loading />
  if (!profile) return <Screen><ErrorBox message={error || 'Could not load your profile.'} onRetry={reload} /></Screen>

  const initials = String(profile.name || '?')
    .split(' ')
    .filter(Boolean)
    .map((s) => s[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const rows = Array.isArray(orders) ? orders : []
  const status = (o) => String(o.orderStatus || '').toLowerCase()
  const figures = [
    ['Total Orders', String(rows.length)],
    ['Total Spent', format(rows.reduce((sum, o) => sum + Number(o.totalPrice || 0), 0))],
    ['Completed', String(rows.filter((o) => status(o).includes('deliver')).length)],
    ['Pending', String(rows.filter((o) => !status(o).includes('deliver') && !status(o).includes('cancel')).length)],
  ]
  // Staff accounts say what they are; a customer's screen doesn't need to.
  const roleLine = isCustomer ? null : tp(role)
  const memberLine = profile.createdAt ? `${tp('Member since')} ${formatDate(profile.createdAt)}` : null
  const chevron = isRtl ? 'chevron-back' : 'chevron-forward'

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={() => {
        refresh()
        if (isCustomer) refreshOrders()
      }}
    >
      {/* Who you are, and (for shoppers) what you've ordered. */}
      <Card>
        <View style={styles.who}>
          {profile.avatarUrl ? (
            <Image source={{ uri: profile.avatarUrl }} style={styles.avatar} accessibilityLabel={tp('Profile photo')} />
          ) : (
            <View style={[styles.avatar, styles.initials]}>
              <Text style={styles.initialsText}>{initials}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{profile.name}</Text>
            {roleLine || memberLine ? (
              <Text style={styles.meta}>{[roleLine, memberLine].filter(Boolean).join(' · ')}</Text>
            ) : null}
          </View>
        </View>
        <View style={styles.photoActions}>
          <Button title="Change photo" icon="camera-outline" variant="secondary" small onPress={pickAvatar} loading={avatarBusy} />
          {profile.avatarUrl ? <TextLink label="Remove photo" danger onPress={removeAvatar} /> : null}
        </View>
        <Note msg={msg} at="photo" />

        {isCustomer ? (
          <View style={styles.figures}>
            <View style={styles.figureGrid}>
              {figures.map(([label, value]) => (
                <View key={label} style={styles.figure}>
                  <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit>
                    {value}
                  </Text>
                  <Text style={styles.figureLabel}>{tp(label)}</Text>
                </View>
              ))}
            </View>
            {rows.length ? (
              <TextLink label="See my orders" onPress={() => navigation.navigate('MyOrders')} />
            ) : (
              <TextLink label="See all products" onPress={() => navigation.navigate('Shop')} />
            )}
          </View>
        ) : null}
      </Card>

      <Card>
        <CardHead
          icon="person-outline"
          title="Personal info"
          right={
            !editing ? (
              <Button
                title="Edit"
                icon="create-outline"
                variant="secondary"
                small
                onPress={() => {
                  setEditing(true)
                  clearMsg()
                }}
              />
            ) : null
          }
        />
        {editing ? (
          <>
            <Input label="Name" value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v }))} autoCapitalize="words" error={formErrors.name} />
            <Input label="Phone" value={form.phoneNumber} onChangeText={(v) => setForm((f) => ({ ...f, phoneNumber: v }))} keyboardType="phone-pad" ltr error={formErrors.phoneNumber} />
            <Input label="Address" value={form.address} onChangeText={(v) => setForm((f) => ({ ...f, address: v }))} multiline autoCapitalize="sentences" error={formErrors.address} />
            <View style={styles.btnRow}>
              <Button title={saving ? 'Saving...' : 'Save profile'} style={{ flex: 1 }} onPress={saveProfile} loading={saving} />
              <Button
                title="Cancel"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => {
                  setEditing(false)
                  setFormErrors({})
                  clearMsg()
                }}
              />
            </View>
          </>
        ) : (
          <View>
            <Detail label="Name" value={profile.name} />
            <Detail label="Email" value={profile.email} ltr />
            <Detail label="Phone" value={profile.phoneNumber} ltr />
            <Detail label="Address" value={profile.address} last />
          </View>
        )}
        <Note msg={msg} at="profile" />
      </Card>

      <Card>
        <CardHead icon="lock-closed-outline" title="Change password" />
        <Text style={styles.muted}>{tp('Use a strong password for your account.')}</Text>
        <Input label="Current password" value={pw.current} onChangeText={(v) => setPw((p) => ({ ...p, current: v }))} secure error={pwErrors.current} />
        <Input label="New password" value={pw.next} onChangeText={(v) => setPw((p) => ({ ...p, next: v }))} secure error={pwErrors.next} />
        <Input label="Confirm new password" value={pw.confirm} onChangeText={(v) => setPw((p) => ({ ...p, confirm: v }))} secure error={pwErrors.confirm} />
        <Button title={pwSaving ? 'Updating...' : 'Update password'} onPress={changePassword} loading={pwSaving} />
        <Note msg={msg} at="password" />
      </Card>

      {isCustomer ? (
        <>
          <SectionTitle>{tp('My shopping')}</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {[
              ['Favourites', 'heart-outline', tp('My favourites'), favouriteIds.length],
              ['Notifications', 'notifications-outline', tp('Notifications'), unread],
              ['Vouchers', 'pricetags-outline', tp('Vouchers'), 0],
              ['Addresses', 'location-outline', tp('My addresses'), 0],
              ['Policies', 'document-text-outline', tp('Store policies'), 0],
            ].map(([screen, icon, label, count], i) => (
              <Pressable
                key={screen}
                onPress={() => navigation.navigate(screen)}
                style={[styles.menuRow, i > 0 && styles.menuBorder]}
                accessibilityRole="button"
              >
                <Ionicons name={icon} size={21} color={colors.goldText} />
                <Text style={styles.menuText}>{label}</Text>
                {count ? (
                  <View style={[styles.menuBadge, screen === 'Notifications' && { backgroundColor: colors.danger }]}>
                    <Text style={[styles.menuBadgeText, screen === 'Notifications' && { color: '#fff' }]}>{count}</Text>
                  </View>
                ) : null}
                <Ionicons name={chevron} size={18} color={colors.muted} />
              </Pressable>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle>{t('profile.language')}</SectionTitle>
      <Card>
        <View style={styles.btnRow}>
          <Button title={t('profile.arabic')} variant={lang === 'ar' ? 'primary' : 'secondary'} style={{ flex: 1 }} onPress={() => setLanguage('ar')} />
          <Button title={t('profile.english')} variant={lang === 'en' ? 'primary' : 'secondary'} style={{ flex: 1 }} onPress={() => setLanguage('en')} />
        </View>
      </Card>

      <ContactCard />
      <View style={{ marginTop: 14, marginBottom: 14 }}>
        <SocialLinks />
      </View>

      <Button title="Sign out" icon="log-out-outline" variant="secondary" onPress={confirmLogout} style={{ marginBottom: 12 }} />

      {/* Deleting the account: closed until asked for, so it is never one slip away. */}
      <Card>
        <CardHead icon="trash-outline" title="Delete account" />
        <Text style={styles.muted}>
          {tp('Permanently remove your account, profile details, and order history. This action cannot be undone.')}
        </Text>
        {deleteOpen ? (
          <>
            <Input label="Confirm with your password" value={deletePw} onChangeText={setDeletePw} secure />
            <View style={styles.btnRow}>
              <Button title={deleting ? 'Deleting...' : 'Delete permanently'} variant="danger" style={{ flex: 1 }} onPress={deleteAccount} loading={deleting} />
              <Button title="Cancel" variant="secondary" style={{ flex: 1 }} onPress={closeDelete} />
            </View>
          </>
        ) : (
          <Pressable
            onPress={() => {
              clearMsg()
              setDeleteOpen(true)
            }}
            style={({ pressed }) => [styles.dangerButton, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
          >
            <Text style={styles.dangerButtonText}>{tp('Delete my account')}</Text>
          </Pressable>
        )}
        <Note msg={msg} at="delete" />
      </Card>

      {__DEV__ ? <Text style={styles.footer}>Server: {API_URL}</Text> : null}
    </Screen>
  )
}

function CardHead({ icon, title, right }) {
  return (
    <View style={styles.cardHead}>
      <View style={styles.cardTitleRow}>
        <Ionicons name={icon} size={20} color={colors.goldText} />
        <Text style={styles.cardTitle}>{tp(title)}</Text>
      </View>
      {right}
    </View>
  )
}

function Detail({ label, value, ltr, last }) {
  return (
    <View style={[styles.detail, last && { borderBottomWidth: 0, paddingBottom: 0 }]}>
      <Text style={styles.detailLabel}>{tp(label)}</Text>
      <Text style={[styles.detailValue, ltr && { writingDirection: 'ltr' }]} selectable>
        {/* Keep a leading "+" in place when the screen is right to left. */}
        {ltr && value ? '‎' + value : value || '—'}
      </Text>
    </View>
  )
}

function TextLink({ label, onPress, danger }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={styles.textLink}>
      <Text style={[styles.textLinkText, danger && { color: colors.danger }]}>{tp(label)}</Text>
    </Pressable>
  )
}

function Note({ msg, at }) {
  if (msg.at !== at || !msg.text) return null
  const ok = msg.kind === 'ok'
  return (
    <View style={[styles.note, { backgroundColor: ok ? colors.successSoft : colors.dangerSoft }]} accessibilityLiveRegion="polite">
      <Text style={{ color: ok ? colors.success : colors.danger, fontFamily: fonts.medium }}>{tp(msg.text)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 80, height: 80, borderRadius: 40, borderWidth: 1, borderColor: colors.border },
  initials: { backgroundColor: colors.ink, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontSize: 26, fontFamily: fonts.semibold, color: colors.goldLight },
  name: { fontSize: 22, fontFamily: fonts.bold, color: colors.text, textAlign: 'left' },
  meta: { marginTop: 2, fontSize: 13, fontFamily: fonts.regular, color: colors.textSoft, textAlign: 'left' },
  photoActions: { marginTop: 14, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },

  figures: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  figureGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 },
  figure: { width: '50%' },
  figureValue: { fontSize: 22, fontFamily: fonts.semibold, color: colors.text, textAlign: 'left', fontVariant: ['tabular-nums'] },
  figureLabel: { marginTop: 2, fontSize: 13, fontFamily: fonts.regular, color: colors.textSoft, textAlign: 'left' },

  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  cardTitle: { fontSize: 18, fontFamily: fonts.semibold, color: colors.text },
  muted: { color: colors.textSoft, fontFamily: fonts.regular, lineHeight: 22, marginBottom: 12, textAlign: 'left' },

  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailLabel: { color: colors.textSoft, fontFamily: fonts.regular, fontSize: 14 },
  detailValue: { flex: 1, textAlign: 'right', color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },

  btnRow: { flexDirection: 'row', gap: 10 },
  textLink: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  textLinkText: { color: colors.goldText, fontFamily: fonts.semibold, fontSize: 15 },
  note: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.sm },

  dangerButton: {
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerButtonText: { color: colors.danger, fontFamily: fonts.semibold, fontSize: 15 },

  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 },
  menuBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  menuText: { flex: 1, fontFamily: fonts.medium, fontSize: 15, color: colors.text, textAlign: 'left' },
  menuBadge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  menuBadgeText: { fontFamily: fonts.bold, fontSize: 11, color: colors.ink },
  footer: { color: colors.muted, fontSize: 11, textAlign: 'center', marginTop: 24 },
})
