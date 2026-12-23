import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import { initAnalytics } from './utils/analytics'

const app = createApp(App)

app.use(createPinia())

app.mount('#app')
initAnalytics()
