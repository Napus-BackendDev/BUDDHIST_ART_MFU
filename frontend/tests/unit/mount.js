// The tests describe a component with localVue, propsData, mocks and stubs. This file hands those options to
// @vue/test-utils 2, which expects them under "global" and "props".
import { nextTick, reactive } from 'vue'
import * as vtu from '@vue/test-utils'
import CoreUI from '@/coreui'

const { config, DOMWrapper, VueWrapper } = vtu
config.global.renderStubDefaultSlot = true

/** Collects plugins, components and directives for one test. */
export const createLocalVue = () => {
  const added = { plugins: [], components: {}, directives: {}, mixins: [], prototype: {} }
  const localVue = {
    added,
    prototype: added.prototype,
    nextTick,
    observable: reactive,
    use(plugin, ...options) {
      if (plugin === CoreUI) CoreUI.install(localVue)
      else if (plugin.install) added.plugins.push(options.length ? [plugin, ...options] : plugin)
      return localVue
    },
    component(name, component) {
      if (component) added.components[name] = component
      return added.components[name]
    },
    directive(name, directive) { added.directives[name] = directive },
    mixin(mixin) { added.mixins.push(mixin) }
  }
  return localVue
}

const toObject = list => (Array.isArray(list) ? Object.fromEntries(list.map(name => [name, true])) : list || {})

const convert = ({ localVue, propsData, mocks, stubs, store, router, i18n, scopedSlots, attachToDocument, global = {}, ...rest } = {}) => {
  const added = (localVue && localVue.added) || { plugins: [], components: {}, directives: {}, mixins: [], prototype: {} }
  return {
    ...rest,
    ...(propsData ? { props: propsData } : {}),
    ...(scopedSlots ? { slots: { ...rest.slots, ...scopedSlots } } : {}),
    ...(attachToDocument ? { attachTo: document.body } : {}),
    global: {
      ...global,
      plugins: [...(global.plugins || []), ...added.plugins, ...[store, router, i18n].filter(Boolean)],
      components: { ...added.components, ...global.components },
      directives: { ...added.directives, ...global.directives },
      mixins: [...added.mixins, ...(global.mixins || [])],
      mocks: { ...added.prototype, ...mocks, ...global.mocks },
      stubs: { ...toObject(stubs), ...toObject(global.stubs) }
    }
  }
}

// A test may replace methods, computed values or created() of the component it mounts.
const withOverrides = (component, { methods, computed, created } = {}) => (methods || computed || created
  ? {
      ...component,
      methods: { ...component.methods, ...methods },
      computed: { ...component.computed, ...computed },
      ...(created ? { created } : {})
    }
  : component)

const mounter = kind => (component, options = {}) => {
  const { methods, computed, created, ...rest } = options
  return vtu[kind](withOverrides(component, { methods, computed, created }), convert(rest))
}

export const mount = mounter('mount')
export const shallowMount = mounter('shallowMount')
export { config, DOMWrapper, VueWrapper }
