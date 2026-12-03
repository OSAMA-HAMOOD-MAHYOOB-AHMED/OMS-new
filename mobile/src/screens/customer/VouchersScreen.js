import { Ionicons } from '@expo/vector-icons'
import { Pressable, Share, StyleSheet, Text, View } from 'react-native'
import { useApi } from '../../api/useApi'
import { Empty, ErrorBox, Loading, Screen } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useCurrency } from '../../context/CurrencyContext'
import { useShopper } from '../../context/ShopperContext'
import { tp, useI18n } from '../../i18n'
import { colors, fonts, radius } from '../../theme'
import { formatDate } from '../../utils/format'

/** Discount codes the store shows publicly; "Use now" applies one at checkout. */
export default function VouchersScreen({ navigation }) {
  const { textAlign } = useI18n()
  const { format } = useCurrency()
  const { setPendingCode } = useShopper()
  const { role } = useAuth()
  const { data, error, loading, refreshing, refresh, reload } = useApi('/api/vouchers', { initial: [] })

  if (loading) return <Loading />

  // Long-press the code to copy it; Share sends it to a friend.
  function share(v) {
    Share.share({ message: `${v.code} — ${v.percent}% ${tp('off')}` }).catch(() => {})
  }

  function use(code) {
    setPendingCode(code)
    navigation.navigate(role ? 'CustomerHome' : 'GuestHome', { screen: 'Cart' })
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Text style={[styles.sub, { textAlign }]}>
        {tp('Discount codes you can use at checkout. Copy a code, or tap Use now to apply it to your cart.')}
      </Text>
      <ErrorBox message={error} onRetry={reload} />
      {(data || []).length === 0 && !error ? (
        <Empty icon="pricetags-outline" title="No vouchers right now. Check back soon, or see today’s offers." />
      ) : null}
      {(data || []).map((v) => (
        <View key={v.code} style={styles.ticket}>
          <View style={styles.left}>
            <Text style={styles.pct}>{`‎${v.percent}%`}</Text>
            <Text style={styles.off}>{tp('off')}</Text>
          </View>
          <View style={styles.right}>
            <Text style={[styles.code, { textAlign: 'left' }]} selectable>
              {v.code}
            </Text>
            <Text style={[styles.cond, { textAlign }]}>
              {v.minSubtotal > 0 ? `${tp('Min. spend')} ${format(v.minSubtotal)}` : tp('No minimum spend')}
            </Text>
            <Text style={[styles.cond, { textAlign }]}>
              {v.expiresAt ? `${tp('Valid until')} ${formatDate(v.expiresAt)}` : tp('No expiry date')}
            </Text>
            <View style={styles.btns}>
              <Pressable onPress={() => share(v)} style={styles.ghost} hitSlop={4}>
                <Ionicons name="share-social-outline" size={15} color={colors.ink} />
                <Text style={styles.ghostText}>{tp('Share')}</Text>
              </Pressable>
              <Pressable onPress={() => use(v.code)} style={styles.gold} hitSlop={4}>
                <Text style={styles.goldText}>{tp('Use now')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  sub: { fontFamily: fonts.regular, color: colors.textSoft, fontSize: 13, lineHeight: 21, marginBottom: 12 },
  ticket: {
    flexDirection: 'row',
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 12,
  },
  left: {
    width: 92,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    borderEndWidth: 2,
    borderStyle: 'dashed',
    borderEndColor: 'rgba(233,217,184,0.5)',
  },
  pct: { color: colors.gold, fontFamily: fonts.headingHeavy, fontSize: 24 },
  off: { color: '#E9D9B8', fontFamily: fonts.regular, fontSize: 12 },
  right: { flex: 1, padding: 12, gap: 2 },
  code: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 1, color: colors.text, writingDirection: 'ltr' },
  cond: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSoft },
  btns: { flexDirection: 'row', gap: 8, marginTop: 8 },
  ghost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  ghostText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.ink },
  gold: { height: 34, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.gold, justifyContent: 'center' },
  goldText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.ink },
})
