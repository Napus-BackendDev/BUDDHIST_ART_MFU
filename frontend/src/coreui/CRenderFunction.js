import { h, resolveDynamicComponent } from 'vue'

const events = handlers => Object.fromEntries(Object.entries(handlers || {})
  .map(([name, handler]) => [`on${name[0].toUpperCase()}${name.slice(1)}`, handler]))

/** Turns `{ _name, _children, _class, _attrs, _nativeOn, ...props }` into elements. The side menu uses it. */
const convert = item => {
  if (typeof item === 'string') return item
  const props = Object.fromEntries(Object.entries(item).filter(([key]) => !key.includes('_')))
  const type = resolveDynamicComponent(item._name || 'div')
  const children = item._children ? item._children.map(convert) : undefined
  return h(type, {
    ...props, ...item._attrs, class: item._class, style: item._style, key: item._key, ...events(item._on), ...events(item._nativeOn)
  }, typeof type === 'string' || !children ? children : () => children)
}

export const CRenderFunction = {
  name: 'CRenderFunction',
  props: { contentToRender: Array, flat: Boolean },
  render() {
    const [first] = this.contentToRender || []
    return first ? convert(first) : null
  }
}
