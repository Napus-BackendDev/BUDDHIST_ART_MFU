<template>
    <CModal 
        title="Add New News" 
        :show="show" 
        @update:show="$emit('update:show', $event)"
        size="lg"
        centered
        class="create-news-modal admin-modal"
    >
        <template #header>
            <div class="modal-header-custom w-100 d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <div class="icon-square bg-blue-light text-blue mr-3">
                        <CIcon name="cil-newspaper" size="lg" />
                    </div>
                    <div>
                        <h5 class="modal-title font-weight-bold">{{ $i18n.locale === 'en' ? 'Add New News' : 'เพิ่มข่าวใหม่' }}</h5>
                        <p class="text-muted small mb-0">{{ $i18n.locale === 'en' ? 'Create a new announcement or update for the community.' : 'สร้างประกาศหรือการอัปเดตใหม่สำหรับชุมชน' }}</p>
                    </div>
                </div>
                <button class="close-btn" @click="$emit('update:show', false)">
                    <CIcon name="cil-x" size="sm" />
                </button>
            </div>
        </template>

        <div class="px-3 py-2" v-if="previewing">
            <NewsPreviewPanel :title="form.title" :html="form.description" :images="imagePreviews" :cover-index="coverIndex" />
        </div>
        <div class="px-3 py-2" v-show="!previewing">
            <!-- Title Row -->
            <CRow>
                <CCol md="12">
                    <div class="form-group-custom">
                        <label class="form-label">{{ $i18n.locale === 'en' ? 'News Title' : 'หัวข้อข่าว' }}</label>
                        <CInput 
                            v-model="form.title" 
                            :placeholder="$i18n.locale === 'en' ? 'e.g. New Exhibition Opening Soon' : 'เช่น นิทรรศการใหม่เปิดเร็วๆ นี้'" 
                            class="custom-input mb-0"
                        />
                    </div>
                </CCol>
            </CRow>

            <!-- Content Row -->
            <CRow>
                <CCol md="12">
                    <div class="form-group-custom">
                        <label class="form-label">{{ $i18n.locale === 'en' ? 'Content' : 'เนื้อหา' }}</label>
                        <RichTextEditor 
                            v-model="form.description" 
                            :options="editorOptions"
                            class="custom-quill-editor"
                        />
                    </div>
                </CCol>
            </CRow>

            <!-- File Upload Row -->
            <CRow>
                <CCol md="12">
                    <div class="form-group-custom">
                        <label class="form-label">{{ $i18n.locale === 'en' ? 'News Images (Multiple) - Click an image to set as cover' : 'รูปภาพข่าว (หลายรูป) - คลิกที่รูปเพื่อตั้งเป็นหน้าปก' }}</label>
                        <div class="multiple-upload-container">
                            <input 
                                type="file" 
                                id="news-images-upload" 
                                @change="handleMultipleFileUpload" 
                                accept="image/jpeg,image/png,image/gif,image/webp,.jfif"
                                multiple
                                class="file-input-hidden"
                            />
                            <label for="news-images-upload" class="upload-trigger-card mb-3">
                                <div class="upload-placeholder py-4 text-center">
                                    <CIcon name="cil-cloud-upload" size="xl" class="text-blue mb-2" />
                                    <div class="font-weight-bold">{{ $i18n.locale === 'en' ? 'Click to upload multiple images' : 'คลิกเพื่ออัปโหลดรูปภาพหลายรูป' }}</div>
                                    <div class="text-muted small">
                                        {{ $i18n.locale === 'en' ? 'PNG, JPG, JFIF, GIF or WEBP (Max 12 images including cover)' : 'PNG, JPG, JFIF, GIF หรือ WEBP (สูงสุด 12 รูป รวมภาพหน้าปก)' }}
                                        ({{ form.images.length }}/{{ maxImages }})
                                    </div>
                                </div>
                            </label>
                            <div v-if="imageLimitWarning" class="alert alert-warning py-2 px-3 small mb-3" role="status">
                                {{ imageLimitWarning }}
                            </div>

                            <div v-if="imagePreviews.length > 0" class="previews-grid">
                                <div 
                                    v-for="(preview, index) in imagePreviews" 
                                    :key="index" 
                                    class="preview-item clickable-thumbnail"
                                    :class="{ 'border-primary-highlight': coverIndex === index }"
                                    @click="setCoverIndex(index)"
                                >
                                    <button type="button" class="cover-select-btn" :aria-label="($i18n.locale === 'en' ? 'Set cover image ' : 'เลือกภาพหน้าปก ') + (index + 1)" :aria-pressed="String(coverIndex === index)" @click.stop="setCoverIndex(index)">
                                        <img :src="preview" class="preview-img" alt="" />
                                    </button>
                                    <div class="cover-badge" v-if="coverIndex === index">
                                        {{ $i18n.locale === 'en' ? 'Cover' : 'หน้าปก' }}
                                    </div>
                                    <div class="set-cover-overlay" v-else>
                                        {{ $i18n.locale === 'en' ? 'Set Cover' : 'ตั้งเป็นหน้าปก' }}
                                    </div>
                                    <button type="button" class="remove-img-btn" :aria-label="($i18n.locale === 'en' ? 'Remove image ' : 'นำภาพออก ') + (index + 1)" @click.stop="removeImage(index)">
                                        <CIcon name="cil-x" size="sm" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </CCol>
            </CRow>
        </div>

        <template #footer>
            <div class="w-100 d-flex justify-content-end align-items-center py-2">
                <CButton variant="outline" color="secondary" class="mr-auto news-preview-toggle" :disabled="saving" @click="previewing = !previewing">
                    {{ previewing ? ($i18n.locale === 'en' ? 'Back to edit' : 'กลับไปแก้ไข') : ($i18n.locale === 'en' ? 'Preview' : 'ดูตัวอย่าง') }}
                </CButton>
                <LoadingButton 
                    variant="ghost" 
                    @click="$emit('update:show', false)"
                    class="btn-cancel mr-3"
                    :disabled="saving"
                >
                    {{ $i18n.locale === 'en' ? 'Cancel' : 'ยกเลิก' }}
                </LoadingButton>
                <LoadingButton 
                    color="primary" 
                    @click="onSave"
                    class="btn-save-news"
                    :disabled="!isFormValid"
                    :loading="saving"
                    :loading-text="$i18n.locale === 'en' ? 'Creating...' : 'กำลังสร้าง...'"
                >
                    {{ $i18n.locale === 'en' ? 'Create News' : 'สร้างข่าว' }}
                </LoadingButton>
            </div>
        </template>
    </CModal>
