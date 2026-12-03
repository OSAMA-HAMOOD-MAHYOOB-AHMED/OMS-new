import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import ContactCard from '../../components/ContactCard'
import SocialLinks from '../../components/SocialLinks'
import { Card, Screen, SectionTitle } from '../../components/ui'
import { tp, useI18n } from '../../i18n'
import { colors, fonts } from '../../theme'

/** Same as the website's "Contact us" page: store contact details, the assistant, social accounts. */
export default function ContactScreen({ navigation }) {
  const { lang } = useI18n()
  return (
    <Screen>
      <ContactCard />

      <SectionTitle>{tp('Need help?')}</SectionTitle>
      <Card>
        <Pressable onPress={() => navigation.navigate('Chat')} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]} accessibilityRole="button">
          <View style={styles.icon}>
            <Ionicons name="chatbubbles-outline" size={20} color={colors.goldText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{tp('Ask our assistant')}</Text>
            <Text style={styles.sub}>{tp('Answers about products, delivery and your orders.')}</Text>
          </View>
          <Ionicons name={lang === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />
        </Pressable>
        <Pressable
          onPress={() => navigation.navigate('Policies')}
          style={({ pressed }) => [styles.row, styles.border, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <View style={styles.icon}>
            <Ionicons name="document-text-outline" size={20} color={colors.goldText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{tp('Store policies')}</Text>
            <Text style={styles.sub}>{tp('Returns, delivery and terms.')}</Text>
          </View>
          <Ionicons name={lang === 'ar' ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />
        </Pressable>
      </Card>

      <View style={{ marginTop: 18 }}>
        <SocialLinks />
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  border: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, textAlign: 'left' },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSoft, textAlign: 'left' },
})
