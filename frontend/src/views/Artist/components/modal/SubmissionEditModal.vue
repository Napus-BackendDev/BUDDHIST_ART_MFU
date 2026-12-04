<template>
    <CModal 
        :title="isEn ? 'Edit Artwork' : 'แก้ไขผลงานศิลปะ'" 
        :show="show" 
        @update:show="$emit('update:show', $event)"
        size="lg"
        centered
        class="edit-artwork-modal"
    >
        <template #header>
            <div class="modal-header-custom w-100 d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <div class="icon-square bg-red-light text-red mr-3">
                        <CIcon name="cil-pencil" size="lg" />
                    </div>
                    <div>
                        <h5 class="modal-title font-weight-bold">{{ isEn ? 'Edit Artwork' : 'แก้ไขผลงานศิลปะ' }}</h5>
                        <p class="text-muted small mb-0">{{ isEn ? 'Review and update your submission details in 2 short steps.' : 'ตรวจสอบและแก้ไขรายละเอียดผลงานที่ส่งใน 2 ขั้นตอนสั้น ๆ' }}</p>
                    </div>
                </div>
                <button type="button" class="close-btn" :aria-label="isEn ? 'Close' : 'ปิด'" @click="$emit('update:show', false)">
                    <CIcon name="cil-x" size="sm" />
                </button>
            </div>
        </template>

        <div class="wizard-body px-3 py-2">
            <!-- Rejection Reason Alert -->
            <div class="alert alert-danger d-flex align-items-center mb-4 rounded-xl border border-danger-subtle bg-danger-faded p-3" v-if="artwork && artwork.rejectionReason">
                <CIcon name="cil-warning" class="text-danger mr-3" size="lg" />
                <div>
                    <h6 class="alert-heading font-weight-bold mb-1 text-danger">{{ isEn ? 'Reason for Rejection / Feedback' : 'เหตุผลที่ไม่ผ่านการประเมิน / ข้อเสนอแนะ' }}</h6>
                    <p class="mb-0 text-danger font-weight-bold">{{ artwork.rejectionReason }}</p>
                </div>
            </div>

            <div class="wizard-content-grid">
                <div class="wizard-form-column">
                    <!-- Step 1: Thai Info -->
                    <div v-show="currentStep === 1" class="wizard-panel">
                        <div class="step-heading">
                            <span>01</span>
                            <div>
                                <h6>{{ isEn ? 'Artwork details in Thai' : 'ข้อมูลเบื้องต้นของผลงาน' }}</h6>
                                <p>{{ isEn ? 'Update the Thai reference information first.' : 'แก้ไขข้อมูลอ้างอิงภาษาไทยก่อน' }}</p>
                            </div>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Artwork Title (TH)' : 'ชื่อผลงาน (ภาษาไทย)' }} *</label>
                            <CInput
                                v-model="form.title.th"
                                :aria-label="isEn ? 'Artwork Title (TH)' : 'ชื่อผลงาน (ภาษาไทย)'"
                                :placeholder="isEn ? 'Enter artwork title in Thai' : 'กรอกชื่อผลงานภาษาไทย'"
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Category' : 'หมวดหมู่' }} *</label>
                            <CDropdown :key="`th-cat-${form.category}`" :caret="false" class="w-100">
                                <template #toggler>
                                    <CButton class="custom-select-btn">
                                        <span class="text-dark">{{ selectedCategoryName }}</span>
                                        <CIcon name="cil-chevron-bottom" class="dropdown-icon" />
                                    </CButton>
                                </template>
                                <div class="w-100 border-0 shadow-lg mt-2">
                                    <CDropdownItem
                                        v-for="cat in categories"
                                        :key="cat._id"
                                        @click="handleCategorySelect(cat._id)"
                                    >
                                        {{ getName(isEn ? 'en' : 'th', cat) }}
                                    </CDropdownItem>
                                </div>
                            </CDropdown>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Technique (TH)' : 'เทคนิคที่ใช้ (ภาษาไทย)' }}</label>
                            <CInput
                                v-model="form.technique.th"
                                :aria-label="isEn ? 'Technique (TH)' : 'เทคนิคที่ใช้ (ภาษาไทย)'"
                                :placeholder="isEn ? 'e.g. Oil on Canvas (Thai)' : 'เช่น สีน้ำมันบนผ้าใบ'"
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">
                                {{ isEn
                                    ? `Dimensions (${is3D ? 'Width × Length × Height' : 'Width × Length'})`
                                    : `ขนาด (${is3D ? 'กว้าง × ยาว × สูง' : 'กว้าง × ยาว'})` }} *
                            </label>
                            <div class="d-flex align-items-center flex-wrap dimensions-inputs-row">
                                <div class="dimension-field flex-grow-1">
                                    <div class="input-group-custom">
                                        <span class="dimension-prefix">W</span>
                                        <CInput
                                            type="number"
                                            v-model="form.width"
                                            :aria-label="isEn ? 'Width' : 'ความกว้าง'"
                                            :placeholder="isEn ? 'Width' : 'ความกว้าง'"
                                            class="custom-input-with-prefix mb-0"
                                        />
                                    </div>
                                </div>
                                <div class="mx-2 text-muted font-weight-bold">×</div>
                                <div class="dimension-field flex-grow-1">
                                    <div class="input-group-custom">
                                        <span class="dimension-prefix">L</span>
                                        <CInput
                                            type="number"
                                            v-model="form.height"
                                            :aria-label="isEn ? 'Length' : 'ความยาว'"
                                            :placeholder="isEn ? 'Length' : 'ความยาว'"
                                            class="custom-input-with-prefix mb-0"
                                        />
                                    </div>
                                </div>
                                <template v-if="is3D">
                                    <div class="mx-2 text-muted font-weight-bold">×</div>
                                    <div class="dimension-field flex-grow-1">
                                        <div class="input-group-custom">
                                            <span class="dimension-prefix">H</span>
                                            <CInput
                                                type="number"
                                                v-model="form.depth"
                                                :aria-label="isEn ? 'Height' : 'ความสูง'"
                                                :placeholder="isEn ? 'Height' : 'ความสูง'"
                                                class="custom-input-with-prefix mb-0"
                                            />
                                        </div>
                                    </div>
                                </template>
                                <div class="ml-sm-2 dimension-unit-col">
                                    <CDropdown :key="`th-unit-${form.unit}`" :caret="false">
                                        <template #toggler>
                                            <CButton class="custom-select-btn" style="min-width: 80px; height: 46px;">
                                                <span class="text-dark">{{ isEn ? (form.unit || 'Unit') : (form.unit ? getUnitTH(form.unit) : 'หน่วย') }}</span>
                                                <CIcon name="cil-chevron-bottom" class="dropdown-icon ml-1" />
                                            </CButton>
                                        </template>
                                        <div class="border-0 shadow-lg mt-2">
                                            <CDropdownItem v-for="u in unitOptions" :key="u.en" @click="form.unit = u.en">
                                                {{ isEn ? u.en : u.th }}
                                            </CDropdownItem>
                                        </div>
                                    </CDropdown>
                                </div>
                            </div>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Remark (TH)' : 'หมายเหตุ (ภาษาไทย)' }}</label>
                            <CInput
                                v-model="form.remark.th"
                                :aria-label="isEn ? 'Remark (TH)' : 'หมายเหตุ (ภาษาไทย)'"
                                :placeholder="isEn ? 'Additional notes in Thai...' : 'หมายเหตุเพิ่มเติมเกี่ยวกับผลงาน'"
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom mb-0">
                            <label class="form-label">{{ isEn ? 'Description (TH)' : 'รายละเอียดผลงาน (ภาษาไทย)' }}</label>
                            <CTextarea
                                v-model="form.description.th"
                                :aria-label="isEn ? 'Description (TH)' : 'รายละเอียดผลงาน (ภาษาไทย)'"
                                :placeholder="isEn ? 'Artwork description in Thai...' : 'อธิบายแนวคิด ที่มา หรือรายละเอียดของผลงาน'"
                                rows="3"
                                class="custom-textarea"
                            />
                        </div>
                    </div>

                    <!-- Step 2: English Info -->
                    <div v-show="currentStep === 2" class="wizard-panel">
                        <div class="step-heading">
                            <span>02</span>
                            <div>
                                <h6>{{ isEn ? 'Artwork details in English' : 'ข้อมูลผลงานภาษาอังกฤษ' }}</h6>
                                <p>{{ isEn ? 'Review and update matching English information.' : 'ตรวจสอบและแก้ไขข้อมูลภาษาอังกฤษของผลงาน' }}</p>
                            </div>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Artwork Title (EN)' : 'ชื่อผลงาน (ภาษาอังกฤษ)' }} *</label>
                            <CInput
                                v-model="form.title.en"
                                :aria-label="isEn ? 'Artwork Title (EN)' : 'ชื่อผลงาน (ภาษาอังกฤษ)'"
                                placeholder="e.g. The Golden Serenity"
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Category' : 'หมวดหมู่' }} *</label>
                            <CDropdown :key="`en-cat-${form.category}`" :caret="false" class="w-100">
                                <template #toggler>
                                    <CButton class="custom-select-btn">
                                        <span class="text-dark">{{ selectedCategoryName }}</span>
                                        <CIcon name="cil-chevron-bottom" class="dropdown-icon" />
                                    </CButton>
                                </template>
                                <div class="w-100 border-0 shadow-lg mt-2">
                                    <CDropdownItem
                                        v-for="cat in categories"
                                        :key="cat._id"
                                        @click="handleCategorySelect(cat._id)"
                                    >
                                        {{ getName('en', cat) }}
                                    </CDropdownItem>
                                </div>
                            </CDropdown>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Technique (EN)' : 'เทคนิคที่ใช้ (ภาษาอังกฤษ)' }}</label>
                            <CInput
                                v-model="form.technique.en"
                                :aria-label="isEn ? 'Technique (EN)' : 'เทคนิคที่ใช้ (ภาษาอังกฤษ)'"
                                placeholder="e.g. Oil on Canvas"
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">Dimensions ({{ is3D ? 'Width × Length × Height' : 'Width × Length' }}) *</label>
                            <div class="d-flex align-items-center flex-wrap dimensions-inputs-row">
                                <div class="dimension-field flex-grow-1">
                                    <div class="input-group-custom">
                                        <span class="dimension-prefix">W</span>
                                        <CInput type="number" v-model="form.width" placeholder="Width" class="custom-input-with-prefix mb-0" />
                                    </div>
                                </div>
                                <div class="mx-2 text-muted font-weight-bold">×</div>
                                <div class="dimension-field flex-grow-1">
                                    <div class="input-group-custom">
                                        <span class="dimension-prefix">L</span>
                                        <CInput type="number" v-model="form.height" placeholder="Length" class="custom-input-with-prefix mb-0" />
                                    </div>
                                </div>
                                <template v-if="is3D">
                                    <div class="mx-2 text-muted font-weight-bold">×</div>
                                    <div class="dimension-field flex-grow-1">
                                        <div class="input-group-custom">
                                            <span class="dimension-prefix">H</span>
                                            <CInput type="number" v-model="form.depth" placeholder="Height" class="custom-input-with-prefix mb-0" />
                                        </div>
                                    </div>
                                </template>
                                <div class="ml-sm-2 dimension-unit-col">
                                    <CDropdown :key="`en-unit-${form.unit}`" :caret="false">
                                        <template #toggler>
                                            <CButton class="custom-select-btn" style="min-width: 80px; height: 46px;">
                                                <span class="text-dark">{{ form.unit || 'Unit' }}</span>
                                                <CIcon name="cil-chevron-bottom" class="dropdown-icon ml-1" />
                                            </CButton>
                                        </template>
                                        <div class="border-0 shadow-lg mt-2">
                                            <CDropdownItem v-for="u in unitOptions" :key="u.en" @click="form.unit = u.en">
                                                {{ u.en }} ({{ u.th }})
                                            </CDropdownItem>
                                        </div>
                                    </CDropdown>
                                </div>
                            </div>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Remark (EN)' : 'หมายเหตุ (ภาษาอังกฤษ)' }}</label>
                            <CInput
                                v-model="form.remark.en"
                                :aria-label="isEn ? 'Remark (EN)' : 'หมายเหตุ (ภาษาอังกฤษ)'"
                                placeholder="Additional notes in English..."
                                class="custom-input mb-0"
                            />
                        </div>

                        <div class="form-group-custom mb-0">
                            <label class="form-label">{{ isEn ? 'Description (EN)' : 'รายละเอียดผลงาน (ภาษาอังกฤษ)' }}</label>
                            <CTextarea
                                v-model="form.description.en"
                                :aria-label="isEn ? 'Description (EN)' : 'รายละเอียดผลงาน (ภาษาอังกฤษ)'"
                                placeholder="English description..."
                                rows="4"
                                class="custom-textarea"
                            />
                        </div>
                    </div>
                </div>

                <!-- Right Column: Multi-Image Uploader & Sale Settings -->
                <aside class="wizard-image-column">
                    <div class="image-column-heading">
                        <span><CIcon name="cil-image1" size="lg" /></span>
                        <div>
                            <h6>{{ isEn ? 'Artwork Images' : 'รูปภาพผลงาน' }} *</h6>
                            <p>{{ isEn ? 'Upload up to 5 photos (max 10 MB each); top 3 appear on gallery.' : 'อัปโหลดได้สูงสุด 5 รูป (รูปละไม่เกิน 10 MB) 3 รูปแรกแสดงหน้าเว็บ' }}</p>
                        </div>
                    </div>

                    <ArtworkMultiImageUploader
                        ref="multiUploader"
                        v-model="imageItems"
                        :use-submission-directive="true"
                        input-id="submission-edit-multi-upload"
                    />

                    <div class="sale-settings-under-image">
                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Storage Location' : 'สถานที่จัดเก็บ' }}</label>
                            <CDropdown :key="`store-${form.storage}`" :caret="false" class="w-100">
                                <template #toggler>
                                    <CButton class="custom-select-btn">
                                        <span class="text-dark">{{ selectedStorageName }}</span>
                                        <CIcon name="cil-chevron-bottom" class="dropdown-icon" />
                                    </CButton>
                                </template>
                                <div class="w-100 border-0 shadow-lg mt-2">
                                    <CDropdownItem
                                        v-for="store in storages"
                                        :key="store._id"
                                        @click="handleStorageSelect(store._id)"
                                    >
                                        {{ getName(currentLocale, store) }}
                                    </CDropdownItem>
                                </div>
                            </CDropdown>
                        </div>

                        <div class="form-group-custom">
                            <label class="form-label">{{ isEn ? 'Sale Status' : 'สถานะการขาย' }}</label>
                            <CDropdown :key="`sale-${form.status.sale}`" :caret="false" class="w-100">
                                <template #toggler>
                                    <CButton class="custom-select-btn">
                                        <span class="text-dark">{{ selectedSaleStatusName }}</span>
                                        <CIcon name="cil-filter" class="dropdown-icon" />
                                    </CButton>
                                </template>
                                <div class="w-100 border-0 shadow-lg mt-2">
                                    <CDropdownItem
                                        v-for="status in saleStatuses"
                                        :key="status._id"
                                        @click="handleSaleStatusSelect(status._id)"
                                    >
                                        {{ getName('en', status) }}
                                    </CDropdownItem>
                                </div>
                            </CDropdown>
                        </div>

                        <div v-if="isPriceVisible" class="form-group-custom mb-0">
                            <label class="form-label">{{ isEn ? 'Price' : 'ราคา' }}</label>
                            <div class="input-group-custom">
                                <span class="currency-prefix">฿</span>
                                <CInput
                                    type="number"
                                    v-model="form.price"
                                    :aria-label="isEn ? 'Price' : 'ราคา'"
                                    placeholder="0.00"
                                    class="custom-input-with-prefix text-right mb-0"
                                />
                            </div>
                        </div>
                    </div>

                    <div class="image-tip">
                        <CIcon name="cil-lightbulb" />
                        <span>{{ isEn ? 'Use clear, well-lit photos showing every angle.' : 'ควรใช้ภาพคมชัด แสงเพียงพอ และเห็นผลงานครบทุกมุม' }}</span>
                    </div>
                </aside>
            </div>
        </div>

        <template #footer>
            <MissingFieldsHint class="w-100 mb-2" :labels="missingFields" />
            <div class="wizard-footer w-100 d-flex justify-content-between align-items-center py-2">
                <CButton
                    variant="ghost"
                    :class="currentStep === 1 ? 'btn-cancel' : 'btn-back'"
                    @click="currentStep === 1 ? $emit('update:show', false) : currentStep = 1"
                >
                    <CIcon v-if="currentStep === 2" name="cil-arrow-left" class="mr-1" />
                    {{ currentStep === 1 ? (isEn ? 'Cancel' : 'ยกเลิก') : (isEn ? 'Back' : 'ย้อนกลับ') }}
                </CButton>
                <div class="wizard-actions d-flex align-items-center" style="gap: 10px;">
                    <CButton
                        v-if="currentStep === 1"
                        variant="outline"
                        color="secondary"
                        class="btn-step-next rounded-pill px-4 font-weight-bold"
                        @click="currentStep = 2"
                    >
                        {{ isEn ? 'English Info (Step 2)' : 'ข้อมูลภาษาอังกฤษ (ขั้นที่ 2)' }}
                        <CIcon name="cil-arrow-right" class="ml-1" />
                    </CButton>
                    <CButton
                        color="primary"
                        @click="handleSave"
                        class="btn-save-artwork"
                        :disabled="!isFormValid || loading"
                    >
                        <CSpinner v-if="loading" size="sm" class="mr-2" />
                        {{ loading ? (isEn ? 'Saving...' : 'กำลังบันทึก...') : (isEn ? 'Save Changes' : 'บันทึกการแก้ไข') }}
                    </CButton>
                </div>
            </div>
        </template>
    </CModal>
