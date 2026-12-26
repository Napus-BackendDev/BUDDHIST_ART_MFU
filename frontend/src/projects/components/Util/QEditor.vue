<template>
  <div>
    <RichTextEditor :model-value="content['value']"
                  @update:model-value="onEditor"
                  :disabled="disabled"
                  :options="editorOptions"
    />
  </div>
</template>

<script>
import RichTextEditor from '@/components/RichTextEditor.vue'

export default {
  name: 'QEditor',
  components: { RichTextEditor },
  props: {
    caption: {
      type: String,
      default: ' Campus '
    },
    content: Object,

    disabled: {
      type: Boolean,
      default: false
    },
  },

  data() {
    return {
      editorOptions: {
        modules: {
          toolbar: [
            ['bold', 'italic', 'underline', 'strike'],
            // ['blockquote', 'code-block'],
            // [{ 'header': 1 }, { 'header': 2 }],
            // [{ 'list': 'ordered' }, { 'list': 'bullet' }],
            // [{ 'script': 'sub' }, { 'script': 'super' }],
            // [{ 'indent': '-1' }, { 'indent': '+1' }],
            // [{ 'direction': 'rtl' }],
            // [{ 'size': ['small', false, 'large', 'huge'] }],
            [{ 'header': [1, 2, 3, 4, 5, 6, false] }],
            [{ 'color': [] }, { 'background': [] }],
            [{ 'font': [] }],
            [{ 'align': [] }],
            ['clean'],
            ['link', 'image', 'video']
          ],
        },
        theme: "snow",
      },
    };
  },

  methods: {
    onEditor(html) {
      if (this.content) {
        this.content['value'] = html;
      }
    },
  },
};
</script>

<style scoped>
/* ปรับแต่งสไตล์เพิ่มได้ที่นี่ */
</style>
