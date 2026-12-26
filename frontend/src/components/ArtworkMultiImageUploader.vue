<template>
  <div class="artwork-multi-uploader">
    <input
      :id="inputId"
      type="file"
      multiple
      accept="image/jpeg,image/png,image/gif,image/webp,.jfif"
      :disabled="disabled || processing || items.length >= maxFiles"
      class="uploader-hidden-input"
      @change="onFilesSelected"
    />

    <label
      v-if="!hideDropzone && items.length < maxFiles"
      :for="inputId"
      class="uploader-dropcard file-upload-label"
      :class="{ 'is-disabled': disabled || processing }"
    >
      <div class="uploader-icon-ring">
        <CIcon name="cil-cloud-upload" size="xl" />
      </div>
      <div class="uploader-copy">
        <strong class="uploader-title">
          {{ $i18n.locale === 'en' ? 'Select artwork photos' : 'เลือกรูปภาพผลงาน' }}
        </strong> <span class="uploader-subtitle">
          {{ $i18n.locale === 'en'
            ? 'JPG, JFIF, PNG, GIF, WEBP (max 10 MB)'
            : 'JPG, JFIF, PNG, GIF, WEBP (ไม่เกิน 10 MB)' }}
        </span>
      </div>
      <span class="uploader-counter-pill" :class="{ 'is-full': items.length >= maxFiles }">
        {{ items.length }} / {{ maxFiles }}
      </span>
    </label>

    <div v-if="curationMode && items.length > 0" class="curation-hint">
      <CIcon name="cil-info" size="sm" class="mr-2 flex-shrink-0" /> <span>
        {{ $i18n.locale === 'en'
          ? `Select up to ${displayLimit} photos to publish on the public gallery, or remove unwanted shots.`
          : `เลือก/เรียงลำดับ ${displayLimit} รูปแรกสำหรับแสดงหน้าเว็บไซต์ หรือกดลบรูปที่ไม่ต้องการออก` }}
      </span>
    </div>

    <div v-if="errorMessage" class="alert alert-danger py-2 px-3 small mt-2 mb-0" role="alert">
      {{ errorMessage }}
    </div>

    <div v-if="processing" class="text-muted small mt-2" role="status">
      {{ $i18n.locale === 'en' ? 'Validating selected images...' : 'กำลังตรวจสอบรูปภาพ...' }}
    </div>

    <div v-if="items.length > 0" class="uploader-grid mt-3" role="list" :aria-label="$i18n.locale === 'en' ? 'Selected artwork photos' : 'รูปภาพผลงานที่เลือก'">
      <article
        v-for="(item, idx) in items"
        :key="item.id || idx"
        role="listitem"
        class="uploader-thumb-card"
        :class="{
          'is-primary': idx === 0,
          'is-public-slot': idx > 0 && idx < displayLimit,
          'is-reserve-slot': idx >= displayLimit
        }"
      >
        <button
          type="button"
          class="thumb-media"
          :title="$i18n.locale === 'en' ? 'View larger image' : 'ดูรูปขยาย'"
          :aria-label="($i18n.locale === 'en' ? 'View larger image ' : 'ดูรูปขยาย ') + (idx + 1)"
          @click="openPreview(item, idx)"
        >
          <img
            v-if="useSubmissionDirective && item.url && !(item.file)"
            v-submission-image="item.preview || item.url"
            :alt="`${$i18n.locale === 'en' ? 'Photo' : 'รูปที่'} ${idx + 1}`"
            class="thumb-img"
          />
          <img
            v-else
            :src="item.preview || item.url"
            :alt="`${$i18n.locale === 'en' ? 'Photo' : 'รูปที่'} ${idx + 1}`"
            class="thumb-img"
          />
        </button>

        <div class="thumb-info">
          <span class="slot-badge" :class="{ 'is-primary': idx === 0, 'is-public': idx > 0 && idx < displayLimit, 'is-reserve': idx >= displayLimit }">
            <template v-if="idx === 0">{{ $i18n.locale === 'en' ? '#1 Cover' : '#1 หน้าปก' }}</template>
            <template v-else-if="idx < displayLimit">{{ $i18n.locale === 'en' ? `#${idx + 1} Public` : `#${idx + 1} หน้าเว็บ` }}</template>
            <template v-else>{{ $i18n.locale === 'en' ? `#${idx + 1} Extra` : `#${idx + 1} สำรอง` }}</template>
          </span>
        </div>

        <div class="thumb-actions">
          <button
            type="button"
            class="thumb-btn thumb-btn-preview"
            :title="$i18n.locale === 'en' ? 'View larger image' : 'ดูรูปขยาย'"
            :aria-label="($i18n.locale === 'en' ? 'View larger image ' : 'ดูรูปขยาย ') + (idx + 1)"
            @click="openPreview(item, idx)"
          >
            <CIcon name="cil-image1" size="sm" />
          </button>
          <button
            v-if="idx > 0"
            type="button"
            class="thumb-btn thumb-btn-promote"
            :disabled="disabled"
            :aria-label="($i18n.locale === 'en' ? 'Set as cover photo ' : 'ตั้งเป็นรูปหน้าปก ') + (idx + 1)"
            @click="promoteToCover(idx)"
          >
            {{ $i18n.locale === 'en' ? 'Main' : 'หน้าปก' }}
          </button>
          <button
            v-if="idx > 0"
            type="button"
            class="thumb-btn thumb-btn-move"
            :disabled="disabled"
            :aria-label="($i18n.locale === 'en' ? 'Move photo earlier ' : 'เลื่อนขึ้น ') + (idx + 1)"
            @click="moveItem(idx, -1)"
          >
            &uarr;
          </button>
          <button
            v-if="idx < items.length - 1"
            type="button"
            class="thumb-btn thumb-btn-move"
            :disabled="disabled"
            :aria-label="($i18n.locale === 'en' ? 'Move photo later ' : 'เลื่อนลง ') + (idx + 1)"
            @click="moveItem(idx, 1)"
          >
            &darr;
          </button>
          <button
            type="button"
            class="thumb-btn thumb-btn-remove"
            :disabled="disabled || (minFiles > 0 && items.length <= minFiles)"
            :aria-label="($i18n.locale === 'en' ? 'Remove photo ' : 'ลบรูปที่ ') + (idx + 1)"
            @click="removeItem(idx)"
          >
            &times;
          </button>
        </div>
      </article>
    </div>

    <div ref="lightboxPortal">
      <div
        v-if="previewItem"
        class="uploader-lightbox-overlay"
        role="dialog"
        aria-modal="true"
        :aria-label="$i18n.locale === 'en' ? 'Image preview' : 'ขยายรูปภาพผลงาน'"
        @click="closePreview"
      >
        <div class="uploader-lightbox-content" @click.stop>
          <button
            type="button"
            class="uploader-lightbox-close"
            :aria-label="$i18n.locale === 'en' ? 'Close preview' : 'ปิด'"
            @click="closePreview"
          >
            &times;
          </button>
          <img
            v-if="useSubmissionDirective && previewItem.url && !(previewItem.file)"
            v-submission-image="previewItem.preview || previewItem.url"
            :alt="`${$i18n.locale === 'en' ? 'Photo' : 'รูปที่'} ${previewIndex + 1}`"
            class="uploader-lightbox-img"
          />
          <img
            v-else
            :src="previewItem.preview || previewItem.url"
            :alt="`${$i18n.locale === 'en' ? 'Photo' : 'รูปที่'} ${previewIndex + 1}`"
            class="uploader-lightbox-img"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import {
  readArtworkImage,
  MAX_ARTWORK_UPLOAD_IMAGES,
  MAX_ARTWORK_DISPLAY_IMAGES
} from '@/utils/artworkImage'