</template>

<script>
import { mapGetters } from 'vuex';
import ArtworkMultiImageUploader from '@/components/ArtworkMultiImageUploader.vue';
import MissingFieldsHint from '@/components/MissingFieldsHint.vue';
import { toArtworkImageItems, hasSelectedImages } from '@/utils/artworkImage';
import { submissionImageUrl } from '@/utils/submissionArtworkImport';
import { missingLabels, dimensionsOk, priceOk } from '@/utils/missingFields';

export default {
    name: 'ArtworkEditModal',
    components: {
        ArtworkMultiImageUploader,
        MissingFieldsHint
    },
    props: {
        show: {
            type: Boolean,
            default: false
        },
        artwork: {
            type: Object,
            default: () => null
        },
        loading: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            currentStep: 1,
            categories: [],
            statuses: [],
            storages: [],
            imageItems: [],
            form: {
                id: null,
                title: { en: '', th: '' },
                artist: '',
                category: '',
                storage: '',
                technique: { en: '', th: '' },
                size: { en: '', th: '' },
                width: '',
                height: '',
                depth: '',
                unit: 'cm',
                price: '',
                description: { en: '', th: '' },
                status: {
                    approval: '',
                    sale: ''
                },
                remark: { en: '', th: '' },
                image: null
            },
            unitOptions: [
                { en: 'cm', th: 'ซม.' },
                { en: 'm', th: 'ม.' },
                { en: 'inch', th: 'นิ้ว' },
                { en: 'mm', th: 'มม.' }
            ]
        }
    },
    async created() {
        await this.fetchInitialData();
    },
    watch: {
        artwork: {
            immediate: true,
            handler(newVal) {
                if (newVal) {
                    this.populateForm(newVal);
                }
            }
        },
        show(newVal) {
            if (newVal) {
                this.currentStep = 1;
                if (this.artwork) {
                    this.populateForm(this.artwork);
                }
            }
        }
    },
    computed: {
        ...mapGetters({
            userId: 'auth/userId',
            allUsers: 'user/user'
        }),
        currentLocale() {
            return (this.$i18n && this.$i18n.locale) ? this.$i18n.locale : 'th';
        },
        isEn() {
            return this.currentLocale === 'en';
        },
        isProcessingImage() {
            return Boolean(this.$refs && this.$refs.multiUploader && this.$refs.multiUploader.processing);
        },
        missingFields() {
            return missingLabels([
                ['imageBusy', !this.isProcessingImage],
                ['titleTh', !!(this.form.title.th && this.form.title.th.trim())],
                ['titleEn', !!(this.form.title.en && this.form.title.en.trim())],
                ['category', !!this.form.category],
                ['image', hasSelectedImages(this)],
                ['size', dimensionsOk(this.form, this.is3D)],
                ['price', !this.isPriceVisible || priceOk(this.form.price)]
            ], this.currentLocale);
        },
        isFormValid() {
            const dimensions = [this.form.width, this.form.height, ...(this.is3D ? [this.form.depth] : [])];
            const basicValid = !this.isProcessingImage && this.form.title.en.trim() !== '' &&
                               this.form.title.th.trim() !== '' && 
                               this.form.artist !== '' && 
                               dimensions.every(value => Number.isFinite(Number(value)) && Number(value) > 0) &&
                               this.form.category !== '' && 
                               hasSelectedImages(this);
            
            if (this.isPriceVisible) {
                return basicValid && this.form.price !== '' && Number.isFinite(Number(this.form.price)) && Number(this.form.price) >= 0;
            }
            return basicValid;
        },
        saleStatuses() {
            if (!this.statuses) return [];
            return this.statuses.filter(s => {
                const groupName = s.group ? this.getName('en', s.group).trim() : '';
                const statusName = this.getName('en', s).trim();
                return groupName === 'Sale Status' && statusName === 'Available';
            });
        },
        approvalStatuses() {
            if (!this.statuses) return [];
            return this.statuses.filter(s => {
                const groupName = s.group ? this.getName('en', s.group).trim() : '';
                return groupName === 'Show Status';
            });
        },
        selectedCategoryName() {
            const cat = this.categories.find(c => String(c._id) === String(this.form.category));
            return cat ? this.getName('en', cat) : 'Select Category';
        },
        selectedStorageName() {
            const store = this.storages.find(s => String(s._id) === String(this.form.storage));
            return store ? this.getName(this.$i18n.locale, store) : (this.$i18n.locale === 'en' ? 'Select Storage Location' : 'เลือกสถานที่จัดเก็บ');
        },
        selectedSaleStatusName() {
            const status = this.saleStatuses.find(s => String(s._id) === String(this.form.status.sale));
            return status ? this.getName('en', status) : 'Select Status';
        },
        selectedApprovalStatusName() {
            const status = this.statuses.find(s => s._id === this.form.status.approval);
            return status ? this.getName('en', status) : 'Select Approval Status';
        },
        is3D() {
            const cat = this.categories.find(c => String(c._id) === String(this.form.category));
            if (!cat) return false;
            const enName = this.getName('en', cat).toLowerCase();
            const thName = this.getName('th', cat).toLowerCase();
            return enName.includes('sculpture') || 
                   enName.includes('installation') || 
                   thName.includes('ประติมากรรม') || 
                   thName.includes('จัดวาง');
        },
        isPriceVisible() {
            if (!this.form.status.sale) return false;
            return this.selectedSaleStatusName === 'Available';
        }
    },
    methods: {
        handleCategorySelect(id) {
            console.log('Category selected:', id);
            this.$set(this.form, 'category', id);
        },
        handleStorageSelect(id) {
            console.log('Storage selected:', id);
            this.$set(this.form, 'storage', id);
        },
        handleSaleStatusSelect(id) {
            console.log('Sale Status selected:', id);
            this.$set(this.form.status, 'sale', id);
        },
        async fetchInitialData() {
            try {
                this.$store.dispatch('user/get', {});

                const categories = await this.$store.dispatch('artwork/category', { method: 'get' });
                console.log('--- Edit Artwork Categories ---', categories);
                this.categories = categories || [];

                await this.$store.dispatch('setting/status/get');
                this.statuses = this.$store.getters['setting/status/item'] || [];
                console.log('--- Edit Artwork Statuses ---', this.statuses);

                // Fetch storage options
                await this.$store.dispatch('setting/storage/get');
                this.storages = this.$store.getters['setting/storage/item'] || [];
                console.log('--- Edit Artwork Storages ---', this.storages);
                
                if (this.artwork) {
                    console.log('--- Populating Form with Artwork ---', this.artwork);
                    this.populateForm(this.artwork);
                } else {
                    this.form.artist = this.userId;
                }
            } catch (error) {
                console.error('Error fetching initial data:', error);
            }
        },
        populateForm(artwork) {
            const getVal = (field, lang) => {
                if (!field) return '';
                if (typeof field === 'string') return field;
                if (Array.isArray(field)) {
                    const obj = field.find(n => n.key === lang);
                    return obj ? obj.value : '';
                }
                return '';
            };

            this.form = {
                id: artwork._id,
                title: {
                    en: getVal(artwork.title, 'en'),
                    th: getVal(artwork.title, 'th')
                },
                artist: artwork.artist ? (artwork.artist._id || artwork.artist) : (artwork.owner ? (artwork.owner._id || artwork.owner) : ''),
                category: artwork.category ? artwork.category._id : '',
                storage: artwork.storage ? (artwork.storage._id || artwork.storage) : '',
                technique: {
                    en: getVal(artwork.technique, 'en'),
                    th: getVal(artwork.technique, 'th')
                },
                size: {
                    en: getVal(artwork.size, 'en'),
                    th: getVal(artwork.size, 'th')
                },
                width: '',
                height: '',
                depth: '',
                unit: 'cm',
                price: this.cleanPrice(artwork.price),
                description: {
                    en: getVal(artwork.description, 'en'),
                    th: getVal(artwork.description, 'th')
                },
                status: {
                    approval: artwork.status?.approval?._id || artwork.status?._id || artwork.status || '',
                    sale: artwork.status?.sale?._id || this.statuses.find(status => status.code === 'AVAILABLE' || this.getName('en', status) === 'Available')?._id || ''
                },
                remark: {
                    en: getVal(artwork.remark, 'en'),
                    th: getVal(artwork.remark, 'th')
                },
                image: null
            };
            this.imageItems = toArtworkImageItems(artwork, (url, idx) => submissionImageUrl(artwork._id, url, idx));

            // Parse size string
            const sizeEn = getVal(artwork.size, 'en') || '';
            const sizeParts = sizeEn.split('x').map(p => p.trim());
            
            if (sizeParts.length >= 3) {
                // Handle 3D: W x L x H Unit
                this.form.width = sizeParts[0].replace(/[^0-9.]/g, '');
                this.form.height = sizeParts[1].replace(/[^0-9.]/g, '');
                
                const heightWithUnit = sizeParts[2].split(' ');
                this.form.depth = heightWithUnit[0].replace(/[^0-9.]/g, '');
                this.form.unit = heightWithUnit[1] || 'cm';
            } else if (sizeParts.length >= 2) {
                // Handle 2D: W x H Unit
                this.form.width = sizeParts[0].replace(/[^0-9.]/g, '');
                const heightWithUnit = sizeParts[1].split(' ');
                this.form.height = heightWithUnit[0].replace(/[^0-9.]/g, '');
                this.form.depth = '';
                this.form.unit = heightWithUnit[1] || 'cm';
            } else {
                this.form.width = '';
                this.form.height = '';
                this.form.depth = '';
                this.form.unit = 'cm';
            }
        },
        cleanPrice(price) {
            if (price === null || price === undefined || price === '') return '';
            return String(price).replace(/[^0-9.]/g, '');
        },
        getUnitTH(unitEN) {
            const unit = this.unitOptions.find(u => u.en === unitEN);
            return unit ? unit.th : unitEN;
        },
        handleSave() {
            if (!this.isFormValid) return;
            
            // Find the "Pending" status to reset approval upon edit
            const pendingStatus = this.approvalStatuses.find(s => this.getName('en', s) === 'Pending');
            if (pendingStatus) {
                this.form.status.approval = pendingStatus._id;
            }

            const payload = {
                _id: this.form.id,
                title: [{ key: 'en', value: this.form.title.en }, { key: 'th', value: this.form.title.th }],
                description: [{ key: 'en', value: this.form.description.en }, { key: 'th', value: this.form.description.th }],
                artist: this.form.artist,
                category: this.form.category,
                storage: this.form.storage || null,
                technique: [{ key: 'en', value: this.form.technique.en }, { key: 'th', value: this.form.technique.th }],
                size: [
                    { 
                        key: 'en', 
                        value: this.is3D 
                            ? `${this.form.width} x ${this.form.height} x ${this.form.depth} ${this.form.unit}` 
                            : `${this.form.width} x ${this.form.height} ${this.form.unit}` 
                    },
                    { 
                        key: 'th', 
                        value: this.is3D 
                            ? `${this.form.width} x ${this.form.height} x ${this.form.depth} ${this.getUnitTH(this.form.unit)}` 
                            : `${this.form.width} x ${this.form.height} ${this.getUnitTH(this.form.unit)}` 
                    }
                ],
                price: this.isPriceVisible ? parseFloat(this.form.price) : 0,
                status: this.form.status,
                remark: [{ key: 'en', value: this.form.remark.en }, { key: 'th', value: this.form.remark.th }],
                _imageItems: this.imageItems,
                _image: (this.imageItems.find(item => item && item.file instanceof File) || {}).file || null
            };

            this.$emit('save', payload);
        }
    }
}
</script>

