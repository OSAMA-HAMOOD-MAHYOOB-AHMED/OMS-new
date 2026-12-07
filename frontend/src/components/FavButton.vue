<template>
  <button
    v-if="visible"
    class="fav"
    :class="[variant, { on }]"
    type="button"
    :aria-pressed="on ? 'true' : 'false'"
    :aria-label="on ? tp('Remove from favourites') : tp('Add to favourites')"
    :title="on ? tp('Remove from favourites') : tp('Add to favourites')"
    @click.prevent.stop="toggle"
  >
    <svg viewBox="0 0 24 24" :width="size" :height="size" aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.6-9.3-9.6C1.6 7.6 3.8 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.9 1.3-1.8 2.9-2.9 4.9-2.9 3.3 0 5.5 3.1 4.4 6.4-1.8 5-9.3 9.6-9.3 9.6z"
        :fill="on ? 'currentColor' : 'none'"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
    </svg>
    <span v-if="label" class="label">{{ on ? tp('Saved') : tp('Save') }}</span>
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { isFavourite, toggleFavourite } from '../stores/shopper'
import { useI18n } from '../i18n'

const props = defineProps({
  productId: { type: String, required: true },
  variant: { type: String, default: 'overlay' }, // overlay (on a photo) | inline
  size: { type: Number, default: 20 },
  label: { type: Boolean, default: false },
})

const { tp } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

// Shoppers only: guests are sent to sign in, staff don't see it.
const visible = computed(() => !auth.token || auth.role === 'Customer')
const on = computed(() => !!auth.token && isFavourite(props.productId))

function toggle() {
  if (!auth.token) {
    router.push({ name: 'login', query: { next: route.fullPath } })
    return
  }
  toggleFavourite(props.productId)
}
</script>

<style scoped>
.fav {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0;
  cursor: pointer;
  color: var(--ink);
  transition: transform 0.15s, color 0.15s;
}
.fav:active {
  transform: scale(0.9);
}
.fav.on {
  color: var(--danger);
}
.overlay {
  width: 44px;
  height: 44px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 3px 10px rgba(20, 20, 20, 0.14);
}
.inline {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  background: #fff;
  border: 1px solid var(--border-strong);
  font-size: 14px;
  font-weight: 600;
}
.inline:hover {
  background: var(--sand-2);
}
</style>
