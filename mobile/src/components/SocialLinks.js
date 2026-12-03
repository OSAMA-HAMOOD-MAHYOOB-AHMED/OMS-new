import { Ionicons } from '@expo/vector-icons'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { socialLinks, useSettings } from '../api/settings'
import { tp } from '../i18n'
import { colors, fonts } from '../theme'

/**
 * The store's social accounts as round icons (a phone has no room for names), plus the
 * commercial registration and the Saudi Business Center link. Hidden when none are set.
 * `dark` is for the black side menu.
 */
export default function SocialLinks({ dark = false, legal = true, title = true }) {
  const s = useSettings()
  const links = socialLinks(s)
  const showLegal = legal && (s.crNumber || s.businessCenterUrl)
  if (!links.length && !showLegal) return null
  const open = (url) => Linking.openURL(url).catch(() => {})

  return (
    <View style={{ gap: 10 }}>
      {links.length ? (
        <>
          {title ? <Text style={[styles.title, dark && { color: colors.nightText }]}>{tp('Follow us')}</Text> : null}
          <View style={styles.row}>
            {links.map((l) => (
              <Pressable
                key={l.name}
                onPress={() => open(l.url)}
                style={({ pressed }) => [styles.icon, dark && styles.iconDark, pressed && { opacity: 0.7 }]}
                accessibilityRole="link"
                accessibilityLabel={l.name}
                hitSlop={4}
              >
                <Ionicons name={l.icon} size={20} color={dark ? colors.goldLight : colors.ink} />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
      {showLegal ? (
        <View style={{ gap: 6 }}>
          {s.crNumber ? (
            <Text style={[styles.legal, dark && { color: colors.nightText }]}>
              {tp('Commercial registration')}: {`⁦${s.crNumber}⁩`}
            </Text>
          ) : null}
          {s.businessCenterUrl ? (
            <Pressable onPress={() => open(s.businessCenterUrl)} style={styles.verified} accessibilityRole="link">
              <Ionicons name="shield-checkmark-outline" size={16} color={dark ? colors.goldLight : colors.goldText} />
              <Text style={[styles.legal, { color: dark ? colors.goldLight : colors.goldText }]}>
                {tp('Authenticated by the Saudi Business Center')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textSoft, textAlign: 'left' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconDark: { backgroundColor: colors.night2, borderColor: colors.nightBorder },
  legal: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSoft, textAlign: 'left' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 6 },
})
