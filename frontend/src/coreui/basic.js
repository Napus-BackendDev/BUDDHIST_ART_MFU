// Components without state: they only turn props into classes.
import { h } from 'vue'
import { oneOf, pick, slot } from './helpers'
import { CLink, linkProps } from './link'

const LINK_KEYS = Object.keys(linkProps)
const tagProp = value => ({ type: String, default: value })

/** Builds a component that renders one element. `describe` returns its tag, classes and attributes. */
const element = (name, props, describe) => {
  const component = (values, { slots }) => {
    const { tag = values.tag || 'div', classes, attrs, children = slot(slots) } = describe(values, slots)
    if (tag === CLink) return h(CLink, { ...pick(values, LINK_KEYS), ...attrs, class: classes }, slots)
    return h(tag, { ...attrs, class: classes }, children)
  }
  component.displayName = name
  component.props = props
  return component
}

const buttonProps = {
  ...linkProps,
  block: Boolean,
  shape: oneOf('pill', 'square'),
  variant: oneOf('ghost', 'outline'),
  size: oneOf('sm', 'lg'),
  color: String,
  type: { type: String, default: 'button' },
  pressed: { type: Boolean, default: null }
}

export const CButton = (props, { slots, emit }) => {
  const isLink = Boolean(props.href || props.to)
  const isToggle = props.pressed !== null
  const outline = props.variant === 'outline' ? 'outline-' : ''
  const data = {
    class: ['btn', {
      [`btn-${outline}${props.color}`]: props.color,
      [`btn-${props.size}`]: props.size,
      [`btn-ghost-${props.color}`]: props.variant === 'ghost',
      'btn-block': props.block,
      'btn-pill': props.shape === 'pill',
      'btn-square': props.shape === 'square',
      disabled: props.disabled,
      active: props.pressed
    }],
    'aria-pressed': isToggle ? String(props.pressed) : null,
    autocomplete: isToggle ? 'off' : null
  }
  if (isToggle) data.onClick = () => emit('update:pressed', !props.pressed)
  if (isLink) return h(CLink, { ...pick(props, LINK_KEYS), ...data }, slots)
  return h('button', { ...data, type: props.type, disabled: props.disabled }, slot(slots))
}
CButton.displayName = 'CButton'
CButton.props = buttonProps
CButton.emits = ['update:pressed']

export const CButtonClose = element('CButtonClose', {
  buttonClasses: { type: [String, Array, Object], default: 'close' }
}, (props, slots) => ({
  tag: 'button',
  classes: props.buttonClasses,
  attrs: { type: 'button', 'aria-label': 'Close' },
  children: slots.default ? slots.default() : '\u00d7'
}))

export const CButtonGroup = element('CButtonGroup', { vertical: Boolean, size: oneOf('sm', 'lg') }, props => ({
  tag: 'div',
  classes: [props.vertical ? 'btn-group-vertical' : 'btn-group', { [`btn-group-${props.size}`]: props.size }],
  attrs: { role: 'group' }
}))

const cardProps = {
  tag: String, color: String, borderColor: String, textColor: String, align: oneOf('left', 'center', 'right')
}
const cardClasses = props => ({
  [`text-${props.align}`]: props.align,
  [`bg-${props.color}`]: props.color,
  [`border-${props.borderColor}`]: props.borderColor,
  [`text-${props.textColor}`]: props.textColor
})
const cardPart = (name, tag, className) => element(name, cardProps, props => ({
  tag: props.tag || tag, classes: [className, cardClasses(props)]
}))
export const CCardBody = cardPart('CCardBody', 'div', 'card-body')
export const CCardHeader = cardPart('CCardHeader', 'header', 'card-header')
export const CCardFooter = cardPart('CCardFooter', 'footer', 'card-footer')
export const CCard = element('CCard', { ...cardProps, bodyWrapper: Boolean, accentColor: String }, (props, slots) => ({
  classes: ['card', { [`card-accent-${props.accentColor}`]: props.accentColor }, cardClasses(props)],
  children: props.bodyWrapper ? [h(CCardBody, null, slots)] : slot(slots)
}))

export const CBadge = element('CBadge', { ...linkProps, tag: tagProp('span'), color: String, shape: oneOf('pill') }, props => ({
  tag: props.href || props.to ? CLink : props.tag,
  classes: ['badge', { [`badge-${props.color}`]: props.color, 'badge-pill': props.shape === 'pill' }]
}))

const SIZES = { col: '', xs: '-xs', sm: '-sm', md: '-md', lg: '-lg', xl: '-xl', xxl: '-xxl' }
const columnClasses = props => Object.entries(SIZES).flatMap(([key, suffix]) => {
  const value = props[key]
  if (value === true) return [`col${suffix}`]
  if (typeof value === 'number' || typeof value === 'string') return [`col${suffix}-${value}`]
  if (!value || typeof value !== 'object') return []
  return [
    value.size && `col${suffix}-${value.size}`,
    value.offset && `offset${suffix}-${value.offset}`,
    value.order && `order${suffix}-${value.order}`
  ].filter(Boolean)
})
export const CCol = element('CCol', {
  ...Object.fromEntries(Object.keys(SIZES).map(key => [key, [Boolean, String, Number, Object]])), tag: tagProp('div')
}, props => {
  const classes = columnClasses(props)
  return { classes: classes.length ? classes : 'col' }
})
export const CContainer = element('CContainer', { fluid: Boolean, tag: tagProp('div') }, props => ({
  classes: props.fluid ? 'container-fluid' : 'container'
}))
export const CRow = element('CRow', {
  tag: tagProp('div'),
  gutters: { type: Boolean, default: true },
  alignVertical: oneOf('start', 'end', 'center', 'baseline', 'stretch'),
  alignHorizontal: oneOf('start', 'end', 'center', 'between', 'around'),
  form: Boolean
}, props => ({
  classes: [props.form ? 'form-row' : 'row', {
    'no-gutters': !props.gutters,
    [`align-items-${props.alignVertical}`]: props.alignVertical,
    [`justify-content-${props.alignHorizontal}`]: props.alignHorizontal
  }]
}))