<style scoped>
/* Reusing styles from ArtworkCreateModal.vue for consistency */
.form-group-custom {
    margin-bottom: 1.25rem;
}

.form-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 800;
    text-transform: uppercase;
    color: #64748b;
    margin-bottom: 0.75rem;
    letter-spacing: 0.05em;
}

.custom-input ::v-deep .form-control,
.custom-textarea ::v-deep .form-control {
    border-radius: 12px;
    border: 1px solid #f1f5f9;
    padding: 0.85rem 1.25rem;
    height: auto;
    font-size: 1rem;
    transition: all 0.2s ease;
    background-color: #f8fafc;
    color: #1e293b;
}

.custom-input ::v-deep .form-control:focus,
.custom-textarea ::v-deep .form-control:focus {
    border-color: #8c151533;
    background-color: #ffffff;
    box-shadow: 0 0 0 4px rgba(140, 21, 21, 0.05);
}

.input-group-custom {
    position: relative;
}

.currency-prefix {
    position: absolute;
    left: 18px;
    top: 50%;
    transform: translateY(-50%);
    font-weight: 600;
    color: #1e293b;
    z-index: 10;
    font-size: 1.1rem;
    pointer-events: none;
}

.custom-input-with-prefix ::v-deep .form-control {
    padding-left: 2.85rem !important;
    height: 52px !important;
    border-radius: 12px !important;
    border: 1px solid #f1f5f9 !important;
    background-color: #f8fafc !important;
    font-size: 1rem !important;
}

