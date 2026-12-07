import { useFocusEffect } from '@react-navigation/native'
import { setStatusBarStyle } from 'expo-status-bar'
import { useCallback, useState } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { api } from '../../api/client'
import { formatApiError } from '../../utils/apiError'
import { Button, Card, ErrorBox, InfoBox, Input, Screen } from '../../components/ui'
import { APP_NAME } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { colors, fonts } from '../../theme'
import { logo } from '../../utils/images'
import { tp } from '../../i18n'

export default function LoginScreen({ navigation, route }) {
  const { login, loginWithCode, sessionExpired, clearSessionExpired } = useAuth()
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark')
      return () => setStatusBarStyle('light')
    }, []),
  )
  const [mode, setMode] = useState('password')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(null)

  async function sendCode() {
    setError(null)
    setLoading(true)
    try {
      const res = await api.post('/api/auth/phone/request', { phone })
      setCodeSent(res.data.message)
    } catch (e) {
      setError(formatApiError(e))
    } finally {
      setLoading(false)
    }
  }

  async function verifyCode() {
    setError(null)
    setLoading(true)
    const res = await loginWithCode(phone, code)
    setLoading(false)
    if (res.status !== 'ok') setError(res.message)
  }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function onSubmit() {
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setLoading(true)
    setError(null)
    clearSessionExpired()
    const res = await login(email, password)
    setLoading(false)
    if (res.status === 'unverified') {
      navigation.navigate('VerifyPending', { email: res.email || email.trim().toLowerCase(), message: res.message })
    } else if (res.status === 'failed') {
      setError(res.message)
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
        <View style={styles.header}>
          <Image source={logo} style={styles.logo} resizeMode="contain" />
          <Text style={styles.brand}>{APP_NAME}</Text>
          <Text style={styles.tagline}>{tp('Phone accessories — order management')}</Text>
        </View>

        <Card>
          <Text style={styles.cardTitle}>{tp('Sign in')}</Text>
          {/* Why the visitor was sent here (checkout, favourites) beats an old "session expired" note. */}
          {route?.params?.reason ? (
            <InfoBox message={route.params.reason} />
          ) : sessionExpired ? (
            <InfoBox tone="warning" message={tp('Your session expired. Please sign in again.')} />
          ) : null}
          <View style={styles.modes}>
            {[
              ['password', tp('Password')],
              ['code', tp('Code to my phone')],
            ].map(([key, label]) => (
              <Pressable
                key={key}
                onPress={() => {
                  setMode(key)
                  setError(null)
                }}
                style={[styles.mode, mode === key && styles.modeOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === key }}
              >
                <Text style={[styles.modeText, mode === key && { color: colors.ink }]} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <ErrorBox message={error} />
          {mode === 'code' ? (
            <>
              <Input
                label={tp('Mobile number')}
                value={phone}
                onChangeText={setPhone}
                placeholder="05XXXXXXXX"
                keyboardType="phone-pad"
                ltr
                editable={!codeSent}
              />
              {codeSent ? (
                <>
                  <InfoBox tone="success" message={tp(codeSent)} />
                  <Input
                    label={tp('6-digit code')}
                    value={code}
                    onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    ltr
                    maxLength={6}
                    autoComplete="sms-otp"
                    textContentType="oneTimeCode"
                  />
                  <Text style={styles.forgot} onPress={() => { setCodeSent(null); setCode('') }}>
                    {tp('Use another number')}
                  </Text>
                  <Button title={tp('Sign in')} onPress={verifyCode} loading={loading} disabled={code.length !== 6} />
                </>
              ) : (
                <Button title={tp('Send code')} onPress={sendCode} loading={loading} />
              )}
            </>
          ) : (
          <>
          <Input
            label={tp('Email or phone number')}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com / 05XXXXXXXX"
            keyboardType="email-address"
            autoComplete="username"
            textContentType="username"
            ltr
          />
          <Input
            label={tp('Password')}
            value={password}
            onChangeText={setPassword}
            placeholder={tp('Your password')}
            secure
            noReveal
            autoComplete="password"
            onSubmitEditing={onSubmit}
            returnKeyType="go"
          />
          <Text
            style={styles.forgot}
            onPress={() => navigation.navigate('ForgotPassword', { email: email.includes('@') ? email.trim() : '' })}
          >
            {tp('Forgot password?')}
          </Text>
          <Button title={tp('Sign in')} onPress={onSubmit} loading={loading} />
          </>
          )}
        </Card>

        <View style={styles.footer}>
          <Text style={{ color: colors.textSoft }}>{tp('New customer?')}</Text>
          <Text style={styles.link} onPress={() => navigation.navigate('Register')}>
            {tp('Create an account')}
          </Text>
        </View>
      </Screen>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', backgroundColor: colors.sand2, borderRadius: 12, padding: 4, gap: 4, marginBottom: 14 },
  mode: { flex: 1, height: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  modeOn: { backgroundColor: '#fff' },
  modeText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.muted },
  forgot: { alignSelf: 'flex-end', color: colors.goldText, fontFamily: fonts.semibold, fontSize: 13, marginTop: -4, marginBottom: 12 },
  header: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 96, height: 96, borderRadius: 20, marginBottom: 12, backgroundColor: '#fff' },
  brand: { fontSize: 24, fontFamily: fonts.semibold, color: colors.text },
  tagline: { color: colors.textSoft, marginTop: 4 },
  cardTitle: { fontSize: 20, fontFamily: fonts.semibold, color: colors.text, marginBottom: 16 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  link: { color: colors.primary, fontWeight: '700' },
})
