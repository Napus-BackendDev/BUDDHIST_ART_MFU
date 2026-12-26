// Shared by the CoreUI components in this folder.
import { cloneVNode, Comment, Fragment, Text } from 'vue'

export const oneOf = (...values) => ({ type: String, validator: value => ['', ...values].includes(value) })

// Vue 2 left an attribute out when its value was false. Vue 3 writes "false", so those values become null.
export const attr = value => (value === false || value === undefined ? null : value)

export const slot = (slots, name = 'default', props) => (slots[name] ? slots[name](props) : undefined)

/** All real nodes of a slot, without the wrappers of v-if and v-for. */
export const flatten = nodes => (nodes || []).flatMap(node => {
  if (Array.isArray(node)) return flatten(node)
  if (!node || node.type === Comment) return []
  if (node.type === Fragment) return flatten(node.children)
  if (node.type === Text && !String(node.children).trim()) return []
  return [node]
})

export const withProps = (node, props) => cloneVNode(node, props)

/** Splits attributes into what belongs on the outer element and on the inner form control. */
export const splitAttrs = ({ class: classes, style, ...control }) => ({ outer: { class: classes, style }, control })

export const pick = (source, keys) => keys.reduce((result, key) => {
  if (source[key] !== undefined) result[key] = source[key]
  return result
}, {})

let last = 0
export const makeUid = () => `uid-${(++last).toString(36)}${Math.random().toString(36).slice(2, 10)}`
