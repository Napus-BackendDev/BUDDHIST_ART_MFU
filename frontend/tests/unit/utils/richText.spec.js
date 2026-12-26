import { toStoredHtml } from '@/utils/richText'

const stored = html => {
  const root = document.createElement('div')
  root.innerHTML = html
  const result = toStoredHtml(root)
  expect(root.innerHTML).toBe(html)
  return result
}

test('bullet and numbered lists are saved as ordinary lists', () => {
  const mark = '<span class="ql-ui" contenteditable="false"></span>'
  expect(stored(`<p>a</p><ol><li data-list="bullet">${mark}one</li><li data-list="bullet" class="ql-indent-1">${mark}two</li><li data-list="ordered">${mark}three</li></ol>`))
    .toBe('<p>a</p><ul><li>one</li><li class="ql-indent-1">two</li></ul><ol><li>three</li></ol>')
})

test('code is saved as text in one block', () => {
  expect(stored('<div class="ql-code-block-container" spellcheck="false"><div class="ql-code-block">a &lt;b&gt;</div><div class="ql-code-block">c</div></div>'))
    .toBe('<pre class="ql-syntax" spellcheck="false">a &lt;b&gt;\nc\n</pre>')
})

test('other text stays as it is', () => {
  expect(stored('<p class="ql-align-center"><strong>a</strong>&nbsp;b</p>')).toBe('<p class="ql-align-center"><strong>a</strong>&nbsp;b</p>')
})