.custom-input-with-prefix ::v-deep .form-control:focus {
    background-color: #ffffff !important;
    border-color: #8c151533 !important;
    box-shadow: 0 0 0 4px rgba(140, 21, 21, 0.05) !important;
}

.dimension-prefix {
    position: absolute;
    left: 14px;
    top: 50%;
    transform: translateY(-50%);
    font-weight: 700;
    color: #94a3b8;
    font-size: 0.7rem;
    z-index: 10;
}

.custom-input-with-prefix ::v-deep .form-control {
    padding-left: 2.2rem !important;
}

.custom-select-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 12px;
    padding: 0.85rem 1.25rem;
    height: auto;
    font-size: 1rem;
    transition: all 0.2s ease;
    outline: none;
    cursor: pointer;
}

.custom-select-btn:hover {
    background: #ffffff;
    border-color: #e2e8f0;
}

.dropdown-icon {
    color: #94a3b8;
    width: 14px;
}

/* File Upload Stying */
.file-upload-container {
    border: 2px dashed #e2e8f0;
    border-radius: 16px;
    background-color: #f8fafc;
    transition: all 0.2s ease;
    overflow: hidden;
}

.file-upload-container:hover {
    border-color: #8c1515;
    background-color: #f1f5f9;
}

.file-input-hidden {
    display: none;
}

