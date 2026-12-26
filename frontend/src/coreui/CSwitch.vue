<template>
  <label :class="[classes, $attrs.class]" :style="$attrs.style">
    <input v-bind="control" :type="type" :checked="state" class="c-switch-input form-check-input" @change="onChange">
    <span :data-checked="labelOn" :data-unchecked="labelOff" class="c-switch-slider"></span>
  </label>
</template>

<script>
import { oneOf, splitAttrs } from './helpers'

export default {
  name: 'CSwitch',
  inheritAttrs: false,
  props: {
    color: String,
    variant: oneOf('outline', 'opposite', '3d'),
    size: oneOf('lg', 'sm'),
    shape: oneOf('pill', 'square'),
    checked: Boolean,
    labelOn: String,
    labelOff: String,
    type: { type: String, default: 'checkbox' }
  },
  emits: ['update:checked'],
  data() {
    return { state: this.checked }
  },
  watch: {
    checked(value) {
      this.state = value
    }
  },
  computed: {
    control() {
      return splitAttrs(this.$attrs).control
    },
    classes() {
      return ['c-switch form-check-label', {
        [`c-switch-${this.size}`]: this.size,
        [`c-switch-${this.shape}`]: this.shape,
        [`c-switch${this.variant ? `-${this.variant}` : ''}-${this.color}`]: this.color,
        'c-switch-label': this.labelOn || this.labelOff
      }]
    }
  },
  methods: {
    onChange(event) {
      this.state = event.target.checked
      this.$emit('update:checked', event.target.checked, event)
    }
  }
}
</script>
