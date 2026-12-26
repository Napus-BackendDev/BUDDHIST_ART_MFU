import { needsRenewal, renewMediaLink } from '@/utils/mediaLinks'

/** The address when it is http(s), otherwise ''. */
export function safeExternalUrl(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  try {
    const url = new URL(text, window.location.origin)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch (error) {
    return ''
  }
}

const open = value => {
  const url = safeExternalUrl(value)
  if (!url) return false
  window.open(url, '_blank', 'noopener,noreferrer')
  return true
}

/** The only way this app opens another page: http(s) only, and the new page cannot reach this one. */
export function openSafeExternalUrl(value) {
  if (!needsRenewal(value)) return open(value)
  return renewMediaLink(value).then(open, () => open(value))
}
