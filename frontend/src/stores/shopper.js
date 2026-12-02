import { ref } from 'vue'
import { api } from '../api/client'

// Favourites (saved on the account, so they show on the site and in the app) and notifications.
export const favouriteIds = ref([])
export const notifications = ref([])
export const unreadCount = ref(0)
// Sold-out products the customer asked to hear about.
export const alertIds = ref([])

export async function loadAlerts() {
  try {
    const res = await api.get('/api/stock-alerts')
    alertIds.value = Array.isArray(res.data) ? res.data : []
  } catch {
    /* signed out */
  }
}

export async function toggleAlert(productID) {
  const on = alertIds.value.includes(productID)
  alertIds.value = on ? alertIds.value.filter((x) => x !== productID) : [...alertIds.value, productID]
  try {
    if (on) await api.delete(`/api/stock-alerts/${encodeURIComponent(productID)}`)
    else await api.put(`/api/stock-alerts/${encodeURIComponent(productID)}`)
  } catch {
    alertIds.value = on ? [...alertIds.value, productID] : alertIds.value.filter((x) => x !== productID)
  }
}

export function isFavourite(productID) {
  return favouriteIds.value.includes(productID)
}

export async function loadFavourites() {
  try {
    const res = await api.get('/api/favourites')
    favouriteIds.value = Array.isArray(res.data) ? res.data : []
  } catch {
    /* keep what we have */
  }
}

/** Adds or removes a favourite right away, and undoes it if the server says no. */
export async function toggleFavourite(productID) {
  const was = isFavourite(productID)
  favouriteIds.value = was ? favouriteIds.value.filter((x) => x !== productID) : [productID, ...favouriteIds.value]
  try {
    if (was) await api.delete(`/api/favourites/${encodeURIComponent(productID)}`)
    else await api.put(`/api/favourites/${encodeURIComponent(productID)}`)
  } catch {
    favouriteIds.value = was ? [productID, ...favouriteIds.value] : favouriteIds.value.filter((x) => x !== productID)
  }
}

export async function loadNotifications() {
  try {
    const res = await api.get('/api/notifications')
    notifications.value = res.data?.items || []
    unreadCount.value = res.data?.unread || 0
  } catch {
    /* offline or signed out */
  }
}

export async function markNotificationsRead(id = null) {
  const list = notifications.value
  notifications.value = list.map((n) => (id === null || n.notificationId === id ? { ...n, isRead: true } : n))
  unreadCount.value = notifications.value.filter((n) => !n.isRead).length
  try {
    await api.post(id === null ? '/api/notifications/read' : `/api/notifications/${id}/read`)
  } catch {
    /* it will show as unread again on the next refresh */
  }
}

let timer = null

/** Call when a customer signs in: loads favourites and checks for new notifications every minute. */
export function startShopper() {
  stopShopper()
  loadFavourites()
  loadNotifications()
  loadAlerts()
  timer = setInterval(() => {
    if (document.visibilityState === 'visible') loadNotifications()
  }, 60_000)
}

export function stopShopper() {
  if (timer) clearInterval(timer)
  timer = null
  favouriteIds.value = []
  alertIds.value = []
  notifications.value = []
  unreadCount.value = 0
}