let nextUid = 1

export default {
  name: 'ArtworkMultiImageUploader',
  emits: ['update:items'],
  props: {
    items: {
      type: Array,
      default: () => []
    },
    maxFiles: {
      type: Number,
      default: MAX_ARTWORK_UPLOAD_IMAGES
    },
    displayLimit: {
      type: Number,
      default: MAX_ARTWORK_DISPLAY_IMAGES
    },
    minFiles: {
      type: Number,
      default: 0
    },
    disabled: {
      type: Boolean,
      default: false
    },
    curationMode: {
      type: Boolean,
      default: false
    },
    hideDropzone: {
      type: Boolean,
      default: false
    },
    useSubmissionDirective: {
      type: Boolean,
      default: false
    },
    inputId: {
      type: String,
      default: () => `artwork-multi-upload-${nextUid++}`
    }
  },
  data() {
    return {
      processing: false,
      errorMessage: '',
      previewItem: null,
      previewIndex: 0
    }
  },
  mounted() {
    if (this.$refs.lightboxPortal && typeof document !== 'undefined' && document.body) {
      document.body.appendChild(this.$refs.lightboxPortal)
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeydown)
    }
  },
  beforeUnmount() {
    if (this.$refs.lightboxPortal && this.$refs.lightboxPortal.parentNode) {
      this.$refs.lightboxPortal.parentNode.removeChild(this.$refs.lightboxPortal)
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeydown)
    }
  },
  methods: {
    openPreview(item, idx) {
      this.previewItem = item
      this.previewIndex = idx
    },
    closePreview() {
      this.previewItem = null
    },
    onKeydown(e) {
      if (e.key === 'Escape' && this.previewItem) {
        this.closePreview()
      }
    },
    async onFilesSelected(event) {
      const files = Array.from((event.target && event.target.files) || [])
      if (event.target) event.target.value = ''
      if (!files.length || this.processing) return

      this.errorMessage = ''
      const remaining = Math.max(0, this.maxFiles - this.items.length)
      if (remaining === 0) {
        this.errorMessage = this.$i18n.locale === 'en'
          ? `Maximum ${this.maxFiles} photos allowed.`
          : `อัปโหลดได้สูงสุด ${this.maxFiles} รูป`
        return
      }

      const selected = files.slice(0, remaining)
      if (files.length > remaining) {
        this.errorMessage = this.$i18n.locale === 'en'
          ? `Only the first ${remaining} photo(s) were added (max ${this.maxFiles}).`
          : `เลือกได้อีก ${remaining} รูป (สูงสุด ${this.maxFiles} รูป) รูปที่เกินถูกข้ามแล้ว`
      }

      this.processing = true
      const next = [...this.items]
      const failures = []
      try {
        for (const file of selected) {
          try {
            const preview = await readArtworkImage(file, this.$i18n.locale)
            next.push({
              id: `file-${nextUid++}`,
              file,
              url: '',
              preview
            })
          } catch (err) {
            failures.push(`${file.name}: ${err.message}`)
          }
        }
        if (failures.length) {
          this.errorMessage = failures[0]
        }
        if (next.length > this.items.length) {
          this.$emit('update:items', next)
        }
      } finally {
        this.processing = false
      }
    },
    promoteToCover(index) {
      if (index <= 0 || index >= this.items.length) return
      const next = [...this.items]
      const [picked] = next.splice(index, 1)
      next.unshift(picked)
      this.$emit('update:items', next)
    },
    moveItem(index, delta) {
      const target = index + delta
      if (target < 0 || target >= this.items.length) return
      const next = [...this.items]
      const temp = next[index]
      next.splice(index, 1, next[target])
      next.splice(target, 1, temp)
      this.$emit('update:items', next)
    },
    removeItem(index) {
      if (index < 0 || index >= this.items.length) return
      if (this.minFiles > 0 && this.items.length <= this.minFiles) return
      const next = [...this.items]
      next.splice(index, 1)
      this.errorMessage = ''
      this.$emit('update:items', next)
    }
  }
}
</script>

