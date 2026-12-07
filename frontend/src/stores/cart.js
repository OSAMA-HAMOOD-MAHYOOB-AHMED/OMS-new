import { defineStore } from 'pinia'

// Each account keeps its own cart on this device, so signing out and back in keeps it.
// Visitors who are not signed in use the guest cart; it moves into the account at sign-in.
const GUEST_KEY = 'oms_cart'
const AUTH_KEY = 'oms_auth'
const keyFor = (email) => (email ? `${GUEST_KEY}:${String(email).toLowerCase()}` : GUEST_KEY)

function readItems(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || 'null')
    return Array.isArray(parsed?.items) ? parsed.items : []
  } catch {
    localStorage.removeItem(key)
    return []
  }
}

/** The signed-in account's email, read from the saved sign-in (avoids importing the auth store). */
function signedInEmail() {
  try {
    const saved = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')
    return saved?.token && saved?.email ? String(saved.email).toLowerCase() : null
  } catch {
    return null
  }
}

export const useCartStore = defineStore('cart', {
  state: () => ({
    items: [],
    // Whose cart is loaded: an email, or null for the guest cart.
    owner: null,
  }),
  actions: {
    /** Load the cart that belongs to whoever is signed in right now. */
    hydrate() {
      const email = signedInEmail()
      if (email !== this.owner) this.switchTo(email)
      else this.items = readItems(keyFor(this.owner))
    },
    /**
     * Switch to an account's cart (or the guest cart when email is empty). Items added before
     * signing in are added to the account's cart, so nothing is lost.
     */
    switchTo(email) {
      const next = email ? String(email).toLowerCase() : null
      const items = readItems(keyFor(next))
      if (next) {
        const guest = readItems(GUEST_KEY)
        for (const g of guest) {
          const same = items.find((x) => x.productID === g.productID)
          if (same) same.quantity += g.quantity
          else items.push(g)
        }
        if (guest.length) localStorage.removeItem(GUEST_KEY)
      }
      this.owner = next
      this.items = items
      this.persist()
    },
    persist() {
      localStorage.setItem(keyFor(this.owner), JSON.stringify({ items: this.items }))
    },
    add(product, qty = 1) {
      const existing = this.items.find((x) => x.productID === product.productID)
      if (existing) existing.quantity += qty
      else this.items.push({
        productID: product.productID,
        name: product.name,
        nameAr: product.nameAr || null,
        price: product.price,
        quantity: qty,
        imageUrl: product.imageUrl || null,
      })
      this.persist()
    },
    remove(productID) {
      this.items = this.items.filter((x) => x.productID !== productID)
      this.persist()
    },
    setQuantity(productID, quantity) {
      const it = this.items.find((x) => x.productID === productID)
      if (!it) return
      it.quantity = Math.max(1, Number(quantity) || 1)
      this.persist()
    },
    clear() {
      this.items = []
      this.persist()
    },
    setItems(items) {
      this.items = Array.isArray(items) ? items : []
      this.persist()
    },
  },
  getters: {
    total: (s) => s.items.reduce((acc, i) => acc + i.price * i.quantity, 0),
  },
})
