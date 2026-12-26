// The website runs on Vue 3 without the compatibility build. Code written for Vue 2 would fail without an error message,
// so it is refused here.
import fs from 'fs'
import path from 'path'

const root = path.resolve(__dirname, '../../..')
const files = folder => fs.readdirSync(folder, { withFileTypes: true }).reduce((all, entry) => {
  const name = path.join(folder, entry.name)
  if (entry.isDirectory()) return all.concat(files(name))
  return /\.(js|vue|scss|css)$/.test(name) ? all.concat(name) : all
}, [])
const code = files(path.join(root, 'src')).map(name => ({ name: path.relative(root, name).replace(/\\/g, '/'), text: fs.readFileSync(name, 'utf8') }))

const oldForms = {
  ':prop.sync (use v-model:prop)': /\s:[\w-]+\.sync=/,
  '@event.native (use @event)': /\s@[\w:.-]+\.native\b/,
  'beforeDestroy or destroyed (use beforeUnmount or unmounted)': /\b(beforeDestroy|destroyed)\s*(\(|:)/,
  '$set or $delete (assign directly)': /\$(set|delete)\(/,
  '$listeners, $scopedSlots or $children (use $attrs, $slots or refs)': /\$(listeners|scopedSlots|children)\b/,
  '$on, $off or $once on a component': /\$(on|off|once)\(/,
  'slot="name" (use #name)': /<\w[^>]*\s(slot|slot-scope)="/,
  '/deep/, >>> or ::v-deep (use :deep())': /\/deep\/|::v-deep|^[^/*\n]*\s>>>\s[^\n]*\{/m,
  'transition class without -from (use -enter-from or -leave-from)': /^\s*\.[\w-]+-(enter|leave)\s*[,{]/m,
  'new Vue or Vue.use (use createApp)': /\bnew Vue\(|\bVue\.(use|component|directive|mixin|prototype|set|observable)\b/,
  'model: { prop, event } (use modelValue)': /\bmodel:\s*\{\s*prop:/
}

test.each(Object.entries(oldForms))('no code uses %s', (name, form) => {
  expect(code.length).toBeGreaterThan(200)
  expect(code.filter(file => form.test(file.text)).map(file => file.name)).toEqual([])
})

test('no package of Vue 2 or of the compatibility build is installed', () => {
  const { packages } = JSON.parse(fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8'))
  const refused = /(^|\/)(@vue\/(compat|cli-[\w-]+|test-utils-1)|vue-template-compiler|vue-loader|vue-cli-[\w-]+|@coreui\/vue(-pro|-chartjs)?|vue-quill-editor|vue-qrcode-component)$/
  expect(Object.keys(packages).filter(name => refused.test(name))).toEqual([])
  const vue = Object.entries(packages).filter(([name]) => /(^|\/)node_modules\/vue$/.test(name)).map(([, { version }]) => version)
  expect(vue).toHaveLength(1)
  expect(vue[0]).toMatch(/^3\./)
})
