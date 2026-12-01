<template>
  <section class="page">
    <header class="head">
      <h1 class="h1">{{ tp('My favourites') }}</h1>
      <p class="sub">{{ tp('Products you saved with the heart. They show on the website and in the app.') }}</p>
    </header>

    <div v-if="loading" class="grid" aria-busy="true">
      <div v-for="n in 4" :key="n" class="skeleton" />
    </div>

    <div v-else-if="!favourites.length" class="emptyBox">
      <span class="emptyIcon"><AppIcon name="heart" :size="34" /></span>
      <p>{{ tp('No favourites yet. Tap the heart on any product to save it here.') }}</p>
      <RouterLink class="darkBtn" :to="{ name: 'products' }">{{ t('orders.startShopping') }}</RouterLink>
    </div>

    <div v-else class="grid">
      <ProductCard v-for="p in favourites" :key="p.productID" :product="p" />
    </div>

    <section v-if="recent.length" class="block" aria-labelledby="recentTitle">
      <div class="blockHead">
        <h2 id="recentTitle" class="h2">{{ tp('Recently viewed') }}</h2>
        <button class="textBtn" type="button" @click="clearRecent">{{ tp('Clear') }}</button>
      </div>
      <div class="grid">
        <ProductCard v-for="p in recent" :key="p.productID" :product="p" />
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '../components/AppIcon.vue'
import ProductCard from '../components/ProductCard.vue'
import { catalog, loadCatalog, productsByIds } from '../stores/catalog'
import { favouriteIds, loadFavourites } from '../stores/shopper'
import { clearRecent, recentIds } from '../utils/recent'
import { useI18n } from '../i18n'

const { t, tp } = useI18n()
const loading = ref(true)

const favourites = computed(() => (catalog.value.length ? productsByIds(favouriteIds.value) : []))
const recent = computed(() => (catalog.value.length ? productsByIds(recentIds.value).slice(0, 8) : []))

onMounted(async () => {
  await Promise.all([loadCatalog(true), loadFavourites()])
  loading.value = false
})
</script>

<style scoped>
.page {
  display: grid;
  gap: 22px;
}
.h1 {
  margin: 0;
  font-size: 34px;
  font-weight: 800;
}
.sub {
  margin: 6px 0 0;
  color: var(--text);
}
.grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}
.skeleton {
  height: 360px;
  border-radius: 22px;
  background: linear-gradient(90deg, #f3efe7 25%, #faf7f1 50%, #f3efe7 75%);
  background-size: 200% 100%;
  animation: shimmer 1.2s infinite;
}
@keyframes shimmer {
  to {
    background-position: -200% 0;
  }
}
.emptyBox {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding: 48px 16px;
  border: 1px dashed var(--border-strong);
  border-radius: 22px;
  text-align: center;
}
.emptyBox p {
  margin: 0;
  color: var(--text);
}
.emptyIcon {
  width: 72px;
  height: 72px;
  border-radius: 36px;
  background: var(--sand-2);
  color: var(--gold-text);
  display: grid;
  place-items: center;
}
.darkBtn {
  display: inline-flex;
  align-items: center;
  height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  background: var(--ink);
  color: #fff;
  text-decoration: none;
  font-weight: 600;
}
.block {
  display: grid;
  gap: 14px;
}
.blockHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.h2 {
  margin: 0;
  font-family: var(--font-head);
  font-size: 22px;
}
.textBtn {
  border: 0;
  background: none;
  color: var(--gold-text);
  font-weight: 600;
  cursor: pointer;
}
@media (max-width: 1100px) {
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 900px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .h1 {
    font-size: 28px;
  }
}
</style>