.file-upload-label {
    cursor: pointer;
    display: block;
    margin-bottom: 0;
}

.preview-container {
    width: 100%;
    height: 180px;
}

.upload-preview {
    width: 100%;
    height: 100%;
    object-fit: contain;
    background-color: #ffffff;
}

.preview-overlay {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(30, 41, 59, 0.6);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.2s;
}

.preview-container:hover .preview-overlay {
    opacity: 1;
}

.overlay-content {
    color: white;
    font-weight: 600;
    display: flex;
    align-items: center;
}

/* Header & Modal Stying */
.icon-square {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.bg-red-light {
    background-color: #8c151511;
}

.text-red {
    color: #8c1515;
}

.close-btn {
    background: transparent;
    border: none;
    padding: 8px;
    color: #94a3b8;
    transition: color 0.2s;
}

.close-btn:hover {
    color: #64748b;
}

::v-deep .modal-content {
    display: flex;
    max-height: calc(100vh - 2rem);
    overflow: hidden;
    border-radius: 20px;
    border: none;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15);
}

::v-deep .modal-header {
    flex: 0 0 auto;
    border-bottom: 1px solid #f1f5f9;
    padding: 1.15rem 2rem;
}

::v-deep .modal-footer {
    flex: 0 0 auto;
    border-top: 1px solid #f1f5f9;
    padding: 0.85rem 2.5rem;
    background: rgba(255, 255, 255, 0.96);
    backdrop-filter: blur(10px);
}

