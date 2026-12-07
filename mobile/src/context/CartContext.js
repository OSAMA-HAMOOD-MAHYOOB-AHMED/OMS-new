import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { ROLES, useAuth } from './AuthContext'

// The cart is saved per signed-in email so switching accounts never mixes carts.
const CartContext = createContext(null)

function keyFor(email) {
  return `oms_cart_${String(email || 'guest').toLowerCase()}`
}

export function CartProvider({ children }) {
  const { session, role } = useAuth()
  const email = session?.email
  const [items, setItems] = useState([])
  const [loadedFor, setLoadedFor] = useState(null)
  // The last item added, for the small "added to cart" card. `at` makes each add a new notice.
  const [notice, setNotice] = useState(null)
  // Always the latest cart, so several adds in a row (order again) build on each other.
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    let cancelled = false
    AsyncStorage.getItem(keyFor(email))
      .then(async (raw) => {
        if (cancelled) return
        let parsed = raw ? JSON.parse(raw) : []
        if (!Array.isArray(parsed)) parsed = []
        // A customer who filled the cart before signing in keeps those items.
        if (email && role === ROLES.Customer) {
          const guestRaw = await AsyncStorage.getItem(keyFor(null)).catch(() => null)
          const guest = guestRaw ? JSON.parse(guestRaw) : []
          if (Array.isArray(guest) && guest.length) {
            for (const g of guest) {
              const at = parsed.findIndex((x) => x.productID === g.productID)
              const max = Number(g.stockLevel ?? Infinity)
              if (at >= 0) parsed[at] = { ...parsed[at], quantity: Math.min(parsed[at].quantity + g.quantity, max) }
              else parsed.push(g)
            }
            await AsyncStorage.setItem(keyFor(email), JSON.stringify(parsed)).catch(() => {})
            await AsyncStorage.removeItem(keyFor(null)).catch(() => {})
          }
        }
        if (cancelled) return
        setItems(parsed)
        setLoadedFor(email ?? null)
      })
      .catch(() => !cancelled && setItems([]))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email])

  const persist = useCallback(
    (next) => {
      itemsRef.current = next
      setItems(next)
      AsyncStorage.setItem(keyFor(email), JSON.stringify(next)).catch(() => {})
    },
    [email],
  )

  const add = useCallback(
    (product, qty = 1, { quiet = false } = {}) => {
      const items = itemsRef.current
      const existing = items.find((x) => x.productID === product.productID)
      const max = Number(product.stockLevel ?? Infinity)
      const next = existing
        ? items.map((x) =>
            x.productID === product.productID ? { ...x, quantity: Math.min(x.quantity + qty, max) } : x,
          )
        : [
            ...items,
            {
              productID: product.productID,
              name: product.name,
              nameAr: product.nameAr || null,
              price: product.price,
              category: product.category,
              imageUrl: product.imageUrl || null,
              stockLevel: product.stockLevel,
              quantity: Math.min(qty, max),
            },
          ]
      persist(next)
      if (!quiet) setNotice({ at: Date.now(), product, qty })
    },
    [persist],
  )
  const dismissNotice = useCallback(() => setNotice(null), [])

  const setQuantity = useCallback(
    (productID, quantity) => {
      persist(
        items.map((x) => {
          if (x.productID !== productID) return x
          const max = Number(x.stockLevel ?? Infinity)
          return { ...x, quantity: Math.max(1, Math.min(Number(quantity) || 1, max)) }
        }),
      )
    },
    [items, persist],
  )

  const remove = useCallback((productID) => persist(items.filter((x) => x.productID !== productID)), [items, persist])
  const clear = useCallback(() => persist([]), [persist])

  const value = useMemo(() => {
    const total = items.reduce((acc, i) => acc + i.price * i.quantity, 0)
    const count = items.reduce((acc, i) => acc + i.quantity, 0)
    return {
      items, total, count, add, setQuantity, remove, clear, notice, dismissNotice,
      loaded: loadedFor === (email ?? null),
    }
  }, [items, add, setQuantity, remove, clear, notice, dismissNotice, loadedFor, email])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
