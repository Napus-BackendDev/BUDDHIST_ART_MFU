import { imageFileIssue, imageFileMessage } from '@/utils/imageFile'

export const orderImageError = (file, locale) => imageFileMessage(imageFileIssue(file), locale)
