import "bootstrap/dist/css/bootstrap.min.css"
import "bootstrap/js/dist/dropdown"
import "bootstrap-icons/font/bootstrap-icons.css";

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'

const pinia = createPinia()
const app = createApp(App)

app.use(pinia)
app.use(router)

app.mount('#app')