<style scoped>
.artwork-multi-uploader {
  width: 100%;
}

.uploader-hidden-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.uploader-dropcard {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  width: 100%;
  padding: 0.95rem 1.05rem;
  margin: 0;
  border: 2px dashed #d8c7c1;
  border-radius: 14px;
  background: #FAF9F6;
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease, box-shadow 180ms ease;
}

.uploader-dropcard:hover {
  border-color: #612721;
  background: #fff;
  box-shadow: 0 8px 18px rgba(97, 39, 33, 0.08);
}

.uploader-hidden-input:focus-visible + .uploader-dropcard {
  outline: 2px solid #612721;
  outline-offset: 2px;
}

.uploader-dropcard.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.uploader-icon-ring {
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #fff;
  color: #612721;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 10px rgba(97, 39, 33, 0.1);
}

.uploader-copy {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.uploader-title {
  color: #27364a;
  font-size: 0.9rem;
  font-weight: 700;
}

.uploader-subtitle {
  color: #64748b;
  font-size: 0.78rem;
  line-height: 1.35;
}

.uploader-counter-pill {
  flex: 0 0 auto;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  background: rgba(97, 39, 33, 0.1);
  color: #612721;
}

.uploader-counter-pill.is-full {
  background: rgba(254, 194, 96, 0.35);
  color: #612721;
}

.curation-hint {
  display: flex;
  align-items: center;
  margin-top: 0.65rem;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: rgba(254, 194, 96, 0.18);
  color: #5c3a00;
  font-size: 0.82rem;
  font-weight: 600;
}

.uploader-grid {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.uploader-thumb-card {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0.6rem;
  padding: 6px 8px;
  border-radius: 12px;
  border: 1.5px solid #e2e8f0;
  background: #ffffff;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.uploader-thumb-card.is-primary {
  border-color: #612721;
  box-shadow: 0 4px 10px rgba(97, 39, 33, 0.1);
}

.uploader-thumb-card.is-public-slot {
  border-color: #b7791f;
}

.uploader-thumb-card.is-reserve-slot {
  border-style: dashed;
}

.thumb-media {
  position: relative;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #FAF9F6;
  overflow: hidden;
  cursor: pointer;
}

.thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.thumb-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
}

.slot-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  color: #ffffff;
  background: #475569;
  white-space: nowrap;
}