export const CSpinner = element('CSpinner', { grow: Boolean, color: String, size: String, tag: tagProp('div') }, props => {
  const type = props.grow ? 'grow' : 'border'
  return {
    classes: [`spinner-${type}`, { [`spinner-${type}-${props.size}`]: props.size, [`text-${props.color}`]: props.color }],
    attrs: { role: 'status', 'aria-hidden': 'false', 'aria-label': 'Loading' },
    children: []
  }
})

export const CListGroup = element('CListGroup', {
  tag: tagProp('ul'), flush: Boolean, horizontal: [Boolean, String], accent: Boolean
}, props => ({
  classes: ['list-group', {
    'list-group-flush': !props.horizontal && props.flush,
    [`list-group-horizontal${typeof props.horizontal === 'string' ? `-${props.horizontal}` : ''}`]: props.horizontal,
    'list-group-accent': props.accent
  }],
  attrs: { role: 'list-items' }
}))
export const CListGroupItem = element('CListGroupItem', {
  ...linkProps, tag: tagProp('li'), action: Boolean, color: String, accent: String
}, props => {
  const isLink = Boolean(props.href || props.to)
  const isButton = !isLink && props.tag === 'button'
  return {
    tag: isLink ? CLink : props.tag,
    classes: ['list-group-item', {
      [`list-group-item-${props.color}`]: props.color,
      [`list-group-item-accent-${props.accent}`]: props.accent,
      'list-group-item-action': props.action || isLink || props.tag === 'button',
      active: props.active,
      disabled: props.disabled
    }],
    attrs: isButton ? { type: 'button', disabled: props.disabled } : {}
  }
})

export const CToggler = element('CToggler', { tag: tagProp('button'), inHeader: Boolean, inNavbar: Boolean }, (props, slots) => {
  const type = props.inNavbar ? 'navbar' : props.inHeader ? 'c-header' : null
  return {
    classes: type ? `${type}-toggler` : null,
    attrs: props.tag === 'button' ? { type: 'button' } : {},
    children: slot(slots) || [h('span', { class: type ? `${type}-toggler-icon` : null })]
  }
})

export const CDropdownDivider = element('CDropdownDivider', { tag: tagProp('div') }, () => ({
  classes: 'dropdown-divider', attrs: { role: 'separator' }, children: []
}))
export const CDropdownHeader = element('CDropdownHeader', { tag: tagProp('div'), color: String }, props => ({
  classes: ['dropdown-header', { [`bg-${props.color}`]: props.color }]
}))

// Page frame
const plain = (name, tag, className) => element(name, {}, () => ({ tag, classes: className }))
const brand = (name, className) => element(name, { ...linkProps, tag: tagProp('div') }, props => ({
  tag: props.href || props.to ? CLink : props.tag, classes: className
}))
export const CHeaderNav = plain('CHeaderNav', 'ul', 'c-header-nav')
export const CHeaderNavItem = plain('CHeaderNavItem', 'li', 'c-header-nav-item')
export const CHeaderNavLink = element('CHeaderNavLink', linkProps, () => ({ tag: CLink, classes: 'c-header-nav-link' }))
export const CHeaderBrand = brand('CHeaderBrand', 'c-header-brand')
export const CHeader = element('CHeader', {
  tag: tagProp('header'), colorScheme: { type: String, default: 'light' }, fixed: { type: Boolean, default: true }, withSubheader: Boolean
}, props => ({
  classes: ['c-header', `c-header-${props.colorScheme}`, {
    'c-header-fixed': props.fixed, 'c-header-with-subheader': props.withSubheader
  }]
}))
export const CFooter = element('CFooter', { tag: tagProp('footer'), fixed: { type: Boolean, default: true } }, props => ({
  classes: ['c-footer', { 'c-footer-fixed': props.fixed }]
}))
export const CWrapper = element('CWrapper', { tag: tagProp('div'), fluid: Boolean }, props => ({
  classes: ['c-wrapper', { 'c-wrapper-fluid': props.fluid }]
}))
export const CSidebarBrand = brand('CSidebarBrand', 'c-sidebar-brand')
export const CSidebarNavTitle = plain('CSidebarNavTitle', 'li', 'c-sidebar-nav-title')
export const CSidebarNavDivider = plain('CSidebarNavDivider', 'li', 'c-sidebar-nav-divider')
export const CSidebarMinimizer = element('CSidebarMinimizer', {}, () => ({
  tag: 'button', classes: 'c-sidebar-minimizer', attrs: { type: 'button' }, children: []
}))
const CROSS = 'M20.030 5.030l-1.061-1.061-6.97 6.97-6.97-6.97-1.061 1.061 6.97 6.97-6.97 6.97 1.061 1.061 6.97-6.97 6.97 6.97 1.061-1.061-6.97-6.97 6.97-6.97z'
export const CSidebarClose = () => h(CButtonClose, { buttonClasses: 'c-sidebar-close' }, () => [
  h('svg', { class: 'c-icon', width: '24', height: '24', viewBox: '0 0 24 24' }, [h('title', 'x'), h('path', { d: CROSS })])
])
CSidebarClose.displayName = 'CSidebarClose'


