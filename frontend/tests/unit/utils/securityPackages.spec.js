// OWASP audit 2026-12, F-09 and H-11: Excel files are measured before they are read, and packages without a repaired
// version are used only in the way that is not affected.
import fs from 'fs'
import path from 'path'
const XLSX = require('xlsx')
// Missing in the code before the audit, where each test then fails by itself.
const optional = () => { try { return require('@/utils/excelFile') } catch (error) { return {} } }
const { excelBytes, excelFileError, unpackedSize } = optional()

const src = path.resolve(__dirname, '../../../src')
const files = folder => fs.readdirSync(folder, { withFileTypes: true }).reduce((all, entry) => {
  const name = path.join(folder, entry.name)
  if (entry.isDirectory()) return all.concat(files(name))
  return /\.(js|vue)$/.test(name) ? all.concat(name) : all
}, [])
const code = files(src).map(name => ({ name: path.relative(src, name).replace(/\\/g, '/'), text: fs.readFileSync(name, 'utf8') }))

const workbook = () => {
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['a'], ['b']]), 'Sheet1')
  return new Uint8Array(XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }))
}
// Changes the size that the first entry of the zip directory declares.
const inflated = (bytes, size) => {
  const copy = new Uint8Array(bytes)
  const view = new DataView(copy.buffer)
  for (let i = 0; i < copy.length - 4; i += 1) {
    if (view.getUint32(i, true) === 0x02014b50) { view.setUint32(i + 24, size, true); return copy }
  }
  throw new Error('no zip directory')
}

test('the repaired SheetJS is the one in use', () => {
  expect(XLSX.version).toBe('0.20.3')
})

test('a file over 50 MB is refused before it is read', () => {
  expect(excelFileError({ size: 50 * 1024 * 1024 }, 'en')).toBe('')
  expect(excelFileError({ size: 50 * 1024 * 1024 + 1 }, 'en')).toMatch(/50 MB/)
  expect(excelFileError({ size: 50 * 1024 * 1024 + 1 }, 'th')).toMatch(/ไม่เกิน 50 MB/)
})

test('a small file that unpacks to more than 300 MB is refused', () => {
  const good = workbook()
  expect(unpackedSize(good)).toBeGreaterThan(good.length)
  const read = XLSX.read(excelBytes(good.buffer, 'en'), { type: 'array' })
  expect(read.Sheets.Sheet1.A2.v).toBe('b')
  expect(() => excelBytes(inflated(good, 301 * 1024 * 1024).buffer, 'en')).toThrow(/50 MB/)
  // Text files are not zipped and stay readable.
  expect(XLSX.read(excelBytes(Uint8Array.from('name\nartist\n', c => c.charCodeAt(0)).buffer, 'en'), { type: 'array' }).Sheets.Sheet1.A2.v).toBe('artist')
})

test('every page that reads Excel measures the file first', () => {
  const readers = code.filter(file => file.text.includes('XLSX.read('))
  expect(readers.length).toBe(4)
  readers.forEach(file => {
    expect([file.name, /excelFileError\(file/.test(file.text), /excelBytes\(/.test(file.text)]).toEqual([file.name, true, true])
  })
})

test('vue-i18n and dompurify are used only in the ways the advisories do not cover', () => {
  code.forEach(file => {
    expect([file.name, /mergeLocaleMessage|mergeDateTimeFormat|mergeNumberFormat|SAFE_FOR_TEMPLATES/.test(file.text)]).toEqual([file.name, false])
  })
  const [major, minor, patch] = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../node_modules/dompurify/package.json'), 'utf8')).version.split('.').map(Number)
  expect(major * 1e6 + minor * 1e3 + patch).toBeGreaterThanOrEqual(3004018)
})
