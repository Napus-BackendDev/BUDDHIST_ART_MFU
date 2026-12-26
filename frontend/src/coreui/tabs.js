import { h, Transition, vShow, withDirectives } from 'vue'
import { flatten, slot, withProps } from './helpers'
import { CLink, linkProps } from './link'

/** One tab. CTabs draws it twice: in the row of links and as the content below. */
export const CTab = {
  name: 'CTab',
  props: { ...linkProps, title: String, tabIndex: Number, part: String },
  inject: ['tabs'],
  computed: {
    isActive() {
      return this.tabs.activeTab === this.tabIndex
    }
  },
  render() {
    const { tabs, isActive } = this
    if (this.part === 'link') {
      const { title, tabIndex, part, ...link } = this.$props // eslint-disable-line no-unused-vars
      return h('li', { class: 'nav-item', onClick: () => { if (!isActive && !this.disabled) tabs.changeTo(tabIndex) } }, [
        h(CLink, { ...link, active: isActive, class: 'nav-link' }, () => slot(this.$slots, 'title') || title)
      ])
    }
    return h(Transition, { name: tabs.fade ? 'fade' : '', mode: 'out-in' }, () => withDirectives(
      h('div', { class: [tabs.addTabClasses, 'tab-pane', { active: isActive }] }, slot(this.$slots)), [[vShow, isActive]]
    ))
  }
}

const classProp = [String, Array, Object]
export const CTabs = {
  name: 'CTabs',
  props: {
    fill: Boolean,
    justified: Boolean,
    variant: { type: String, default: 'tabs' },
    fade: { type: Boolean, default: true },
    vertical: [Boolean, Object],
    addNavWrapperClasses: classProp,
    addNavClasses: classProp,
    addTabsWrapperClasses: classProp,
    addTabsClasses: classProp,
    addTabClasses: classProp,
    activeTab: Number
  },
  emits: ['update:activeTab'],
  provide() {
    const tabs = { changeTo: this.changeTo }
    Object.defineProperties(tabs, {
      activeTab: { get: () => this.activeIndex },
      fade: { get: () => this.fade },
      addTabClasses: { get: () => this.addTabClasses }
    })
    return { tabs }
  },
  data() {
    return { activeIndex: this.activeTab || 0 }
  },
  watch: {
    activeTab(value) {
      this.activeIndex = value || 0
    }
  },
  created() {
    if (this.activeTab !== undefined) return
    const marked = flatten(slot(this.$slots)).findIndex(node => node.props && (node.props.active === '' || node.props.active === true))
    if (marked > 0) this.changeTo(marked)
  },
  methods: {
    changeTo(index) {
      this.activeIndex = index
      this.$emit('update:activeTab', index)
    },
    draw(part) {
      return flatten(slot(this.$slots)).map((node, tabIndex) => withProps(node, { tabIndex, part, key: tabIndex }))
    }
  },
  render() {
    const { vertical } = this
    const grid = vertical === true ? { navs: 'col-sm-4', content: 'col-sm-8' } : vertical || {}
    return h('div', { class: { 'row no-gutters': vertical } }, [
      h('div', { class: [this.addNavWrapperClasses, grid.navs] }, [
        h('ul', {
          class: [this.addNavClasses, {
            nav: true,
            'nav-tabs': this.variant === 'tabs',
            'nav-pills': this.variant === 'pills',
            'flex-column': vertical,
            'nav-fill': this.fill,
            'nav-justified': this.justified,
            'h-100': vertical
          }]
        }, this.draw('link'))
      ]),
      h('div', { class: [this.addTabsWrapperClasses, grid.content] }, [
        h('div', { class: [this.addTabsClasses, 'tab-content', { 'pl-3 p-0': vertical }] }, this.draw('content'))
      ])
    ])
  }
}
