import { createApp } from 'vue'
import moment from 'moment'
import QrcodeVue from 'qrcode.vue'
import VueKonva from 'vue-konva'
import App from './App.vue'
import CoreUI from './coreui'
import router from './router/index'
import { iconsSet as icons } from './assets/icons/icons.js'
import i18n from './i18n.js'
import store from '@/store/store'
import i18nMixin from './mixins/i18nMixin.js'
import LoadingButton from './components/LoadingButton.vue'
import submissionImage from './directives/submissionImage'
import installModalKeyboard from './utils/modalKeyboard'
import { installMediaRenewal, renewBackground } from './utils/mediaLinks'

installMediaRenewal()

// "icons" is read by CIcon through $root.$options.
const app = createApp({ ...App, icons })
app.use(store)
app.use(i18n)
app.use(CoreUI, { except: ['CModal'] }) // installModalKeyboard adds it
app.use(VueKonva)
installModalKeyboard(app)
app.mixin(i18nMixin)
app.component('LoadingButton', LoadingButton)
app.component('qr-code', QrcodeVue)
app.directive('submission-image', submissionImage)
app.directive('renew-background', renewBackground)
app.config.globalProperties.moment = moment

// Restore session on load
store.dispatch('auth/supportReload')
store.dispatch('realtime/start')
window.addEventListener('session:expired', () => store.dispatch('auth/clearSession'))

app.use(router)
app.mount('#app')
