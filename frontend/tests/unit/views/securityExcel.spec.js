// OWASP audit 2026-12, F-14: exported workbooks hold text and real links, never formulas made from user text.
import fs from 'fs'
import path from 'path'

jest.doMock('xlsx', () => ({ ...jest.requireActual('xlsx'), writeFile: jest.fn() }))
const XLSX = require('xlsx')
const i18nMixin = require('@/mixins/i18nMixin').default
// Missing in the code before the audit, where each test then fails by itself.
const optional = () => { try { return require('@/utils/excelFile') } catch (error) { return {} } }
const { importedRow, linkCell, plainText, safeSheet } = optional()
const NewsTable = require('@/views/Admin/components/table/NewsTable.vue').default
const AdminTable = require('@/views/Admin/components/table/AdminTable.vue').default
const OrderTable = require('@/views/Admin/components/table/OrderTable.vue').default
const SubmissionTable = require('@/views/Admin/components/table/SubmissionTable.vue').default
const UsersManagement = require('@/views/Admin/UsersManagement.vue').default
const Analytics = require('@/views/Admin/Analytics.vue').default

const EVIL = '=HYPERLINK("https://evil.example.test","Click")'
const both = value => [{ key: 'th', value }, { key: 'en', value }]
const SIGNED = '/api/v1/media/pabc.viewer/signature/account/x.png'

const makeVm = (component, extra) => ({
  ...component.methods, getName: i18nMixin.methods.getName, $i18n: { locale: 'en' },
  $store: { getters: {} }, formatDate: () => '', formatDateTime: () => '', getStatusBadge: () => ({ label: 'Approved' }), ...extra
})
// Writes the workbook as the browser would and opens the finished file again.
const exported = (vm, method = 'exportExcel') => {
  XLSX.writeFile.mockClear()
  vm[method].call(vm)
  const bytes = XLSX.write(XLSX.writeFile.mock.calls[0][0], { type: 'buffer', bookType: 'xlsx' })
  const workbook = XLSX.read(bytes, { type: 'buffer', cellFormula: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  return Object.keys(sheet).filter(key => key[0] !== '!').map(key => sheet[key])
}
const expectSafe = cells => {
  expect(cells.filter(cell => cell.f)).toEqual([])
  expect(cells.filter(cell => typeof cell.v === 'string' && /^[=+@\t\r]/.test(cell.v))).toEqual([])
  expect(cells.some(cell => cell.v === `'${EVIL}`)).toBe(true)
}
const linksOf = cells => cells.filter(cell => cell.l).map(cell => new URL(cell.l.Target.replace(/&amp;/g, '&')))

test('news', () => {
  const cells = exported(makeVm(NewsTable, { filteredItems: [{ _id: 'n1', title: both(EVIL), description: both('x'), images: ['https://x.test/a"),EVIL("'] }] }))
  expectSafe(cells)
  expect(linksOf(cells).map(url => url.pathname)).toEqual(['/news/n1'])
})
test('artworks', () => {
  const cells = exported(makeVm(AdminTable, { filteredItems: [{ _id: 'a1', artworkCode: 'C', title: both(EVIL), image: SIGNED, price: 5 }] }))
  expectSafe(cells)
  expect(linksOf(cells).map(url => url.pathname)).toEqual(['/artwork/a1'])
})
test('orders link to pages that check who is reading, not to expiring files', () => {
  const cells = exported(makeVm(OrderTable, { filteredItems: [{ _id: 'o1', orderNumber: 'ORD', contact: { name: EVIL }, image: SIGNED,
    status: { title: both('Approved') }, artwork: [{ _id: 'a1', title: both('+cmd|calc'), image: SIGNED, price: 1 }] }] }))
  expectSafe(cells)
  const links = linksOf(cells)
  expect(links.map(url => url.pathname)).toEqual(['/artwork/a1', '/admin/orders', '/admin/orders', '/admin/orders'])
  expect(links.slice(1).map(url => url.searchParams.get('document'))).toEqual(['slip', 'invoice', 'certificate'])
  expect(links.some(url => url.href.includes('/media/'))).toBe(false)
})
test('submissions', () => {
  expectSafe(exported(makeVm(SubmissionTable, { filteredItems: [{ title: both(EVIL), artist: [], assignments: [] }] })))
})
test('users', () => {
  const user = { _id: 'u1', studentId: '6500000001', name: both(EVIL), contact: { telephone: '+66 81 234 5678' }, image: SIGNED }
  const cells = exported(makeVm(UsersManagement, { $refs: { usersTable: { filteredUsers: [user] } }, formatUserName: () => EVIL, getRoleName: () => 'Artist', roles: [] }), 'exportToExcel')
  expect(cells.filter(cell => cell.f)).toEqual([])
  expect(cells.some(cell => cell.v === `'${EVIL}`)).toBe(true)
  expect(cells.some(cell => cell.v === '+66 81 234 5678')).toBe(true)
  expect(linksOf(cells).map(url => url.pathname)).toEqual(['/u/6500000001'])
})
test('analytics: text stays text and a picture cell cannot be broken out of', () => {
  const workbook = XLSX.utils.book_new()
  const vm = makeVm(Analytics, { isEnglish: true })
  vm.appendSheet(workbook, [{ Name: EVIL, __images: [{ key: 'Image', url: 'https://x.test/a"),EVIL("', page: 'https://site.test/artwork/a1', alt: 'x"&EVIL()&"' }],
    __links: [{ key: 'File', url: 'javascript:alert(1)', label: EVIL }] }], 'Test')
  const sheet = workbook.Sheets.Test
  expect(sheet.A2.v).toBe(`'${EVIL}`)
  expect(sheet.B2.f).toBe('IMAGE("https://x.test/a""),EVIL(""","x""&EVIL()&""",0)')
  expect(sheet.B2.l.Target).toBe('https://site.test/artwork/a1')
  expect(sheet.C2.f).toBeUndefined()
  expect(sheet.C2.l).toBeUndefined()
})

test('text rules, and an exported row reads back unchanged', () => {
  for (const value of ['=1', '+cmd', '-cmd', '@SUM(A1)', '\t=1', '\r=1']) {
    expect(plainText(value)).toBe(`'${value}`)
    expect(importedRow({ a: plainText(value) })).toEqual({ a: value })
  }
  for (const value of ['-', '+66812345678', '-5', 'a=b', '', "'quoted'", 7, null]) expect(plainText(value)).toBe(value)
  expect(linkCell('javascript:alert(1)', 'View')).toBe('View')
  expect(safeSheet({ '!ref': 'A1', A1: { t: 'n', v: 5 } }).A1.v).toBe(5)
})
test('every sheet the app writes goes through safeSheet and no page builds HYPERLINK()', () => {
  const files = []
  const walk = folder => fs.readdirSync(folder, { withFileTypes: true }).forEach(entry => {
    const name = path.join(folder, entry.name)
    if (entry.isDirectory()) walk(name)
    else if (/\.(vue|js)$/.test(name)) files.push([name, fs.readFileSync(name, 'utf8')])
  })
  walk(path.resolve(__dirname, '../../../src'))
  const writers = files.filter(([, text]) => /_to_sheet\(/.test(text))
  expect(writers.length).toBeGreaterThan(8)
  for (const [name, text] of writers) {
    expect([name, text.match(/_to_sheet\(/g).length]).toEqual([name, (text.match(/safeSheet\(XLSX\.utils\.(aoa|json)_to_sheet\(/g) || []).length])
  }
  expect(files.filter(([, text]) => /`HYPERLINK\(/.test(text)).map(([name]) => name)).toEqual([])
})
