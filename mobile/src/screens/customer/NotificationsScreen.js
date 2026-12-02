import { Ionicons } from '@expo/vector-icons'
import { useCallback, useState } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Empty, Screen } from '../../components/ui'
import { useShopper } from '../../context/ShopperContext'
import { tp, useI18n } from '../../i18n'
import { colors, fonts, radius } from '../../theme'

function iconFor(n) {
  const s = n.titleEn.toLowerCase()
  if (s.includes('back in stock')) return ['notifications', colors.success, colors.successSoft]
  if (s.includes('cancel')) return ['close-circle', colors.danger, colors.dangerSoft]
  if (s.includes('return')) return ['return-down-back', '#9A3412', '#FFF7ED']
  if (s.includes('deliver')) return ['checkmark-circle', colors.success, colors.successSoft]
  if (s.includes('way')) return ['car', colors.goldText, colors.sand]
  if (s.includes('prepar')) return ['cube', colors.goldText, colors.sand]
  return ['receipt', colors.goldText, colors.sand]
}

function timeAgo(iso, lang) {
  const d = new Date(iso)
  const secs = Math.max(0, (Date.now() - d.getTime()) / 1000)
  const ar = lang === 'ar'
  if (secs < 60) return ar ? 'الآن' : 'just now'
  if (secs < 3600) {
    const m = Math.floor(secs / 60)
    return ar ? `قبل ${m} د` : `${m} min ago`
  }
  if (secs < 86400) {
    const h = Math.floor(secs / 3600)
    return ar ? `قبل ${h} س` : `${h} h ago`
  }
  const days = Math.floor(secs / 86400)
  if (days < 7) return ar ? `قبل ${days} يوم` : `${days} d ago`
  return d.toLocaleDateString(ar ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short' })
}

export default function NotificationsScreen({ navigation }) {
  const { lang, textAlign } = useI18n()
  const { notifications, unread, loadNotifications, markRead } = useShopper()
  const [refreshing, setRefreshing] = useState(false)

  useFocusEffect(
    useCallback(() => {
      loadNotifications()
    }, [loadNotifications]),
  )

  async function refresh() {
    setRefreshing(true)
    await loadNotifications()
    setRefreshing(false)
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {unread > 0 ? (
        <Pressable onPress={() => markRead()} style={styles.markAll} hitSlop={6}>
          <Ionicons name="checkmark-done" size={18} color={colors.goldText} />
          <Text style={styles.markAllText}>{tp('Mark all as read')}</Text>
        </Pressable>
      ) : null}

      {notifications.length === 0 ? (
        <Empty icon="notifications-outline" title="No notifications yet. We will let you know here when your order is updated." />
      ) : (
        notifications.map((n) => {
          const [icon, fg, bg] = iconFor(n)
          return (
            <Pressable
              key={n.notificationId}
              onPress={() => {
                if (!n.isRead) markRead(n.notificationId)
                if (n.productId) navigation.navigate('ProductDetails', { productID: n.productId })
                else if (n.orderId) navigation.navigate('CustomerHome', { screen: 'MyOrders' })
              }}
              style={({ pressed }) => [styles.item, !n.isRead && styles.unread, pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.icon, { backgroundColor: bg }]}>
                <Ionicons name={icon} size={22} color={fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { textAlign }]}>{lang === 'ar' ? n.titleAr : n.titleEn}</Text>
                <Text style={[styles.body, { textAlign }]}>{lang === 'ar' ? n.bodyAr : n.bodyEn}</Text>
                <Text style={[styles.when, { textAlign }]}>{timeAgo(n.createdAt, lang)}</Text>
              </View>
              {!n.isRead ? <View style={styles.dot} /> : null}
            </Pressable>
          )
        })
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  markAll: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', marginBottom: 10 },
  markAllText: { color: colors.goldText, fontFamily: fonts.semibold, fontSize: 13 },
  item: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: 10,
  },
  unread: { backgroundColor: '#FFFAF0', borderColor: 'rgba(184,145,79,0.35)' },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 21, color: colors.textSoft, marginTop: 2 },
  when: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, marginTop: 6 },
})