</template>

<script>
import RichTextEditor from '@/components/RichTextEditor.vue'
import NewsPreviewPanel from './NewsPreviewPanel.vue'
import { MAX_NEWS_IMAGES, takeAllowedNewsFiles } from '@/utils/newsImages'

export default {
    name: 'NewsCreateModal',
    emits: ['update:show', 'save'],
    components: {
        RichTextEditor,
        NewsPreviewPanel
    },
    props: {
        show: {
            type: Boolean,
            default: false
        },
        saving: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            previewing: false,
            maxImages: MAX_NEWS_IMAGES,
            imageLimitWarning: '',
            imagePreviews: [],
            coverIndex: 0,
            form: {
                title: '',
                description: '',
                images: []
            },
            editorOptions: {
                modules: {
                    toolbar: [
                        [{ 'size': ['small', false, 'large', 'huge'] }],
                        ['bold', 'italic', 'underline'],
                        ['link'],
                        ['clean']
                    ]
                },
                placeholder: this.$i18n.locale === 'en' ? 'Enter news content...' : 'กรอกเนื้อหาข่าว...',
                theme: 'snow'
            }
        }
    },
    watch: {
        show(value) {
            if (value) { this.resetForm(); this.previewing = false; }
        }
    },
    computed: {
        isFormValid() {
            return this.form.title && this.form.title.trim() !== '' && 
                   this.form.description && this.form.description.trim() !== '';
        }
    },
    methods: {
        getName(lang, field) {
            if (!field) return 'N/A';
            if (typeof field === 'string') return field;
            if (Array.isArray(field)) {
                const obj = field.find(f => f.key === lang) || field[0];
                return obj ? obj.value : 'N/A';
            }
            return 'N/A';
        },
        handleMultipleFileUpload(event) {
            const rawFiles = Array.from(event.target.files || []);
            event.target.value = '';
            if (rawFiles.length === 0) return;

            const { accepted, rejectedCount, invalidCount } = takeAllowedNewsFiles(rawFiles, 0, this.form.images.length, MAX_NEWS_IMAGES);
            if ('imageLimitWarning' in this) {
                const isEn = this.$i18n && this.$i18n.locale === 'en';
                this.imageLimitWarning = rejectedCount > 0
                    ? (isEn ? `Maximum ${MAX_NEWS_IMAGES} images allowed (including cover). Extra files were ignored.` : `อัปโหลดได้สูงสุด ${MAX_NEWS_IMAGES} รูป (รวมภาพหน้าปก) รูปที่เกินถูกข้ามแล้ว`)
                    : invalidCount > 0
                        ? (isEn ? 'Files that are not JPG, JFIF, PNG, GIF, or WEBP, or are larger than 10 MB, were skipped.' : 'ข้ามไฟล์ที่ไม่ใช่ JPG, JFIF, PNG, GIF หรือ WEBP หรือมีขนาดเกิน 10 MB แล้ว')
                        : '';
            }

            accepted.forEach(file => {
                this.form.images.push(file);
                const reader = new FileReader();
                reader.onload = (e) => {
                    this.imagePreviews.push(e.target.result);
                };
                reader.readAsDataURL(file);
            });
        },
        removeImage(index) {
            this.form.images.splice(index, 1);
            this.imagePreviews.splice(index, 1);
            this.imageLimitWarning = '';
            if (this.coverIndex === index) {
                this.coverIndex = 0;
            } else if (this.coverIndex > index) {
                this.coverIndex--;
            }
        },
        setCoverIndex(index) {
            this.coverIndex = index;
        },
        onSave() {
            if (this.saving || !this.isFormValid) return;
            const images = [...this.form.images];
            // Reorder form.images based on coverIndex
            if (this.coverIndex > 0 && this.coverIndex < images.length) {
                const coverImage = images[this.coverIndex];
                images.splice(this.coverIndex, 1);
                images.unshift(coverImage);
            }

            const payload = {
                title: [{ key: 'en', value: this.form.title }, { key: 'th', value: this.form.title }],
                description: [{ key: 'en', value: this.form.description }, { key: 'th', value: this.form.description }],
                _images: images,
                newCoverIndex: 0 // Since we reordered form.images, the cover is always index 0 of the uploaded files
            };

            this.$emit('save', payload);
        },
        resetForm() {
            this.form = {
                title: '',
                description: '',
                images: []
            };
            this.imagePreviews = [];
            this.imageLimitWarning = '';
            this.coverIndex = 0;
        }
    }
}
</script>

