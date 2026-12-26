<template>
  <div class="quill-editor">
    <QuillEditor :options="allOptions" @ready="start" />
  </div>
</template>

<script>
import { QuillEditor } from '@vueup/vue-quill'
import 'quill/dist/quill.snow.css'
import { toStoredHtml } from '@/utils/richText'

/** Text with formatting. v-model holds the HTML; an empty text is ''. */
export default {
  name: 'RichTextEditor',
  components: { QuillEditor },
  props: {
    modelValue: { type: String, default: '' },
    disabled: Boolean,
    options: { type: Object, default: () => ({}) }
  },
  emits: ['update:modelValue'],
  computed: {
    allOptions() {
      return { theme: 'snow', placeholder: 'Insert text here ...', ...this.options }
    }
  },
  watch: {
    modelValue(value) {
      if (this.quill && value !== this.shown) this.show(value)
    },
    disabled(value) {
      if (this.quill) this.quill.enable(!value)
    }
  },
  beforeUnmount() {
    this.quill = null
  },
  methods: {
    start(quill) {
      this.quill = quill // not reactive: Quill compares its own objects
      quill.enable(false) // keeps the page from jumping to the editor
      if (this.modelValue) this.show(this.modelValue)
      quill.enable(!this.disabled)
      quill.on('text-change', () => {
        const html = toStoredHtml(quill.root)
        this.shown = html === '<p><br></p>' ? '' : html
        this.$emit('update:modelValue', this.shown)
      })
    },
    /** Quill converts the HTML to its own format, so scripts and event handlers never reach the page. */
    show(html) {
      this.shown = html || ''
      if (html) this.quill.setContents(this.quill.clipboard.convert({ html }))
      else this.quill.setText('')
    }
  }
}
</script>
