<script>
import { h, markRaw } from 'vue'
import PerfectScrollbar from 'perfect-scrollbar'

export default {
  name: 'CScrollbar',
  props: {
    settings: { type: Object, default: () => ({}) },
    switcher: { type: Boolean, default: true },
    tag: { type: String, default: 'div' }
  },
  watch: {
    switcher(on) {
      on ? this.start() : this.stop()
    }
  },
  mounted() {
    if (this.switcher) this.start()
  },
  updated() {
    this.$nextTick(() => { if (this.scrollbar) this.scrollbar.update() })
  },
  beforeUnmount() {
    this.stop()
  },
  methods: {
    start() {
      if (!this.scrollbar) this.scrollbar = markRaw(new PerfectScrollbar(this.$el, this.settings))
    },
    stop() {
      if (this.scrollbar) this.scrollbar.destroy()
      this.scrollbar = null
    }
  },
  render() {
    return h(this.tag, { style: 'position: relative' }, this.$slots.default ? this.$slots.default() : undefined)
  }
}
</script>

<style scoped src="perfect-scrollbar/css/perfect-scrollbar.css"></style>
