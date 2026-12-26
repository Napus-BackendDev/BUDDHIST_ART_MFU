<template>
  <nav aria-label="pagination">
    <ul :class="`pagination ${size ? `pagination-${size}` : ''} justify-content-${align}`">
      <li v-if="doubleArrows" :class="['page-item', { disabled: atStart }]">
        <CLink class="page-link" :disabled="atStart" aria-label="Go to first page" @click="setPage(1)">
          <slot name="first-button">&laquo;</slot>
        </CLink>
      </li>
      <li v-if="arrows" :class="['page-item', { disabled: atStart }]">
        <CLink class="page-link" :disabled="atStart" aria-label="Go to previous page" @click="setPage(activePage - 1)">
          <slot name="previous-button">&lsaquo;</slot>
        </CLink>
      </li>
      <li v-if="beforeDots" role="separator" class="page-item disabled"><span class="page-link">…</span></li>
      <li v-for="item in items" :key="item" :class="[{ active: activePage === item }, 'page-item']">
        <CLink
          class="page-link c-page-link-number"
          :aria-label="activePage === item ? `Current page ${item}` : `Go to page ${item}`"
          @click="setPage(item, $event)"
        >{{ item }}</CLink>
      </li>
      <li v-if="afterDots" role="separator" class="page-item disabled"><span class="page-link">…</span></li>
      <li v-if="arrows" :class="['page-item', { disabled: atEnd }]">
        <CLink class="page-link" :disabled="atEnd" aria-label="Go to next page" @click="setPage(activePage + 1)">
          <slot name="next-button">&rsaquo;</slot>
        </CLink>
      </li>
      <li v-if="doubleArrows" :class="['page-item', { disabled: atEnd }]">
        <CLink class="page-link" :disabled="atEnd" aria-label="Go to last page" @click="setPage(pages)">
          <slot name="last-button">&raquo;</slot>
        </CLink>
      </li>
    </ul>
  </nav>
</template>

<script>
import { oneOf } from './helpers'
import { CLink } from './link'

export default {
  name: 'CPagination',
  components: { CLink },
  props: {
    activePage: { type: Number, default: 1 },
    pages: { type: Number, default: 10 },
    size: oneOf('sm', 'lg'),
    align: { type: String, default: 'start' },
    limit: { type: Number, default: 5 },
    dots: { type: Boolean, default: true },
    arrows: { type: Boolean, default: true },
    doubleArrows: { type: Boolean, default: true }
  },
  emits: ['update:activePage'],
  watch: {
    pages: {
      immediate: true,
      handler(value) {
        if (value && value < this.activePage) this.$emit('update:activePage', value, true)
      }
    }
  },
  computed: {
    atStart() {
      return this.activePage === 1
    },
    atEnd() {
      return this.activePage === this.pages
    },
    showDots() {
      return this.dots && this.limit > 4 && this.limit < this.pages
    },
    before() {
      return Math.floor((this.limit - 1) / 2)
    },
    after() {
      return Math.ceil((this.limit - 1) / 2)
    },
    beforeDots() {
      return this.showDots && this.activePage > this.before + 1
    },
    afterDots() {
      return this.showDots && this.activePage < this.pages - this.after
    },
    items() {
      const length = Math.min(this.pages, this.limit - this.afterDots - this.beforeDots)
      if (this.activePage - this.before <= 1) return Array.from({ length }, (_, index) => index + 1)
      const range = this.activePage + this.after
      const last = range >= this.pages ? this.pages : range - this.afterDots
      return Array.from({ length }, (_, index) => last - index).reverse()
    }
  },
  methods: {
    setPage(number, event = null) {
      if (number === this.activePage) return
      this.$emit('update:activePage', number, false)
      if (event) this.keepFocus(Number(event.target.innerHTML))
    },
    keepFocus(number) {
      this.$nextTick(() => {
        Array.from(this.$el.getElementsByClassName('c-page-link-number'))
          .filter(item => Number(item.innerHTML) === number).forEach(item => item.focus())
      })
    }
  }
}
</script>
