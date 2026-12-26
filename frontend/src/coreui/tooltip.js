// v-c-tooltip="{ content, placement, appendToBody }" or v-c-tooltip="'text'"
import Tooltip from 'tooltip.js'
import './tooltip.css'

const TOOLTIP = Symbol('tooltip')
const textOf = value => (value && typeof value === 'object' ? value.content : value)
const TEMPLATE = `<div class="tooltip-old bs-tooltip-old-auto fade show" role="tooltip">
              <div class="arrow"></div>
              <div class="tooltip-old-inner"></div>
            </div>`

export default {
  mounted(el, { value }) {
    const options = value || {}
    el[TOOLTIP] = new Tooltip(el, {
      title: textOf(value) || options,
      trigger: 'hover',
      html: Boolean(options.html),
      placement: options.placement || 'top',
      delay: options.delay || 0,
      offset: options.offset || 0,
      arrowSelector: '.arrow',
      innerSelector: '.tooltip-old-inner',
      template: TEMPLATE,
      boundariesElement: document.getElementById(options.boundaries) || options.boundaries,
      container: options.appendToBody ? document.body : false,
      closeOnClickOutside: Boolean(options.closeOnClickOutside),
      popperOptions: options.popperOptions || { modifiers: { preventOverflow: { boundariesElement: 'offsetParent' } } }
    })
    if (options.active) el[TOOLTIP].show()
  },
  updated(el, { value, oldValue }) {
    if (textOf(value) !== textOf(oldValue)) el[TOOLTIP].updateTitleContent(textOf(value))
  },
  unmounted(el) {
    if (el[TOOLTIP]) el[TOOLTIP].dispose()
    delete el[TOOLTIP]
  }
}
