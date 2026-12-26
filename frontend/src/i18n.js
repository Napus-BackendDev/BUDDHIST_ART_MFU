import { createI18n } from 'vue-i18n'

import en from './store/lang/en'
import th from './store/lang/th'

const messages = {
  en: en,
  th: th
}

export default createI18n({
  legacy: true,
  globalInjection: true,
  locale: localStorage.getItem('lang') || 'th',
  fallbackLocale: 'th',
  messages,
})

function getBrowserLocale() {
  const navigatorLocale =
    navigator.languages !== undefined ?
    navigator.languages[0] :
    navigator.language

  if (!navigatorLocale) {
    return undefined
  }

  return navigatorLocale.trim().split(/-|_/)[0]
}