.slot-badge.is-primary {
  background: #612721;
}

.slot-badge.is-public {
  background: #9a681d;
}

.thumb-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.thumb-btn-preview {
  color: #4a1d18;
  border-color: rgba(74, 29, 24, 0.28);
}

.uploader-lightbox-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15, 23, 42, 0.86);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.uploader-lightbox-content {
  position: relative;
  max-width: 90vw;
  max-height: 85vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.uploader-lightbox-img {
  max-width: 90vw;
  max-height: 85vh;
  object-fit: contain;
  border-radius: 12px;
  background: #ffffff;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
}

.uploader-lightbox-close {
  position: absolute;
  top: -14px;
  right: -14px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  background: #612721;
  color: #ffffff;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.thumb-btn {
  min-width: 28px;
  min-height: 28px;
  padding: 0 6px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: background-color 150ms ease, color 150ms ease, transform 150ms ease;
}

.thumb-btn:hover:not(:disabled) {
  background: #612721;
  color: #ffffff;
  border-color: #612721;
}

.thumb-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.thumb-btn:focus-visible {
  outline: 2px solid #612721;
  outline-offset: 2px;
}

.thumb-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.thumb-btn-promote {
  margin-right: auto;
  color: #612721;
  border-color: rgba(97, 39, 33, 0.35);
}

.thumb-btn-remove {
  color: #b91c1c;
  border-color: rgba(185, 28, 28, 0.3);
}

.thumb-btn-remove:hover:not(:disabled) {
  background: #b91c1c;
  border-color: #b91c1c;
  color: #ffffff;
}

@media (pointer: coarse) {
  .thumb-btn {
    min-width: 40px;
    min-height: 40px;
  }
}
</style>
