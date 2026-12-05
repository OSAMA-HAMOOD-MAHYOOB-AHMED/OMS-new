import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

import './style.css'

// The home hero enters once on the first load: its words wait for motion.js, 700 ms at most.
if (location.pathname === '/') {
  document.documentElement.classList.add('m-enter')
  setTimeout(() => document.documentElement.classList.add('m-enter-done'), 700)
}

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
