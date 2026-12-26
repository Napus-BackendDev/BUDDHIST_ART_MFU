// Charts on Chart.js 2, after @coreui/vue-chartjs 1.0.6 (MIT).
import { h, markRaw, toRaw } from 'vue'
import Chart from 'chart.js'
import { customTooltips } from '@coreui/coreui-chartjs/dist/js/coreui-chartjs.js'
import '@coreui/coreui-chartjs/dist/css/coreui-chartjs.css'
import { makeUid } from './helpers'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const valueAt = (value, index) => (value !== null && typeof value === 'object' ? value[index] : value)
const defaultTooltips = {
  enabled: false,
  custom: customTooltips,
  intersect: true,
  mode: 'index',
  position: 'nearest',
  callbacks: {
    labelColor(item, chart) {
      const dataset = chart.data.datasets[item.datasetIndex]
      const color = dataset.tooltipLabelColor || dataset.pointHoverBackgroundColor || dataset.borderColor || dataset.backgroundColor
      return { backgroundColor: valueAt(color, item.index) }
    }
  }
}
// Chart.js 2 writes its own fields into the data. It must get plain objects, not Vue proxies.
const plain = value => {
  const raw = toRaw(value)
  if (Array.isArray(raw)) return raw.map(plain)
  if (raw && Object.getPrototypeOf(raw) === Object.prototype) {
    return Object.fromEntries(Object.entries(raw).map(([key, item]) => [key, plain(item)]))
  }
  return raw
}

const chartOf = (name, type) => ({
  name,
  props: { datasets: Array, labels: [Array, String], options: Object, plugins: Array },
  created() {
    this.canvasId = `__safe_id__${makeUid()}`
  },
  mounted() {
    this.chart = markRaw(new Chart(this.$refs.canvas.getContext('2d'), this.config))
  },
  beforeUnmount() {
    if (this.chart) this.chart.destroy()
  },
  watch: {
    config(value) {
      if (!this.chart) return
      Object.assign(this.chart, value)
      this.chart.update()
    }
  },
  computed: {
    shownLabels() {
      if (this.labels && typeof this.labels !== 'string') return this.labels
      const [first] = this.datasets || []
      return ((first && first.data) || []).map((_, index) => {
        if (this.labels === 'indexes') return index + 1
        return this.labels === 'months' ? MONTHS[index % 12] : ''
      })
    },
    config() {
      const ownTooltips = this.options && this.options.tooltips
      return {
        type,
        data: { datasets: plain(this.datasets), labels: plain(this.shownLabels) },
        options: { ...plain(this.options), ...(ownTooltips ? {} : { tooltips: defaultTooltips }) },
        plugins: this.plugins
      }
    }
  },
  render() {
    return h('div', [h('canvas', { id: this.canvasId, ref: 'canvas' })])
  }
})

export const CChartBar = chartOf('CChartBar', 'bar')
export const CChartLine = chartOf('CChartLine', 'line')
export const CChartPie = chartOf('CChartPie', 'pie')
