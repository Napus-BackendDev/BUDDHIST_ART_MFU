<template>
  <component :is="inNav ? 'li' : 'div'" v-clickaway="visible ? hide : null" :class="dropdownClasses" @click="checkClick">
    <slot name="toggler">
      <component :is="togglerTag" :class="togglerClasses" v-bind="splitToggler ? {} : togglerAttrs" @click="onToggler">
        <slot name="toggler-content">{{ togglerText }}</slot>
      </component>
      <button
        v-if="splitToggler" class="dropdown-toggle dropdown-toggle-split" :class="togglerClasses" v-bind="togglerAttrs" @click="toggle"
      />
    </slot>
    <div ref="menu" :class="[addMenuClasses, 'dropdown-menu', { show: visible }]"><slot></slot></div>
  </component>
</template>

<script>
import { markRaw } from 'vue'
import { createPopper } from '@popperjs/core'
import clickaway from './clickaway'
import { oneOf } from './helpers'
import { CLink } from './link'

export default {
  name: 'CDropdown',
  directives: { clickaway },
  props: {
    togglerText: { type: String, default: 'Dropdown' },
    show: Boolean,
    disabled: Boolean,
    addMenuClasses: [String, Array, Object],
    addTogglerClasses: [String, Array, Object],
    inNav: Boolean,
    caret: { type: Boolean, default: true },
    color: String,
    size: oneOf('sm', 'lg'),
    split: Boolean,
    placement: { type: String, default: 'bottom-start' },
    offset: { type: Array, default: () => [0, 0] },
    flip: { type: Boolean, default: true },
    customPopperOptions: Object
  },
  emits: ['update:show', 'click'],
  provide() {
    return { closeDropdown: () => this.hide() }
  },
  data() {
    return { visible: this.show }
  },
  watch: {
    show(value) {
      this.visible = value
    },
    visible: {
      immediate: true,
      handler(value) {
        value ? this.createPopper() : this.removePopper()
        this.$emit('update:show', value)
      }
    }
  },
  beforeUnmount() {
    this.removePopper()
  },
  computed: {
    splitToggler() {
      return this.split && !this.inNav
    },
    togglerTag() {
      return this.inNav ? markRaw(CLink) : 'button'
    },
    dropdownClasses() {
      const side = this.placement.includes('top') ? 'dropup' : this.placement.includes('right') ? 'dropright'
        : this.placement.includes('left') ? 'dropleft' : 'dropdown'
      return [side, { show: this.visible, 'nav-item': this.inNav, 'btn-group': this.splitToggler }]
    },
    togglerClasses() {
      return [this.addTogglerClasses, this.inNav ? 'nav-link' : 'btn', {
        'dropdown-toggle': this.caret && !this.split,
        [`btn-${this.size}`]: this.size && !this.inNav,
        disabled: this.disabled,
        [`${this.inNav ? 'bg' : 'btn'}-${this.color}`]: this.color
      }]
    },
    togglerAttrs() {
      return { type: this.inNav ? null : 'button', 'aria-expanded': this.visible ? 'true' : 'false', 'aria-haspopup': 'true' }
    }
  },
  methods: {
    checkClick(event) {
      if (this.$slots.toggler && this.$el.firstElementChild.contains(event.target)) this.toggle(event)
    },
    onToggler(event) {
      if (!this.splitToggler) return this.toggle(event)
      this.visible = false
      this.$emit('click')
    },
    toggle(event) {
      event.preventDefault()
      this.visible = !this.visible
    },
    hide() {
      this.visible = false
    },
    removePopper() {
      if (this.popper) this.popper.destroy()
      this.popper = null
    },
    createPopper() {
      this.removePopper()
      if (this.disabled) {
        this.visible = false
        return
      }
      this.$nextTick(() => {
        if (!this.visible || !this.$refs.menu) return
        // The element before the menu: with a split button that is the small arrow button.
        this.popper = markRaw(createPopper(this.$refs.menu.previousElementSibling, this.$refs.menu, this.customPopperOptions || {
          placement: this.placement,
          modifiers: [
            { name: 'offset', options: { offset: this.offset } },
            { name: 'flip', enabled: this.flip },
            { name: 'preventOverflow', options: { padding: 10 } }
          ]
        }))
      })
    }
  }
}
</script>
