import { useEffect, useState } from 'react'
import { api } from './client'

// Store settings (contact, social accounts, legal details). Loaded once per app run and shared,
// so the side menu, the contact screen and the profile all show the same thing.
let cache = null
let pending = null
const listeners = new Set()

export function loadSettings(force = false) {
  if (cache && !force) return Promise.resolve(cache)
  if (!pending || force)
    pending = api
      .get('/api/settings')
      .then((res) => {
        cache = res.data || {}
        listeners.forEach((fn) => fn(cache))
        return cache
      })
      .catch(() => {
        pending = null
        return cache
      })
  return pending
}

export function useSettings() {
  const [data, setData] = useState(cache || {})
  useEffect(() => {
    listeners.add(setData)
    loadSettings().then((d) => d && setData(d))
    return () => listeners.delete(setData)
  }, [])
  return data
}

// Same rule as the website: a handle (with or without @) or a full link both work.
const SOCIALS = [
  ['Instagram', 'logo-instagram', 'instagram', 'https://instagram.com/'],
  ['Snapchat', 'logo-snapchat', 'snapchat', 'https://snapchat.com/add/'],
  ['TikTok', 'logo-tiktok', 'tiktok', 'https://tiktok.com/@'],
  ['X', 'logo-x', 'x', 'https://x.com/'],
]

export function socialLinks(s) {
  const handle = (v) => String(v || '').trim().replace(/^@/, '')
  return SOCIALS.filter(([, , key]) => handle(s?.[key])).map(([name, icon, key, base]) => {
    const v = String(s[key]).trim()
    return { name, icon, url: /^https?:\/\//.test(v) ? v : base + handle(v) }
  })
}
