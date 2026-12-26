<template>
  <div :class="['progress', size && `progress-${size}`]" :style="{ height }">
    <slot><CProgressBar :value="value" /></slot>
  </div>
</template>

<script>
import CProgressBar, { progressProps } from './CProgressBar.vue'
import { oneOf } from './helpers'

export default {
  name: 'CProgress',
  components: { CProgressBar },
  props: { ...progressProps, height: String, size: oneOf('xs', 'sm') },
  provide() {
    const progress = {}
    Object.defineProperty(progress, 'props', { get: () => this.$props })
    return { progress }
  }
}
</script>