<style scoped>
.cover-select-btn { display: block; width: 100%; height: 100%; padding: 0; border: 0; background: transparent; cursor: pointer; }
.cover-select-btn:focus-visible { outline: 2px solid #612721; outline-offset: -3px; }
.form-group-custom { margin-bottom: 1.25rem; }
.form-label { display: block; font-size: 0.75rem; font-weight: 800; text-transform: uppercase; color: #64748b; margin-bottom: 0.75rem; letter-spacing: 0.05em; }
.custom-input :deep(.form-control) { border-radius: 12px; border: 1px solid #f1f5f9; padding: 0.85rem 1.25rem; font-size: 1rem; background-color: #f8fafc; }
.custom-input :deep(.form-control:focus) { border-color: #3b82f633; background-color: #ffffff; box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.05); }

.custom-quill-editor :deep(.ql-toolbar) {
    border-top-left-radius: 12px;
    border-top-right-radius: 12px;
    border-color: #f1f5f9;
    background-color: #f8fafc;
}
.custom-quill-editor :deep(.ql-container) {
    border-bottom-left-radius: 12px;
    border-bottom-right-radius: 12px;
    border-color: #f1f5f9;
    min-height: 180px;
    font-family: var(--app-font-family);
    font-size: 1rem;
    background-color: #ffffff;
}

.multiple-upload-container { width: 100%; }
.upload-trigger-card { border: 2px dashed #e2e8f0; border-radius: 16px; background-color: #f8fafc; cursor: pointer; display: block; transition: all 0.2s; }
.upload-trigger-card:hover { border-color: #3b82f6; background-color: #f1f5f9; }
.file-input-hidden { display: none; }

.previews-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: 14px; }
.preview-item { position: relative; width: 100%; height: 110px; border-radius: 12px; overflow: hidden; border: 2px solid #e2e8f0; transition: all 0.25s ease; cursor: pointer; }
.preview-img { width: 100%; height: 100%; object-fit: cover; }
.remove-img-btn { position: absolute; top: 4px; right: 4px; background: rgba(239, 68, 68, 0.9); color: white; border: none; border-radius: 50%; width: 20px; height: 20px; display: flex; align-items: center; justify-content: center; cursor: pointer; z-index: 5; }

.preview-item.border-primary-highlight {
    border-color: #321fdb;
    box-shadow: 0 0 0 3px rgba(50, 31, 219, 0.25);
}

.cover-badge {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    background: rgba(50, 31, 219, 0.9);
    color: white;
    font-size: 10px;
    text-align: center;
    padding: 3px 0;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    z-index: 2;
}

.set-cover-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.4);
    color: white;
    font-size: 11px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.2s ease;
    z-index: 2;
}
.preview-item:hover .set-cover-overlay {
    opacity: 1;
}

.icon-square { width: 56px; height: 56px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
.bg-blue-light { background-color: #3b82f611; }
.text-blue { color: #3b82f6; }
.close-btn { background: transparent; border: none; padding: 8px; color: #94a3b8; }
:deep(.modal-content) { border-radius: 20px; border: none; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15); }
</style>
