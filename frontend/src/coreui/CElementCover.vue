<template>
  <div :style="{ ...coords, position: 'absolute', 'background-color': `rgb(255,255,255,${opacity})` }">
    <div v-if="center" style="position: absolute; top: 50%; left: 50%; transform: translateX(-50%) translateY(-50%)">
      <slot><CSpinner grow size="lg" color="primary" /></slot>
    </div>
    <slot v-else><CSpinner size="lg" color="primary" /></slot>
  </div>
</template>

<script>
import { CSpinner } from './basic'

export default {
  name: 'CElementCover',
  components: { CSpinner },
  props: { boundaries: Array, center: { type: Boolean, default: true }, opacity: { type: Number, default: 0.4 } },
  data() {
    return { coords: { top: 0, bottom: 0, left: 0, right: 0 } }
  },
  mounted() {
    if (!this.boundaries) return
    const parent = this.$el.parentElement
    const outer = parent.getBoundingClientRect()
    this.boundaries.forEach(({ sides, query }) => {
      const element = parent.querySelector(query)
      if (!element || !sides) return
      const inner = element.getBoundingClientRect()
      sides.forEach(side => { this.coords[side] = `${Math.abs(inner[side] - outer[side])}px` })
    })
  }
}
</script>