::v-deep .modal-body {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding: 1rem 2rem;
}

::v-deep .modal-dialog {
    width: calc(100% - 2rem);
    max-width: 1100px;
    min-height: calc(100% - 2rem);
    margin: 1rem auto;
}

.wizard-body {
    min-height: 0;
}

.wizard-content-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.75fr) minmax(265px, 0.85fr);
    gap: 2rem;
    align-items: start;
}

.wizard-form-column {
    min-width: 0;
}

.wizard-image-column {
    position: sticky;
    top: 0;
    min-width: 0;
    padding: 0.75rem 0 0 2rem;
    border-left: 1px solid #eee7e4;
}

.wizard-panel {
    padding: 0.25rem 0 0;
}

.step-heading {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    margin-bottom: 1.25rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid #f2e8e5;
}

.step-heading > span {
    color: #b7791f;
    font-family: var(--app-font-family);
    font-size: 1.35rem;
    font-weight: 700;
}

.step-heading h6 {
    margin: 0;
    color: #27364a;
    font-size: 1rem;
    font-weight: 800;
}

.step-heading p {
    margin: 0.2rem 0 0;
    color: #94a3b8;
    font-size: 0.75rem;
}

.image-column-heading {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    margin-bottom: 1rem;
}

.image-column-heading > span {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 2.25rem;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 10px;
    background: rgba(140, 21, 21, 0.07);
    color: #8c1515;
}

