export const MAX_ARTWORK_FILE_BYTES = 10 * 1024 * 1024
export const MAX_ARTWORK_UPLOAD_IMAGES = 5
export const MAX_ARTWORK_DISPLAY_IMAGES = 3

const ARTWORK_IMAGE_MIME_RE = /^image\/(png|jpeg|jpg|pjpeg|jfif|webp)$/i
const ARTWORK_IMAGE_EXT_RE = /\.(png|jpe?g|jfif|webp)$/i

export function isSupportedArtworkImage(file) {
  if (!file) return false
  const type = String(file.type || '').trim()
  if (type) return ARTWORK_IMAGE_MIME_RE.test(type)
  return ARTWORK_IMAGE_EXT_RE.test(String(file.name || ''))
}

export async function readArtworkImage(file, locale) {
  const en = locale === 'en'
  if (!isSupportedArtworkImage(file)) {
    throw new Error(en ? 'Only PNG, JPG, JPEG, JFIF, or WEBP images are supported.' : 'รองรับเฉพาะภาพ PNG, JPG, JFIF หรือ WEBP')
  }
  if (file.size > MAX_ARTWORK_FILE_BYTES) {
    throw new Error(en ? 'Image size must not exceed 10 MB.' : 'ขนาดรูปภาพต้องไม่เกิน 10 MB')
  }
  return decodeImageFile(file, locale)
}

export function hasSelectedImages(vm) {
  if (!vm) return false
  return Array.isArray(vm.imageItems) ? vm.imageItems.length > 0 : Boolean(vm.imagePreview)
}

export function normalizeArtworkImages(artwork, resolveUrl = null) {
  if (!artwork || typeof artwork !== 'object') return []
  const raw = []
  if (Array.isArray(artwork.images) && artwork.images.length) {
    raw.push(...artwork.images)
  }
  if (artwork.image) {
    raw.unshift(artwork.image)
  }
  const unique = []
  const seen = new Set()
  for (const entry of raw) {
    if (typeof entry !== 'string' || !entry.trim()) continue
    const clean = entry.trim()
    if (seen.has(clean)) continue
    seen.add(clean)
    unique.push(typeof resolveUrl === 'function' ? resolveUrl(clean, unique.length) : clean)
  }
  return unique
}

export function publicArtworkImages(artwork, limitOrResolve = MAX_ARTWORK_DISPLAY_IMAGES, resolveUrl = null) {
  const limit = typeof limitOrResolve === 'number' ? limitOrResolve : MAX_ARTWORK_DISPLAY_IMAGES
  const resolver = typeof limitOrResolve === 'function' ? limitOrResolve : resolveUrl
  return normalizeArtworkImages(artwork, resolver).slice(0, Math.max(1, limit))
}

export function toArtworkImageItems(artwork, resolveUrl = null) {
  return normalizeArtworkImages(artwork).map((url, idx) => ({
    id: `existing-${idx}`,
    url,
    file: null,
    preview: typeof resolveUrl === 'function' ? resolveUrl(url, idx) : url
  }))
}

export function buildArtworkUploadFormData(artworkId, imageItems = [], includeExisting = false) {
  const formData = new FormData()
  formData.append('_id', artworkId)
  const existingUrls = []
  const files = []
  const imageOrder = []
  imageItems.slice(0, MAX_ARTWORK_UPLOAD_IMAGES).forEach((item) => {
    if (!item) return
    if (item.file instanceof File || item.file instanceof Blob) {
      imageOrder.push(`f:${files.length}`)
      files.push(item.file)
    } else if (typeof item.url === 'string' && item.url.trim()) {
      imageOrder.push(`e:${existingUrls.length}`)
      existingUrls.push(item.url.trim())
    }
  })
  if (includeExisting) {
    formData.append('existingImages', JSON.stringify(existingUrls))
    formData.append('imageOrder', JSON.stringify(imageOrder))
  }
  files.forEach(file => formData.append('image', file))
  return { formData, hasFiles: files.length > 0, existingUrls, imageOrder }
}

export function decodeImageFile(file, locale) {
  const en = locale === 'en'
  const invalid = () => new Error(en ? 'Unable to read this image. Please choose another file.' : 'ไม่สามารถอ่านรูปภาพนี้ได้ กรุณาเลือกไฟล์อื่น')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(invalid())
    reader.onload = () => {
      if (typeof reader.result !== 'string') { reject(invalid()); return }
      const image = new Image()
      image.onerror = () => reject(invalid())
      image.onload = () => image.naturalWidth > 0 && image.naturalHeight > 0 ? resolve(reader.result) : reject(invalid())
      image.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
