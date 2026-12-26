<template>
  <div
    :class="['progress-bar', { [`bg-${bar.color}`]: bar.color, 'progress-bar-striped': bar.striped || bar.animated, 'progress-bar-animated': bar.animated }]"
    :style="{ width: `${100 * (bar.value / bar.max)}%` }"
    role="progressbar"
    aria-valuemin="0"
    :aria-valuemax="String(bar.max)"
    :aria-valuenow="shownValue"
  ><slot>{{ text }}</slot></div>
</template>

<script>
import { camelize } from 'vue'

export const progressProps = {
  color: String,
  striped: Boolean,
  animated: Boolean,
  precision: { type: Number, default: 0 },
  showPercentage: Boolean,
  showValue: Boolean,
  max: { type: Number, default: 100 },
  value: { type: Number, default: 0 }
}

export default {
  name: 'CProgressBar',
  props: progressProps,
  inject: { progress: { default: () => ({ props: {} }) } },
  computed: {
    // Values set on the bar itself win over those of the surrounding CProgress.
    bar() {
      const own = Object.keys(this.$.vnode.props || {}).map(camelize)
      return Object.keys(progressProps).reduce((result, key) => {
        const outer = this.progress.props[key]
        result[key] = outer !== undefined && !own.includes(key) ? outer : this[key]
        return result
      }, {})
    },
    shownValue() {
      return this.bar.value.toFixed(progressProps.precision.default)
    },
    text() {
      if (this.bar.showPercentage) {
        const scale = Math.pow(10, this.bar.precision)
        return `${Math.round((100 * scale * this.bar.value) / this.bar.max) / scale}%`
      }
      return this.bar.showValue ? this.shownValue : undefined
    }
  }
}
</script>