.image-column-heading h6 {
    margin: 0;
    color: #27364a;
    font-size: 0.95rem;
    font-weight: 800;
}

.image-column-heading p {
    margin: 0.2rem 0 0;
    color: #94a3b8;
    font-size: 0.72rem;
    line-height: 1.45;
}

.sale-settings-under-image {
    margin-top: 1.1rem;
    padding-top: 1.1rem;
    border-top: 1px solid #eee7e4;
}

.sale-settings-under-image .form-group-custom {
    margin-bottom: 1rem;
}

.sale-settings-under-image .custom-select-btn,
.sale-settings-under-image .custom-input-with-prefix ::v-deep .form-control {
    background-color: #ffffff !important;
    border-color: #e9e1de !important;
}

.image-tip {
    display: flex;
    align-items: flex-start;
    gap: 0.55rem;
    margin-top: 0.85rem;
    color: #7c6f69;
    font-size: 0.7rem;
    line-height: 1.45;
}

.image-tip svg {
    flex: 0 0 auto;
    margin-top: 0.1rem;
    color: #b7791f;
}

.btn-cancel,
.btn-back {
    color: #64748b !important;
    font-weight: 700;
    font-size: 0.95rem;
}

.btn-step-next {
    min-height: 44px;
    font-size: 0.9rem;
}

