<template>
  <img v-if="src" :src="src" role="img" />
  <svg v-else-if="use" xmlns="http://www.w3.org/2000/svg" :class="classes" role="img"><use :href="use"></use></svg>
  <svg v-else xmlns="http://www.w3.org/2000/svg" :viewBox="viewBox" :class="classes" role="img" v-html="titleCode + iconCode"></svg>
</template>

<script>
const camelCase = text => text.replace(/([-_][a-z0-9])/ig, part => part.toUpperCase()).replace(/-/g, '')

export default {
  name: 'CIcon',
  props: {
    name: String,
    content: [String, Array],
    size: String,
    customClasses: [String, Array, Object],
    src: String,
    title: String,
    use: String
  },
  computed: {
    code() {
      if (this.content) return this.content
      const icons = this.$root.$options.icons
      if (!icons || !this.name) return undefined
      const key = this.name.includes('-') ? camelCase(this.name) : this.name
      if (!icons[key] && process.env.NODE_ENV === 'development') console.error(`CIcon: "${key}" is not registered in $root.icons object.`)
      return icons[key]
    },
    titleCode() {
      return this.title ? `<title>${this.title}</title>` : ''
    },
    iconCode() {
      return Array.isArray(this.code) ? this.code[1] || this.code[0] : this.code
    },
    viewBox() {
      const scale = Array.isArray(this.code) && this.code.length > 1 ? this.code[0] : '64 64'
      return this.$attrs.viewBox || `0 0 ${scale}`
    },
    classes() {
      const custom = this.size === 'custom' || (!this.size && (this.$attrs.width || this.$attrs.height))
      const size = custom ? 'custom-size' : this.size
      return this.customClasses || ['c-icon', { [`c-icon-${size}`]: size }]
    }
  }
}
</script>
