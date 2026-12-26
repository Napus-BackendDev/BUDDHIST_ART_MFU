import { h } from 'vue'
import { CBadge } from './basic'
import CIcon from './CIcon.vue'
import CScrollbar from './CScrollbar.vue'
import { pick } from './helpers'
import { CLink, linkProps } from './link'

export const CSidebarNav = {
  name: 'CSidebarNav',
  inject: { state: { default: () => ({}) } },
  render() {
    return h(CScrollbar, {
      class: 'c-sidebar-nav h-100',
      tag: 'ul',
      switcher: !this.state.minimize,
      settings: {
        maxScrollbarLength: 200,
        minScrollbarLength: 40,
        suppressScrollX: getComputedStyle(document.documentElement).direction !== 'rtl',
        wheelPropagation: false
      }
    }, this.$slots)
  }
}

export const CSidebarNavItem = {
  name: 'CSidebarNavItem',
  props: {
    ...linkProps,
    exact: { type: Boolean, default: true },
    activeClass: { type: String, default: 'c-active' },
    name: String,
    icon: [String, Object],
    fontIcon: String,
    badge: Object,
    addLinkClasses: [String, Array, Object],
    label: Boolean,
    color: String
  },
  computed: {
    iconProps() {
      if (typeof this.icon !== 'object') return { customClasses: 'c-sidebar-nav-icon', name: this.icon }
      const key = this.icon.size ? 'class' : 'customClasses'
      return { ...this.icon, [key]: this.icon.customClasses || ['c-sidebar-nav-icon', this.icon.className] }
    }
  },
  render() {
    const { badge, fontIcon, color } = this
    const link = () => h(CLink, {
      ...pick(this.$props, Object.keys(linkProps)),
      class: [this.label ? 'c-sidebar-nav-label' : 'c-sidebar-nav-link', color && `c-sidebar-nav-link-${color}`, this.addLinkClasses]
    }, () => [
      this.icon ? h(CIcon, this.iconProps) : null,
      fontIcon ? h('i', { class: ['c-sidebar-nav-icon', fontIcon] }) : null,
      ` ${this.name || ''} `,
      badge ? h(CBadge, { ...badge, text: null }, () => badge.text) : null
    ])
    return h('li', { class: 'c-sidebar-nav-item' }, this.$slots.default ? this.$slots.default() : [link()])
  }
}
