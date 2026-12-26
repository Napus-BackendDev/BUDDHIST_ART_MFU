<template>
  <div>
    <div :class="modalClasses" tabindex="-1" role="dialog" @click="modalClick">
      <div :class="dialogClasses" role="document">
        <div :class="[addContentClasses, 'modal-content', { [`border-${borderColor}`]: borderColor }]">
          <slot name="header-wrapper">
            <header class="modal-header">
              <slot name="header">
                <h5 class="modal-title">{{ title }}</h5>
                <CButtonClose @click="hide($event)" />
              </slot>
            </header>
          </slot>
          <slot name="body-wrapper"><div class="modal-body"><slot></slot></div></slot>
          <slot name="footer-wrapper">
            <footer class="modal-footer">
              <slot name="footer">
                <button type="button" class="btn btn-secondary" @click="hide($event)">Cancel</button>
                <button type="button" :class="`btn btn-${color || 'primary'}`" @click="hide($event, true)">OK</button>
              </slot>
            </footer>
          </slot>
        </div>
      </div>
    </div>
    <div v-if="backdrop && (visible || isTransitioning)" :class="['modal-backdrop', { fade, show: visible || !fade }]"></div>
  </div>
</template>

<script>
import { CButtonClose } from './basic'
import { oneOf } from './helpers'

export default {
  name: 'CModal',
  components: { CButtonClose },
  props: {
    show: Boolean,
    centered: Boolean,
    scrollable: Boolean,
    title: String,
    size: oneOf('sm', 'lg', 'xl'),
    color: String,
    borderColor: String,
    fade: { type: Boolean, default: true },
    backdrop: { type: Boolean, default: true },
    closeOnBackdrop: { type: Boolean, default: true },
    addContentClasses: [String, Array, Object],
    onKey: Function
  },
  emits: ['update:show'],
  data() {
    return { visible: this.show, isTransitioning: false }
  },
  computed: {
    modalClasses() {
      return ['modal overflow-auto', {
        fade: this.fade,
        show: this.visible,
        'd-block': this.visible || this.isTransitioning,
        [`modal-${this.color}`]: this.color
      }]
    },
    dialogClasses() {
      return ['modal-dialog', {
        'modal-dialog-centered': this.centered,
        'modal-dialog-scrollable': this.scrollable,
        [`modal-${this.size}`]: this.size
      }]
    }
  },
  watch: {
    show(value) {
      this.toggle(value)
    }
  },
  mounted() {
    if (this.show) window.addEventListener('keydown', this.hideEsc)
  },
  beforeUnmount() {
    clearTimeout(this.timeout)
    window.removeEventListener('keydown', this.hideEsc)
  },
  methods: {
    modalClick(event) {
      if (event.target === this.$el.firstElementChild && this.closeOnBackdrop) this.hide(event)
    },
    hide(event, accept = false) {
      this.$emit('update:show', false, event, accept)
      if (this.visible) window.removeEventListener('keydown', this.hideEsc)
    },
    hideEsc(event) {
      const close = this.onKey ? this.onKey('', event.keyCode) !== false : event.key === 'Escape' || event.keyCode === 27
      if (close) this.hide(event)
    },
    toggle(value) {
      setTimeout(() => { this.visible = value }, 0)
      if (value) window.addEventListener('keydown', this.hideEsc)
      if (this.fade) {
        this.isTransitioning = true
        clearTimeout(this.timeout)
        this.timeout = setTimeout(() => { this.isTransitioning = false }, 150)
      }
    }
  }
}
</script>
