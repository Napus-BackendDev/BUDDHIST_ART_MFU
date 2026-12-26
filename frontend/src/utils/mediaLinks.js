// Private pictures arrive as signed links that stop working after 15 minutes (OWASP audit F-08).

const PREFIX = '/api/v1/media/'
const PRIVATE_LINK = /\/api\/v1\/media\/p([0-9a-z]+)\./
const MARGIN_MS = 30 * 1000
const RETRY_MS = 60 * 1000

/** Milliseconds since 1970 when a private link expires, or 0 for every other address. */
export function privateLinkExpiry(value) {
  const match = PRIVATE_LINK.exec(String(value || ''))
  return match ? parseInt(match[1], 36) * 1000 : 0
}

export function needsRenewal(value, now = Date.now()) {
  const expiry = privateLinkExpiry(value)
  return expiry > 0 && expiry - now < MARGIN_MS
}

/** The API returns links without a host. Pages may be served from another host, so the API address is added. */
export function withMediaBase(value, base) {
  const host = String(base || '').replace(/\/$/, '')
  if (!host) return value
  if (typeof value === 'string') return value.startsWith(PREFIX) ? host + value : value
  if (Array.isArray(value)) {
    value.forEach((item, index) => { value[index] = withMediaBase(item, host) })
  } else if (value && Object.prototype.toString.call(value) === '[object Object]') {
    Object.keys(value).forEach(key => { value[key] = withMediaBase(value[key], host) })
  }
  return value
}

export async function renewMediaLink(value) {
  // Loaded on use: the API module itself needs withMediaBase from this file.
  const { default: Service } = await import('@/service/api')
  const response = await Service.media('renew', { url: value })
  return response.data.data.url
}

/** Renews private pictures that a page tries to load after their link has expired. */
export function installMediaRenewal(root = document) {
  const lastTry = new WeakMap()
  const onError = async event => {
    const image = event.target
    if (!image || image.tagName !== 'IMG') return
    const source = image.getAttribute('src')
    if (!privateLinkExpiry(source)) return
    const tried = lastTry.get(image)
    // A new link that fails too means the file is gone: let the page show its own fallback.
    if (tried && Date.now() - tried < RETRY_MS) return
    lastTry.set(image, Date.now())
    event.stopImmediatePropagation()
    try {
      const url = await renewMediaLink(source)
      if (image.getAttribute('src') === source) image.setAttribute('src', url)
    } catch (error) {
      if (image.getAttribute('src') === source) image.dispatchEvent(new window.Event('error'))
    }
  }
  root.addEventListener('error', onError, true)
  return () => root.removeEventListener('error', onError, true)
}

/** v-renew-background="url": the same for a picture shown as a CSS background, which reports no error. */
export const renewBackground = {
  beforeMount: updateBackground,
  updated(el, binding) { if (binding.value !== binding.oldValue) updateBackground(el, binding) }
}
async function updateBackground(el, { value }) {
  el.mediaSource = value
  if (!needsRenewal(value)) return
  try {
    const url = await renewMediaLink(value)
    if (el.mediaSource === value) el.style.backgroundImage = `url("${url}")`
  } catch (error) { /* The page keeps its empty background. */ }
}
