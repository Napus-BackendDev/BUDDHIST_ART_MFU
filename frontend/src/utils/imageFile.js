// The same rule as backend/middleware/uploadMiddleware.js, so a form refuses what the server would refuse.
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024
const MIME = /^image\/(jpeg|jpg|pjpeg|jfif|png|gif|webp)$/i
const EXTENSION = /\.(jpeg|jpg|jfif|png|gif|webp)$/i

/** '' when the file may be uploaded, otherwise 'type' or 'size'. */
export function imageFileIssue(file) {
  if (!file || !MIME.test(file.type || '') || !EXTENSION.test(file.name || '')) return 'type'
  return file.size > MAX_IMAGE_BYTES ? 'size' : ''
}

export function imageFileMessage(issue, locale) {
  const en = locale === 'en'
  if (issue === 'type') return en ? 'Only GIF, PNG, JPG, JPEG, JFIF, or WEBP images are supported.' : 'รองรับเฉพาะภาพ GIF, PNG, JPG, JFIF หรือ WEBP'
  if (issue === 'size') return en ? 'Image size must not exceed 10 MB.' : 'ขนาดรูปภาพต้องไม่เกิน 10 MB'
  return ''
}
