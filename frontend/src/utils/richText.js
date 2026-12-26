/**
 * The HTML that is saved. Quill 2 marks lists and code only inside the editor, so they become ordinary HTML here,
 * the way Quill 1 saved them. Pages that show the text then need nothing from Quill.
 */
export function toStoredHtml(root) {
  const copy = root.cloneNode(true)
  copy.querySelectorAll('.ql-ui').forEach(mark => mark.remove())
  copy.querySelectorAll('ol').forEach(list => {
    let target
    Array.from(list.children).forEach(item => {
      const tag = item.dataset.list === 'bullet' ? 'UL' : 'OL'
      item.removeAttribute('data-list')
      if (!target || target.tagName !== tag) list.before(target = document.createElement(tag))
      target.append(item)
    })
    list.remove()
  })
  copy.querySelectorAll('.ql-code-block-container').forEach(block => {
    const code = document.createElement('pre')
    code.className = 'ql-syntax'
    code.setAttribute('spellcheck', 'false')
    code.textContent = Array.from(block.children).map(line => `${line.textContent}\n`).join('')
    block.replaceWith(code)
  })
  return copy.innerHTML
}
