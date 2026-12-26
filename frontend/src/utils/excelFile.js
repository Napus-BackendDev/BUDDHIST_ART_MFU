import { safeExternalUrl } from '@/utils/externalUrl'

const FORMULA_START = /^[=+\-@\t\r]/
// A lone dash means "empty", and phone or plain numbers cannot call a function.
const HARMLESS = /^[+-][\d\s().-]*$/

/** Text that a spreadsheet program must never read as a formula (OWASP audit F-14). */
export const plainText = value => (typeof value === 'string' && FORMULA_START.test(value) && !HARMLESS.test(value) ? `'${value}` : value)

/** Undoes plainText when an exported file is imported again. */
export const importedRow = row => Object.keys(row).reduce((result, key) => {
  result[key] = typeof row[key] === 'string' ? row[key].replace(/^'(?=[=+\-@\t\r])/, '') : row[key]
  return result
}, Object.create(Object.getPrototypeOf(row), row.__rowNum__ === undefined ? {} : { __rowNum__: { value: row.__rowNum__ } }))

/** Address of a page in this app. Unlike the signed picture links it does not expire; the page checks who is reading. */
export const appPage = (path, query = {}) => {
  const url = new URL(path, window.location.origin)
  Object.keys(query).forEach(key => url.searchParams.set(key, String(query[key])))
  return url.href
}

/** A clickable cell. Addresses that are not http(s) become plain text. */
export const linkCell = (url, label) => {
  const target = safeExternalUrl(url)
  return target ? { t: 's', v: label, l: { Target: target } } : label
}

/** Makes every text cell of a new sheet plain text. Use it on every sheet this app writes. */
export const safeSheet = sheet => {
  Object.keys(sheet || {}).forEach(reference => {
    const cell = sheet[reference]
    if (reference[0] === '!' || !cell || typeof cell.v !== 'string') return
    cell.v = plainText(cell.v)
    if (cell.l && !safeExternalUrl(cell.l.Target)) delete cell.l
  })
  return sheet
}

// The same limits as the server (backend/middleware/excelUploadMiddleware.js).
const MAX_FILE = 50 * 1024 * 1024
const MAX_UNPACKED = 300 * 1024 * 1024

const tooLarge = locale => (locale === 'en'
  ? 'The Excel file is too large. Use a file of up to 50 MB.'
  : 'ไฟล์ Excel มีขนาดใหญ่เกินไป กรุณาใช้ไฟล์ไม่เกิน 50 MB')

/** Message for a file that must not be read, or an empty string (OWASP audit F-09). */
export const excelFileError = (file, locale) => (file && file.size > MAX_FILE ? tooLarge(locale) : '')

/** Adds up the sizes that the zip directory of an .xlsx file declares, before anything is unpacked. */
export const unpackedSize = bytes => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 22 || view.getUint32(0, true) !== 0x04034b50) return bytes.length // .csv and .xls are not zipped
  let end = bytes.length - 22
  while (end >= 0 && bytes.length - end < 65558 && view.getUint32(end, true) !== 0x06054b50) end -= 1
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) return bytes.length
  let position = view.getUint32(end + 16, true)
  let total = 0
  while (position + 46 <= bytes.length && view.getUint32(position, true) === 0x02014b50) {
    total += view.getUint32(position + 24, true)
    position += 46 + view.getUint16(position + 28, true) + view.getUint16(position + 30, true) + view.getUint16(position + 32, true)
  }
  return total
}

/** The bytes of the file, once they are known to be safe to unpack in the browser. */
export const excelBytes = (buffer, locale) => {
  const bytes = new Uint8Array(buffer)
  if (bytes.length > MAX_FILE || unpackedSize(bytes) > MAX_UNPACKED) throw Object.assign(new Error(tooLarge(locale)), { importValidation: true })
  return bytes
}