.btn-save-artwork {
    background-color: #8c1515 !important;
    border-color: #8c1515 !important;
    color: white !important;
    border-radius: 30px !important;
    padding: 0.75rem 2.2rem !important;
    font-weight: 600 !important;
    font-size: 1rem;
    min-height: 44px;
    box-shadow: 0 10px 15px -3px rgba(140, 21, 21, 0.2);
}

@media (max-width: 991.98px) {
    .wizard-content-grid {
        grid-template-columns: 1fr;
        gap: 1.25rem;
    }
    .wizard-image-column {
        position: static;
        padding: 1.25rem 0 0;
        border-top: 1px solid #eee7e4;
        border-left: 0;
    }
}

@media (max-width: 767.98px) {
    ::v-deep .modal-dialog {
        width: calc(100% - 1rem);
        margin: 0.5rem auto;
    }
    ::v-deep .modal-header,
    ::v-deep .modal-footer,
    ::v-deep .modal-body {
        padding-left: 1rem;
        padding-right: 1rem;
    }
    ::v-deep .modal-body {
        max-height: calc(100dvh - 160px);
        overflow-y: auto;
    }
    .btn-save-artwork {
        padding: 0.7rem 1.4rem !important;
    }
}

@media (max-width: 480px) {
    .wizard-footer {
        flex-direction: column-reverse;
        align-items: stretch !important;
        gap: 0.5rem;
    }
    .wizard-actions {
        flex-direction: column-reverse;
        width: 100%;
    }
    .btn-save-artwork,
    .btn-step-next,
    .btn-cancel,
    .btn-back {
        width: 100% !important;
        text-align: center;
        justify-content: center;
        min-height: 44px;
    }
}

.dimensions-inputs-row {
    gap: 0.5rem 0.25rem;
}

.dimension-field {
    min-width: 78px;
}

@media (max-width: 575.98px) {
    .dimension-field {
        flex: 1 1 38%;
    }
    .dimension-unit-col {
        flex: 1 1 100%;
        margin-top: 0.25rem;
    }
    .dimension-unit-col .custom-select-btn {
        width: 100%;
    }
}
</style>
