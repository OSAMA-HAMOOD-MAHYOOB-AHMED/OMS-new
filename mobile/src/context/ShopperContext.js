import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '../api/client'
import { ROLES, useAuth } from './AuthContext'

// Favourites and notifications (saved on the account, same as the website),
// recently viewed products and recent searches (saved on the phone, separately for each account).
// Visitors who are not signed in get neither, so nobody sees what another person on this phone opened.
const ShopperContext = createContext(null)
const LEGACY_KEYS = ['oms_recent', 'oms_searches'] // older versions shared one list on the phone
const recentKey = (owner) => `oms_recent_${owner}`
const searchKey = (owner) => `oms_searches_${owner}`

export function ShopperProvider({ children }) {
  const { role, session } = useAuth()
  const isCustomer = role === ROLES.Customer && !!session?.token
  const [favouriteIds, setFavouriteIds] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unread, setUnread] = useState(0)
  const [recentIds, setRecentIds] = useState([])
  const [recentSearches, setRecentSearches] = useState([])
  // A voucher picked on the vouchers screen, applied at checkout.
  const [pendingCode, setPendingCode] = useState('')
  const [alertIds, setAlertIds] = useState([])
  const favRef = useRef([])
  favRef.current = favouriteIds
  // Whose lists are loaded: the signed-in customer's email, or null for nobody.
  const owner = isCustomer && session?.email ? String(session.email).toLowerCase() : null
  const ownerRef = useRef(owner)
  ownerRef.current = owner

  useEffect(() => {
    AsyncStorage.multiRemove(LEGACY_KEYS).catch(() => {})
  }, [])

  useEffect(() => {
    setRecentIds([])
    setRecentSearches([])
    if (!owner) return undefined
    let alive = true
    AsyncStorage.multiGet([recentKey(owner), searchKey(owner)])
      .then(([[, r], [, s]]) => {
        if (!alive) return
        const recent = r ? JSON.parse(r) : []
        const searches = s ? JSON.parse(s) : []
        setRecentIds(Array.isArray(recent) ? recent : [])
        setRecentSearches(Array.isArray(searches) ? searches : [])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [owner])

  const loadFavourites = useCallback(async () => {
    try {
      const { data } = await api.get('/api/favourites')
      setFavouriteIds(Array.isArray(data) ? data : [])
    } catch {
      /* keep what we have */
    }
  }, [])

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/api/notifications')
      setNotifications(data?.items || [])
      setUnread(data?.unread || 0)
    } catch {
      /* offline */
    }
  }, [])

  // Load on sign-in, then check for new notifications every minute while the app is open.
  useEffect(() => {
    if (!isCustomer) {
      setFavouriteIds([])
      setNotifications([])
      setUnread(0)
      return undefined
    }
    loadFavourites()
    loadNotifications()
    api
      .get('/api/stock-alerts')
      .then((r) => setAlertIds(Array.isArray(r.data) ? r.data : []))
      .catch(() => {})
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') loadNotifications()
    }, 60_000)
    const sub = AppState.addEventListener('change', (s) => s === 'active' && loadNotifications())
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [isCustomer, loadFavourites, loadNotifications])

  const isFavourite = useCallback((id) => favouriteIds.includes(id), [favouriteIds])

  const toggleFavourite = useCallback(async (id) => {
    const was = favRef.current.includes(id)
    setFavouriteIds((list) => (was ? list.filter((x) => x !== id) : [id, ...list]))
    try {
      if (was) await api.delete(`/api/favourites/${encodeURIComponent(id)}`)
      else await api.put(`/api/favourites/${encodeURIComponent(id)}`)
    } catch {
      setFavouriteIds((list) => (was ? [id, ...list] : list.filter((x) => x !== id)))
    }
  }, [])

  const alertRef = useRef([])
  alertRef.current = alertIds
  const toggleAlert = useCallback(async (id) => {
    const was = alertRef.current.includes(id)
    setAlertIds((list) => (was ? list.filter((x) => x !== id) : [...list, id]))
    try {
      if (was) await api.delete(`/api/stock-alerts/${encodeURIComponent(id)}`)
      else await api.put(`/api/stock-alerts/${encodeURIComponent(id)}`)
    } catch {
      setAlertIds((list) => (was ? [...list, id] : list.filter((x) => x !== id)))
    }
  }, [])

  const markRead = useCallback(async (id = null) => {
    setNotifications((list) => list.map((n) => (id === null || n.notificationId === id ? { ...n, isRead: true } : n)))
    setUnread((u) => (id === null ? 0 : Math.max(0, u - 1)))
    try {
      await api.post(id === null ? '/api/notifications/read' : `/api/notifications/${id}/read`)
    } catch {
      /* shows as unread again on the next refresh */
    }
  }, [])

  const addRecent = useCallback((id) => {
    const who = ownerRef.current
    if (!id || !who) return
    setRecentIds((list) => {
      const next = [id, ...list.filter((x) => x !== id)].slice(0, 12)
      AsyncStorage.setItem(recentKey(who), JSON.stringify(next)).catch(() => {})
      return next
    })
  }, [])

  const clearRecent = useCallback(() => {
    const who = ownerRef.current
    setRecentIds([])
    if (who) AsyncStorage.removeItem(recentKey(who)).catch(() => {})
  }, [])

  const addSearch = useCallback((text) => {
    const who = ownerRef.current
    const q = String(text || '').trim()
    if (q.length < 2 || !who) return
    setRecentSearches((list) => {
      const next = [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6)
      AsyncStorage.setItem(searchKey(who), JSON.stringify(next)).catch(() => {})
      return next
    })
  }, [])

  const clearSearches = useCallback(() => {
    const who = ownerRef.current
    setRecentSearches([])
    if (who) AsyncStorage.removeItem(searchKey(who)).catch(() => {})
  }, [])

  const value = useMemo(
    () => ({
      isCustomer,
      favouriteIds,
      isFavourite,
      toggleFavourite,
      loadFavourites,
      notifications,
      unread,
      loadNotifications,
      markRead,
      recentIds,
      addRecent,
      clearRecent,
      recentSearches,
      addSearch,
      clearSearches,
      pendingCode,
      setPendingCode,
      alertIds,
      toggleAlert,
    }),
    [
      isCustomer,
      favouriteIds,
      isFavourite,
      toggleFavourite,
      loadFavourites,
      notifications,
      unread,
      loadNotifications,
      markRead,
      recentIds,
      addRecent,
      clearRecent,
      recentSearches,
      addSearch,
      clearSearches,
      pendingCode,
      alertIds,
      toggleAlert,
    ],
  )

  return <ShopperContext.Provider value={value}>{children}</ShopperContext.Provider>
}

export function useShopper() {
  return useContext(ShopperContext)
}
