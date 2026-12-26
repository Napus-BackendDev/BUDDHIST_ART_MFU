<template>
  <div :class="classes" @click="onClick"><slot></slot></div>
</template>

<script>
import { oneOf } from './helpers'

export default {
  name: 'CSidebar',
  props: {
    fixed: { type: Boolean, default: true },
    unfoldable: Boolean,
    overlaid: Boolean,
    breakpoint: { type: [String, Boolean], default: 'lg' },
    minimize: Boolean,
    show: { type: [Boolean, String], default: 'responsive' },
    size: oneOf('sm', 'lg', 'xl'),
    hideOnMobileClick: { type: Boolean, default: true },
    aside: Boolean,
    colorScheme: { type: String, default: 'dark' }
  },
  emits: ['update:show'],
  provide() {
    const state = {}
    Object.defineProperty(state, 'minimize', { get: () => this.minimize && !this.unfoldable })
    return { state }
  },
  data() {
    return { open: this.show }
  },
  watch: {
    show(value) {
      this.open = value
    },
    open: {
      immediate: true,
      handler(value) {
        value === true ? this.addBackdrop() : this.removeBackdrop()
      }
    }
  },
  beforeUnmount() {
    this.removeBackdrop()
  },
  computed: {
    classes() {
      return ['c-sidebar', `c-sidebar-${this.colorScheme}`, {
        'c-sidebar-show': this.open === true,
        [`c-sidebar-${this.breakpoint}-show`]: this.breakpoint && this.open === 'responsive',
        'c-sidebar-fixed': this.fixed && !this.overlaid,
        'c-sidebar-right': this.aside,
        'c-sidebar-minimized': this.minimize && !this.unfoldable,
        'c-sidebar-unfoldable': this.minimize && this.unfoldable,
        'c-sidebar-overlaid': this.overlaid,
        [`c-sidebar-${this.size}`]: this.size
      }]
    }
  },
  methods: {
    onClick(event) {
      const onMobile = Boolean(getComputedStyle(this.$el).getPropertyValue('--is-mobile'))
      if (this.hideOnMobileClick && onMobile && event.target.closest('a.c-sidebar-nav-link')) this.close()
    },
    close() {
      this.open = this.overlaid ? false : 'responsive'
      this.$emit('update:show', this.open)
    },
    onOutsideClick(event) {
      if (this.backdrop && !this.$el.contains(event.target)) this.close()
    },
    addBackdrop() {
      this.removeBackdrop()
      const backdrop = document.createElement('div')
      if (this.overlaid) document.addEventListener('click', this.onOutsideClick, true)
      else backdrop.addEventListener('click', this.close)
      backdrop.className = 'c-sidebar-backdrop c-show'
      document.body.appendChild(backdrop)
      this.backdrop = backdrop
    },
    removeBackdrop() {
      if (!this.backdrop) return
      document.removeEventListener('click', this.onOutsideClick, true)
      this.backdrop.remove()
      this.backdrop = null
    }
  }
}
</script>
