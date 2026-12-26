import { imageFileIssue } from '@/utils/imageFile'

export const MAX_NEWS_IMAGES = 12
export const NEWS_GALLERY_PAGE_SIZE = 6
export const NEWS_UPLOAD_BATCH_MAX_BYTES = 12 * 1024 * 1024

// Some systems report no type for .jfif files. The upload sends those as JPEG (see asUploadableImage).
export function isNewsImageFile(file) {
    if (!file) return false
    return !imageFileIssue(file.type ? file : { name: file.name, size: file.size, type: 'image/jpeg' })
}

export const asUploadableImage = file => (file.type || typeof File === 'undefined'
    ? file : new File([file], file.name, { type: 'image/jpeg' }))

export function takeAllowedNewsFiles(fileList, existingCount = 0, draftCount = 0, maxImages = MAX_NEWS_IMAGES) {
    const valid = Array.from(fileList || []).filter(isNewsImageFile)
    const remaining = Math.max(0, maxImages - existingCount - draftCount)
    return {
        accepted: valid.slice(0, remaining),
        rejectedCount: Math.max(0, valid.length - remaining),
        invalidCount: Array.from(fileList || []).length - valid.length
    }
}

export function buildNewsUploadBatches(images, newCoverIndex = null, maxBatchBytes = NEWS_UPLOAD_BATCH_MAX_BYTES) {
    if (!Array.isArray(images) || images.length === 0) return []
    const ordered = [...images]
    const hasNewCover = newCoverIndex !== null && newCoverIndex !== undefined && newCoverIndex >= 0 && newCoverIndex < ordered.length
    if (hasNewCover && newCoverIndex > 0) {
        const [cover] = ordered.splice(newCoverIndex, 1)
        ordered.unshift(cover)
    }

    const batches = []
    let current = []
    let currentBytes = 0
    for (const file of ordered) {
        const size = Number(file && file.size) || 0
        if (current.length > 0 && currentBytes + size > maxBatchBytes) {
            batches.push(current)
            current = [file]
            currentBytes = size
        } else {
            current.push(file)
            currentBytes += size
        }
    }
    if (current.length > 0) batches.push(current)

    return batches.map((files, index) => ({
        files,
        newCoverIndex: index === 0 && hasNewCover ? 0 : null
    }))
}
