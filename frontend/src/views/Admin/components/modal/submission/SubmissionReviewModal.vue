<template>
    <CModal 
        :show="show" 
        @update:show="$emit('update:show', $event)"
        size="lg"
        centered
        class="review-artwork-modal admin-modal"
    >
        <template #header>
            <div class="modal-header-custom w-100 d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <div class="icon-square bg-blue-light text-blue mr-3">
                        <CIcon name="cil-magnifying-glass" size="lg" />
                    </div>
                    <div>
                        <h5 class="modal-title font-weight-bold">{{ $i18n.locale === 'en' ? 'Submission Review' : 'ตรวจสอบผลงานที่ส่ง' }}</h5>
                        <p class="text-muted small mb-0">{{ $i18n.locale === 'en' ? 'Review, edit details, and curate up to 3 public images.' : 'ตรวจสอบ แก้ไขข้อมูล และคัดเลือก 3 ภาพแสดงบนเว็บไซต์' }}</p>
                    </div>
                </div>
                <div class="d-flex align-items-center" style="gap: 8px;">
                    <button
                        v-if="!readOnly"
                        type="button"
                        class="btn btn-sm rounded-pill px-3 font-weight-bold"
                        :class="isEditing ? 'btn-primary' : 'btn-outline-primary'"
                        @click="isEditing = !isEditing"
                    >
                        <CIcon name="cil-pencil" size="sm" class="mr-1" />
                        {{ isEditing
                            ? ($i18n.locale === 'en' ? 'Editing Enabled' : 'กำลังแก้ไขข้อมูล')
                            : ($i18n.locale === 'en' ? 'Edit / Curate Images' : 'แก้ไขข้อมูล / จัดเรียงรูป') }}
                    </button>
                    <button class="close-btn" @click="$emit('update:show', false)">
                        <CIcon name="cil-x" size="sm" />
                    </button>
                </div>
            </div>
        </template>

        <div class="wizard-body px-3 py-2" v-if="artwork">
            <div class="wizard-content-grid">
                <!-- Left Column: Artwork Information -->
                <div class="wizard-form-column">
                    <div class="wizard-panel">
                        <div class="step-heading">
                            <span>{{ activeLanguage === 'th' ? '01' : '02' }}</span>
                            <div>
                                <h6>{{ activeLanguage === 'th'
                                    ? ($i18n.locale === 'en' ? 'Artwork details in Thai' : 'ข้อมูลเบื้องต้นของผลงาน')
                                    : ($i18n.locale === 'en' ? 'Artwork details in English' : 'ข้อมูลผลงานภาษาอังกฤษ') }}</h6>
                                <p>{{ activeLanguage === 'th'
                                    ? ($i18n.locale === 'en' ? 'Thai reference information.' : 'ข้อมูลอ้างอิงภาษาไทย')
                                    : ($i18n.locale === 'en' ? 'English artwork information.' : 'ข้อมูลผลงานภาษาอังกฤษ') }}</p>
                            </div>
                        </div>

                        <!-- Row 1: Title -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">
                                        {{ activeLanguage === 'th'
                                            ? ($i18n.locale === 'en' ? 'Title (TH)' : 'ชื่อภาษาไทย (TH)')
                                            : ($i18n.locale === 'en' ? 'Title (EN)' : 'ชื่อภาษาอังกฤษ (EN)') }}
                                    </label>
                                    <input
                                        v-if="isEditing"
                                        v-model="editForm[activeLanguage === 'th' ? 'title_th' : 'title_en']"
                                        type="text"
                                        class="form-control custom-edit-input"
                                    />
                                    <div v-else class="custom-display-box font-weight-500">
                                        {{ (activeLanguage === 'th' ? (artwork.title_th || artwork.title_en) : (artwork.title_en || artwork.title_th)) || '-' }}
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 2: Artist / Submitter -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">{{ $i18n.locale === 'en' ? 'Artist / Submitter' : 'ชื่อศิลปิน / ผู้ส่งผลงาน' }}</label>
                                    <div class="custom-display-box with-icon-left">
                                        <CIcon name="cil-user" class="input-icon-left" />
                                        <div class="d-flex align-items-center justify-content-between w-100 pr-2">
                                            <span class="font-weight-500 text-dark">{{ artwork.artist_name || artwork.student_name || 'N/A' }}</span>
                                            <span v-if="artwork.student_id" class="text-muted small">
                                                ({{ artwork.student_id }})
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 3: Category -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">{{ $i18n.locale === 'en' ? 'Category' : 'หมวดหมู่' }}</label>
                                    <div class="custom-display-box">
                                        <span class="font-weight-500 text-dark">{{ getCategoryDisplayName(artwork.category) }}</span>
                                        <CIcon name="cil-chevron-bottom" class="dropdown-icon" />
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 4: Technique -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">
                                        {{ activeLanguage === 'th'
                                            ? ($i18n.locale === 'en' ? 'Technique (TH)' : 'เทคนิคภาษาไทย (TH)')
                                            : ($i18n.locale === 'en' ? 'Technique (EN)' : 'เทคนิคภาษาอังกฤษ (EN)') }}
                                    </label>
                                    <input
                                        v-if="isEditing"
                                        v-model="editForm[activeLanguage === 'th' ? 'technique_th' : 'technique_en']"
                                        type="text"
                                        class="form-control custom-edit-input"
                                    />
                                    <div v-else class="custom-display-box">
                                        <span class="font-weight-500 text-dark">
                                            {{ (activeLanguage === 'th' ? (artwork.technique_th || artwork.technique_en) : (artwork.technique_en || artwork.technique_th)) || '-' }}
                                        </span>
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 5: Dimensions -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">
                                        {{ $i18n.locale === 'en'
                                            ? 'Dimensions (' + (dimensions.is3D ? 'Width x Length x Height' : 'Width x Length') + ')'
                                            : 'ขนาด (' + (dimensions.is3D ? 'กว้าง x ยาว x สูง' : 'กว้าง x ยาว') + ')' }}
                                    </label>
                                    <input
                                        v-if="isEditing"
                                        v-model="editForm[activeLanguage === 'th' ? 'size_th' : 'size_en']"
                                        type="text"
                                        class="form-control custom-edit-input"
                                    />
                                    <div v-else-if="dimensions.width && dimensions.height" class="d-flex align-items-center">
                                        <div class="flex-grow-1">
                                            <div class="custom-display-box px-3 justify-content-start">
                                                <span class="dimension-prefix">W</span>
                                                <span class="font-weight-600 text-dark">{{ dimensions.width }}</span>
                                            </div>
                                        </div>
                                        <div class="mx-2 text-muted font-weight-bold">×</div>
                                        <div class="flex-grow-1">
                                            <div class="custom-display-box px-3 justify-content-start">
                                                <span class="dimension-prefix">L</span>
                                                <span class="font-weight-600 text-dark">{{ dimensions.height }}</span>
                                            </div>
                                        </div>
                                        <template v-if="dimensions.depth">
                                            <div class="mx-2 text-muted font-weight-bold">×</div>
                                            <div class="flex-grow-1">
                                                <div class="custom-display-box px-3 justify-content-start">
                                                    <span class="dimension-prefix">H</span>
                                                    <span class="font-weight-600 text-dark">{{ dimensions.depth }}</span>
                                                </div>
                                            </div>
                                        </template>
                                        <div class="ml-2">
                                            <div class="custom-display-box px-3" style="min-width: 80px; height: 50px;">
                                                <span class="text-dark font-weight-500">{{ dimensions.unit }}</span>
                                                <CIcon name="cil-chevron-bottom" class="dropdown-icon ml-1" />
                                            </div>
                                        </div>
                                    </div>
                                    <div v-else class="custom-display-box">
                                        <span class="font-weight-500 text-dark">{{ dimensions.raw || '-' }}</span>
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 6: Remark (if available or editing) -->
                        <CRow v-if="hasRemark || isEditing">
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label class="form-label">
                                        {{ activeLanguage === 'th'
                                            ? ($i18n.locale === 'en' ? 'Remark (TH)' : 'หมายเหตุภาษาไทย (TH)')
                                            : ($i18n.locale === 'en' ? 'Remark (EN)' : 'หมายเหตุภาษาอังกฤษ (EN)') }}
                                    </label>
                                    <input
                                        v-if="isEditing"
                                        v-model="editForm[activeLanguage === 'th' ? 'remark_th' : 'remark_en']"
                                        type="text"
                                        class="form-control custom-edit-input"
                                    />
                                    <div v-else class="custom-display-box">
                                        <span class="text-dark">{{ (activeLanguage === 'th' ? (artwork.remark_th || artwork.remark_en) : (artwork.remark_en || artwork.remark_th)) || '-' }}</span>
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 7: Description -->
                        <div class="artwork-description-grid">
                            <CRow>
                                <CCol md="12">
                                    <div class="form-group-custom">
                                        <label class="form-label">
                                            {{ activeLanguage === 'th'
                                                ? ($i18n.locale === 'en' ? 'Description (TH)' : 'คำอธิบายภาษาไทย (TH)')
                                                : ($i18n.locale === 'en' ? 'Description (EN)' : 'คำอธิบายภาษาอังกฤษ (EN)') }}
                                        </label>
                                        <textarea
                                            v-if="isEditing"
                                            v-model="editForm[activeLanguage === 'th' ? 'description_th' : 'description_en']"
                                            rows="4"
                                            class="form-control"
                                        ></textarea>
                                        <div v-else class="custom-display-box custom-textarea-box">
                                            <span :class="hasDescription ? 'text-dark' : 'text-muted font-italic'">
                                                {{ currentDescription || ($i18n.locale === 'en' ? 'No description provided.' : 'ไม่มีคำอธิบาย') }}
                                            </span>
                                        </div>
                                    </div>
                                </CCol>
                            </CRow>
                        </div>
                    </div>
                </div>

                <!-- Right Column: Artwork Image & Submission Settings -->
                <aside class="wizard-image-column">
                    <div class="image-column-heading">
                        <span><CIcon name="cil-image1" size="lg" /></span>
                        <div>
                            <h6>{{ $i18n.locale === 'en' ? 'Artwork Image *' : 'รูปภาพผลงาน *' }}</h6>
                            <p>{{ $i18n.locale === 'en' ? 'Main image submitted by the student.' : 'รูปหลักที่ส่งโดยนักศึกษา' }}</p>
                        </div>
                    </div>

                    <!-- Artwork Image Box + Multi-Image Curated Grid (1–5 uploaded, top 3 published) -->
                    <div class="image-upload-block">
                        <div class="file-upload-container">
                            <div class="preview-container">
                                <img v-if="activePreviewSrc"
                                    v-submission-image="activePreviewSrc"
                                    class="upload-preview" 
                                    :alt="artwork.title_en || artwork.title_th || 'Artwork'"
                                />
                                <p v-else class="text-muted p-3">{{ $i18n.locale === 'en' ? 'No image uploaded' : 'ยังไม่มีรูปภาพผลงาน' }}</p>
                            </div>
                        </div>

                        <p v-if="!readOnly && curatedImages.length > 1" class="curation-inline-hint small text-muted mt-2 mb-1">
                            {{ $i18n.locale === 'en'
                                ? 'First 3 photos (#1–#3) appear on the website. Click × to remove or pick which photos to display.'
                                : 'เว็บไซต์แสดง 3 ภาพแรก (#1–#3) • กดสลับลำดับ หรือกด × เพื่อลบภาพที่ไม่ต้องการ' }}
                        </p>

                        <div v-if="curatedImages.length > 0" class="curated-thumbs-grid mt-2">
                            <div
                                v-for="(img, idx) in curatedImages"
                                :key="`cur-${img.raw || idx}-${idx}`"
                                class="curated-thumb-card"
                                :class="{ active: idx === previewIndex, 'is-public-slot': idx < 3 }"
                                @click="previewIndex = idx"
                            >
                                <button
                                    v-if="!readOnly && curatedImages.length > 1"
                                    type="button"
                                    class="curated-remove-x"
                                    :title="$i18n.locale === 'en' ? 'Remove image' : 'ลบรูปนี้'"
                                    :aria-label="($i18n.locale === 'en' ? 'Remove image ' : 'ลบรูปที่ ') + (idx + 1)"
                                    @click.stop="removeCuratedImage(idx)"
                                >&times;</button>
                                <img v-submission-image="img.preview" class="curated-thumb-img" :alt="`#${idx + 1}`" />
                                <span class="curated-slot-badge">
                                    {{ idx === 0
                                        ? ($i18n.locale === 'en' ? '#1 Cover' : '#1 หน้าปก')
                                        : (idx < 3 ? `#${idx + 1}` : `#${idx + 1} (${$i18n.locale === 'en' ? 'Backup' : 'สำรอง'})`) }}
                                </span>
                                <div v-if="!readOnly && curatedImages.length > 1" class="curated-controls" @click.stop>
                                    <button v-if="idx >= 3" type="button" class="btn-cur-ctrl btn-cur-pick" :title="$i18n.locale === 'en' ? 'Show on website (top 3)' : 'เลือกโชว์ 3 ภาพแรก'" @click="selectForDisplay(idx)">{{ $i18n.locale === 'en' ? 'Show' : 'เลือกโชว์' }}</button>
                                    <button v-else-if="idx > 0" type="button" class="btn-cur-ctrl" :title="$i18n.locale === 'en' ? 'Set Cover' : 'ตั้งเป็นหน้าปก'" @click="promoteImage(idx)">★</button>
                                    <button v-if="idx > 0" type="button" class="btn-cur-ctrl" @click="moveImage(idx, -1)">←</button>
                                    <button v-if="idx < curatedImages.length - 1" type="button" class="btn-cur-ctrl" @click="moveImage(idx, 1)">→</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Status Settings Under Image -->
                    <div class="sale-settings-under-image">
                        <CRow>
                            <!-- Submission Status -->
                            <CCol md="6">
                                <div class="form-group-custom">
                                    <label class="form-label">{{ $i18n.locale === 'en' ? 'Submission Status' : 'สถานะการส่งงาน' }}</label>
                                    <div class="custom-display-box bg-white">
                                        <div class="d-flex align-items-center">
                                            <CIcon :name="getStatusBadge(artwork.status).icon" class="mr-2" :class="getStatusBadge(artwork.status).iconColor" />
                                            <span class="font-weight-500" :class="getStatusBadge(artwork.status).textColor">
                                                {{ getTranslatedStatus(artwork.status) }}
                                            </span>
                                        </div>
                                        <CBadge :class="['px-3 py-1 font-weight-bold', getStatusBadge(artwork.status).class]">
                                            {{ getTranslatedStatus(artwork.status) }}
                                        </CBadge>
                                    </div>
                                </div>
                            </CCol>

                            <!-- Deadline Progress (Punctuality) -->
                            <CCol md="6">
                                <div class="form-group-custom">
                                    <label class="form-label">{{ $i18n.locale === 'en' ? 'Deadline Progress' : 'ความตรงต่อเวลา' }}</label>
                                    <div class="custom-display-box bg-white">
                                        <div class="d-flex align-items-center">
                                            <CIcon :name="artwork.on_time ? 'cil-check-circle' : 'cil-warning'" class="mr-2" :class="artwork.on_time ? 'text-success' : 'text-danger'" />
                                            <span class="font-weight-500" :class="artwork.on_time ? 'text-success' : 'text-danger'">
                                                {{ artwork.on_time ? ($i18n.locale === 'en' ? 'On Time' : 'ตรงเวลา') : ($i18n.locale === 'en' ? 'Late' : 'ส่งช้า') }}
                                            </span>
                                        </div>
                                        <CBadge :class="['px-3 py-1 font-weight-bold', artwork.on_time ? 'status-completed' : 'status-cancelled']">
                                            {{ artwork.on_time ? ($i18n.locale === 'en' ? 'On Time' : 'ตรงเวลา') : ($i18n.locale === 'en' ? 'Late' : 'ส่งช้า') }}
                                        </CBadge>
                                    </div>
                                </div>
                            </CCol>
                        </CRow>
                    </div>

                    <!-- Price, Storage Location & Details -->
                    <div class="storage-location-row">
                        <!-- Price (if available or editing) -->
                        <div v-if="isEditing || (artwork.price && Number(artwork.price) > 0)" class="form-group-custom">
                            <label class="form-label">{{ $i18n.locale === 'en' ? 'Price / Value' : 'ราคา / มูลค่า' }}</label>
                            <input
                                v-if="isEditing"
                                v-model.number="editForm.price"
                                type="number"
                                min="0"
                                class="form-control custom-edit-input bg-white"
                            />
                            <div v-else class="custom-display-box bg-white justify-content-start">
                                <span class="currency-prefix">฿</span>
                                <span class="font-weight-bold text-dark h6 mb-0">{{ formatPrice(artwork.price) }}</span>
                            </div>
                        </div>

                        <!-- Artwork Code (if available) -->
                        <div v-if="artwork.artworkCode" class="form-group-custom">
                            <label class="form-label">{{ $i18n.locale === 'en' ? 'Artwork Code' : 'รหัสผลงาน' }}</label>
                            <div class="custom-display-box bg-white">
                                <span class="text-dark font-weight-bold">{{ artwork.artworkCode }}</span>
                                <CIcon name="cil-qr-code" class="dropdown-icon text-muted" />
                            </div>
                        </div>

                        <!-- Storage Location (underneath Artwork Code) -->
                        <div class="form-group-custom">
                            <label class="form-label">{{ $i18n.locale === 'en' ? 'Storage location' : 'สถานที่จัดเก็บ' }}</label>
                            <div class="custom-display-box bg-white">
                                <span class="text-dark font-weight-500">{{ getStorageDisplayName(artwork.storage) }}</span>
                                <CIcon name="cil-location-pin" class="dropdown-icon text-danger" />
                            </div>
                            <input
                                v-if="isEditing"
                                v-model="editForm.storageDetail"
                                type="text"
                                class="form-control mt-2"
                                :placeholder="$i18n.locale === 'en' ? 'Exact building/room/shelf...' : 'อาคาร ห้อง ชั้นวาง...'"
                            />
                            <p v-else-if="artwork.storageDetail" class="small text-muted mt-1 mb-0 px-1">
                                {{ artwork.storageDetail }}
                            </p>
                        </div>

                        <!-- Submitted Date (if available) -->
                        <div v-if="artwork.submitted_date" class="form-group-custom mb-0">
                            <label class="form-label">{{ $i18n.locale === 'en' ? 'Submitted Date' : 'วันที่ส่งงาน' }}</label>
                            <div class="custom-display-box bg-white">
                                <span class="text-muted small">{{ artwork.submitted_date }}</span>
                                <CIcon name="cil-clock" class="dropdown-icon text-muted" />
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>

        <template #footer>
            <div class="wizard-footer w-100 d-flex justify-content-between align-items-center py-2">
                <div class="language-tabs" role="tablist" aria-label="Artwork language">
                    <button
                        type="button"
                        class="language-tab"
                        :class="{ active: activeLanguage === 'th' }"
                        :aria-selected="activeLanguage === 'th'"
                        role="tab"
                        @click="activeLanguage = 'th'"
                    >
                        ภาษาไทย
                    </button>
                    <button
                        type="button"
                        class="language-tab"
                        :class="{ active: activeLanguage === 'en' }"
                        :aria-selected="activeLanguage === 'en'"
                        role="tab"
                        @click="activeLanguage = 'en'"
                    >
                        ภาษาอังกฤษ
                    </button>
                </div>
                
                <div class="wizard-actions d-flex align-items-center flex-wrap" style="gap: 8px;">
                    <div class="d-flex align-items-center flex-wrap" style="gap: 8px;" v-if="!readOnly && artwork">
                        <CButton
                            v-if="isEditing || hasImageChanges"
                            color="primary"
                            class="btn-action-modal"
                            :disabled="!!isUpdating"
                            @click="handleSaveEdits(null)"
                        >
                            <CSpinner v-if="isUpdating === 'Saving'" size="sm" class="mr-2" />
                            {{ $i18n.locale === 'en' ? 'Save Edits' : 'บันทึกการแก้ไข' }}
                        </CButton>
                        <CButton
                            v-if="(isEditing || hasImageChanges) && artwork.status !== 'Approved' && artwork.status !== 'Passed'"
                            class="btn-action-modal btn-passed-modal"
                            :disabled="!!isUpdating"
                            @click="handleSaveEdits('Approved')"
                        >
                            <CSpinner v-if="isUpdating === 'Approved'" size="sm" class="mr-2" />
                            <CIcon v-else name="cil-check" size="sm" class="mr-1" />
                            {{ $i18n.locale === 'en' ? 'Save & Approve' : 'บันทึกและอนุมัติผ่าน' }}
                        </CButton>
                        <template v-else-if="!isEditing && !hasImageChanges && artwork.status === 'Pending'">
                            <CButton 
                                class="btn-action-modal btn-passed-modal" 
                                :disabled="!!isUpdating"
                                @click="handleAction('Approved')"
                            >
                                <CSpinner v-if="isUpdating === 'Approved'" size="sm" class="mr-2" />
                                <CIcon v-else name="cil-check" size="sm" class="mr-1" />
                                {{ isUpdating === 'Approved' ? ($i18n.locale === 'en' ? 'Sending...' : 'กำลังส่ง...') : ($i18n.locale === 'en' ? 'Approve' : 'อนุมัติผ่าน') }}
                            </CButton>
                            <CButton 
                                class="btn-action-modal btn-failed-modal" 
                                :disabled="!!isUpdating"
                                @click="handleAction('Rejected')"
                            >
                                <CSpinner v-if="isUpdating === 'Rejected'" size="sm" class="mr-2" />
                                <CIcon v-else name="cil-x" size="sm" class="mr-1" />
                                {{ isUpdating === 'Rejected' ? ($i18n.locale === 'en' ? 'Sending...' : 'กำลังส่ง...') : ($i18n.locale === 'en' ? 'Reject' : 'ปฏิเสธไม่ผ่าน') }}
                            </CButton>
                        </template>
                    </div>

                    <CButton 
                        color="secondary" 
                        variant="ghost"
                        @click="$emit('update:show', false)"
                        class="btn-close-modal"
                        :disabled="!!isUpdating"
                    >
                        {{ $i18n.locale === 'en' ? 'Close' : 'ปิด' }}
                    </CButton>
                </div>
            </div>
        </template>
    </CModal>
</template>

<script>
export default {
    name: 'SubmissionReviewModal',
    props: {
        readOnly: {
            type: Boolean,
            default: false
        },
        show: {
            type: Boolean,
            default: false
        },
        artwork: {
            type: Object,
            default: () => null
        },
        isUpdating: {
            type: String,
            default: null
        }
    },
    data() {
        return {
            activeLanguage: 'th',
            isEditing: false,
            hasImageChanges: false,
            previewIndex: 0,
            curatedImages: [],
            editForm: {
                title_th: '',
                title_en: '',
                technique_th: '',
                technique_en: '',
                size_th: '',
                size_en: '',
                description_th: '',
                description_en: '',
                remark_th: '',
                remark_en: '',
                price: 0,
                storageDetail: ''
            }
        };
    },
    created() {
        this.$store.dispatch('setting/storage/get', {});
    },
    watch: {
        artwork: {
            immediate: true,
            handler(val) {
                this.syncEditState(val);
            }
        },
        show(isVisible) {
            if (isVisible) {
                this.activeLanguage = 'th';
                this.isEditing = false;
                this.syncEditState(this.artwork);
            }
        }
    },
    computed: {
        activePreviewSrc() {
            const current = this.curatedImages[this.previewIndex];
            if (current && current.preview) return current.preview;
            return (this.artwork && (this.artwork.preview || this.artwork.image)) || '';
        },
        hasRemark() {
            if (!this.artwork) return false;
            const remarkTh = this.artwork.remark_th || (typeof this.artwork.remark === 'string' ? this.artwork.remark : '');
            const remarkEn = this.artwork.remark_en || '';
            return (remarkTh && remarkTh.trim() !== '') || (remarkEn && remarkEn.trim() !== '');
        },
        currentDescription() {
            if (!this.artwork) return '';
            if (this.activeLanguage === 'th') {
                return this.artwork.description_th || this.artwork.description_en || '';
            }
            return this.artwork.description_en || this.artwork.description_th || '';
        },
        hasDescription() {
            return this.currentDescription && this.currentDescription.trim() !== '';
        },
        dimensions() {
            if (!this.artwork) return { width: '', height: '', depth: '', unit: 'cm', is3D: false, raw: '' };
            const sizeStr = (this.activeLanguage === 'th' ? (this.artwork.size_th || this.artwork.size_en) : (this.artwork.size_en || this.artwork.size_th)) || (typeof this.artwork.size === 'string' ? this.artwork.size : '') || '';
            const normalizedSize = sizeStr.replace(/×/g, 'x').replace(/X/g, 'x');
            const matches = normalizedSize.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)(?:\s*x\s*(\d+(?:\.\d+)?))?/i);

            // Check if 3D
            const cat = this.artwork.category ? String(this.artwork.category).toLowerCase() : '';
            const is3D = cat.includes('sculpture') || cat.includes('installation') || cat.includes('ประติมากรรม') || cat.includes('จัดวาง');

            // Extract unit
            const unitMatch = normalizedSize.match(/(cm|mm|inch|m|ชม\.|ซม\.?|มม\.|ม\.|นิ้ว)/i);
            let unit = this.$i18n.locale === 'en' ? 'cm' : 'ซม.';
            if (unitMatch) {
                const u = unitMatch[0].toLowerCase();
                if (u === 'cm' || u === 'ชม.' || u === 'ซม.' || u === 'ซม') unit = this.$i18n.locale === 'en' ? 'cm' : 'ซม.';
                else if (u === 'm' || u === 'ม.') unit = this.$i18n.locale === 'en' ? 'm' : 'ม.';
                else if (u === 'inch' || u === 'นิ้ว') unit = this.$i18n.locale === 'en' ? 'inch' : 'นิ้ว';
                else if (u === 'mm' || u === 'มม.') unit = this.$i18n.locale === 'en' ? 'mm' : 'มม.';
            }

            if (matches) {
                return {
                    width: matches[1],
                    height: matches[2],
                    depth: matches[3] || '',
                    unit: unit,
                    is3D: is3D || !!matches[3],
                    raw: sizeStr
                };
            }
            return {
                width: '',
                height: '',
                depth: '',
                unit: unit,
                is3D: is3D,
                raw: sizeStr
            };
        }
    },
    methods: {
        syncEditState(val) {
            this.previewIndex = 0;
            this.hasImageChanges = false;
            if (!val) {
                this.curatedImages = [];
                return;
            }
            const rawList = Array.isArray(val.raw_images) && val.raw_images.length
                ? val.raw_images
                : (val.preview || val.image ? [val.preview || val.image] : []);
            const previewList = Array.isArray(val.images_preview) && val.images_preview.length
                ? val.images_preview
                : rawList;
            this.curatedImages = rawList.map((raw, idx) => ({
                raw,
                preview: previewList[idx] || raw
            }));
            this.editForm = {
                title_th: val.title_th || '',
                title_en: val.title_en || '',
                technique_th: val.technique_th || '',
                technique_en: val.technique_en || '',
                size_th: val.size_th || '',
                size_en: val.size_en || '',
                description_th: val.description_th || '',
                description_en: val.description_en || '',
                remark_th: val.remark_th || '',
                remark_en: val.remark_en || '',
                price: val.price || 0,
                storageDetail: val.storageDetail || ''
            };
        },
        promoteImage(idx) {
            if (idx <= 0 || idx >= this.curatedImages.length) return;
            const copy = [...this.curatedImages];
            const [item] = copy.splice(idx, 1);
            copy.unshift(item);
            this.curatedImages = copy;
            this.previewIndex = 0;
            this.hasImageChanges = true;
        },
        selectForDisplay(idx) {
            if (idx < 3 || idx >= this.curatedImages.length) return;
            const copy = [...this.curatedImages];
            const [item] = copy.splice(idx, 1);
            copy.splice(2, 0, item);
            this.curatedImages = copy;
            this.previewIndex = 2;
            this.hasImageChanges = true;
        },
        moveImage(idx, delta) {
            const target = idx + delta;
            if (target < 0 || target >= this.curatedImages.length) return;
            const copy = [...this.curatedImages];
            const [item] = copy.splice(idx, 1);
            copy.splice(target, 0, item);
            this.curatedImages = copy;
            this.previewIndex = target;
            this.hasImageChanges = true;
        },
        removeCuratedImage(idx) {
            if (this.curatedImages.length <= 1) return;
            const copy = [...this.curatedImages];
            copy.splice(idx, 1);
            this.curatedImages = copy;
            this.previewIndex = Math.min(this.previewIndex, Math.max(0, copy.length - 1));
            this.hasImageChanges = true;
        },
        handleSaveEdits(statusName = null) {
            if (!this.artwork) return;
            const hasTitle = String(this.editForm.title_th || '').trim() || String(this.editForm.title_en || '').trim();
            if (!hasTitle) return;
            this.$emit('save-review', {
                artworkId: this.artwork.id,
                form: {
                    ...this.editForm,
                    raw_images: this.curatedImages.map(item => item.raw)
                },
                statusName
            });
            this.isEditing = false;
            this.hasImageChanges = false;
        },
        handleAction(statusName) {
            this.$emit('update-status', statusName);
        },
        getCategoryDisplayName(category) {
            if (!category) return '-';
            if (typeof category === 'string') return category;
            return this.getName(this.activeLanguage, category) || '-';
        },
        getName(lang, item) {
            if (!item) return '';
            if (typeof item === 'string') return item;

            if (Array.isArray(item)) {
                const target = item.find(n => n.key === lang) || item[0];
                return target ? target.value : '';
            }

            const field = item.title || item.name || item.key;
            if (field) {
                if (typeof field === 'string') return field;
                if (Array.isArray(field)) {
                    const target = field.find(n => n.key === lang) || field[0];
                    return target ? target.value : '';
                }
            }

            if (typeof item === 'object') {
                return item.value || '';
            }

            return '';
        },
        getStorageDisplayName(storage) {
            if (!storage) return this.$i18n.locale === 'en' ? 'Not specified' : 'ไม่ได้ระบุ';
            if (typeof storage === 'string') {
                const storages = this.$store.getters['setting/storage/item'] || [];
                const found = storages.find(s => String(s._id || s.id) === String(storage));
                if (found) {
                    return this.getName(this.activeLanguage, found) || this.getName(this.$i18n.locale, found) || this.getName('th', found) || this.getName('en', found);
                }
                if (storage.length === 24 && /^[0-9a-fA-F]+$/.test(storage)) {
                    return this.$i18n.locale === 'en' ? 'University Storage' : 'คลังมหาวิทยาลัย';
                }
                return storage;
            }
            const name = this.getName(this.activeLanguage, storage) || this.getName(this.$i18n.locale, storage) || this.getName('th', storage) || this.getName('en', storage);
            return name || (this.$i18n.locale === 'en' ? 'Not specified' : 'ไม่ได้ระบุ');
        },
        formatPrice(value) {
            if (value === undefined || value === null) return '0.00';
            const num = parseFloat(String(value).replace(/[^0-9.]/g, ''));
            return isNaN(num) ? '0.00' : num.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        },
        getTranslatedStatus(status) {
            if (status === 'Approved' || status === 'Passed') return this.$i18n.locale === 'en' ? 'Approved' : 'ผ่าน/อนุมัติ';
            if (status === 'Rejected' || status === 'Fail') return this.$i18n.locale === 'en' ? 'Rejected' : 'ไม่ผ่าน';
            if (status === 'Pending') return this.$i18n.locale === 'en' ? 'Pending' : 'รอการตรวจสอบ';
            return status || '-';
        },
        getStatusBadge(status) {
            if (status === 'Passed' || status === 'Approved') {
                return { class: 'status-completed', icon: 'cil-check-circle', textColor: 'text-success', iconColor: 'text-success' };
            }
            if (status === 'Fail' || status === 'Rejected') {
                return { class: 'status-cancelled', icon: 'cil-ban', textColor: 'text-danger', iconColor: 'text-danger' };
            }
            if (status === 'Pending') {
                return { class: 'status-pending', icon: 'cil-clock', textColor: 'text-warning', iconColor: 'text-warning' };
            }
            return { class: 'status-update', icon: 'cil-history', textColor: 'text-info', iconColor: 'text-info' };
        }
    }
}
</script>

<style scoped>
/* Modal Structure & Layout */
::v-deep .modal-dialog {
    width: calc(100% - 2rem);
    max-width: 1100px;
    min-height: calc(100% - 2rem);
    margin: 1rem auto;
}

::v-deep .modal-content {
    max-height: calc(100vh - 2rem);
    display: flex;
    border-radius: 20px;
    border: none;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15);
}

::v-deep .modal-header {
    border-bottom: 1px solid #f1f5f9;
    padding: 1.5rem 2rem;
}

::v-deep .modal-body {
    flex: 1;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding: 1rem 2rem;
}

::v-deep .modal-footer {
    border-top: 1px solid #f1f5f9;
    padding: 1.25rem 2rem;
}

/* Header Styling */
.icon-square {
    width: 56px;
    height: 56px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.bg-blue-light {
    background-color: #3b82f611;
}

.text-blue {
    color: #3b82f6;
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

/* Grid Layout matching Edit Modal */
.wizard-content-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.75fr) minmax(280px, 0.85fr);
    gap: 2rem;
    align-items: start;
}

.wizard-form-column {
    min-width: 0;
}

.wizard-panel {
    padding: 0.75rem 0 0;
}

.step-heading {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    margin-bottom: 1.25rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid #e8edf5;
}

.step-heading > span {
    color: #b7791f;
    font-family: var(--app-font-family);
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: 0.08em;
}

.step-heading h6 {
    margin: 0 0 0.2rem;
    color: #27364a;
    font-size: 1.15rem;
    font-weight: 700;
}

.step-heading p {
    margin: 0;
    color: #94a3b8;
    font-size: 0.85rem;
}

/* Form Groups & Custom Readonly Display Boxes */
.form-group-custom {
    margin-bottom: 1.25rem;
}

.form-label {
    font-size: 0.9rem;
    font-weight: 600;
    color: #475569;
    margin-bottom: 0.5rem;
    display: block;
}

.custom-display-box {
    width: 100%;
    min-height: 52px;
    padding: 0.85rem 1.25rem;
    background-color: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 12px;
    font-size: 1rem;
    color: #1e293b;
    display: flex;
    align-items: center;
    justify-content: space-between;
    transition: all 0.2s ease;
}

.custom-display-box.with-icon-left {
    position: relative;
    padding-left: 2.85rem;
    justify-content: flex-start;
}

.custom-display-box .input-icon-left {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    width: 16px;
}

.custom-display-box.custom-textarea-box {
    min-height: 100px;
    align-items: flex-start;
    line-height: 1.6;
    white-space: pre-wrap;
    color: #0f172a;
}

.dropdown-icon {
    color: #94a3b8;
    width: 14px;
}

.dimension-prefix {
    color: #94a3b8;
    font-weight: 600;
    font-size: 0.85rem;
    margin-right: 0.65rem;
}

.artwork-description-grid {
    margin-top: 0;
    padding-top: 0;
}

/* Right Column: Image & Settings */
.wizard-image-column {
    position: sticky;
    top: 0;
    min-width: 0;
    padding: 0.75rem 0 0 2rem;
    border-left: 1px solid #e8edf5;
    display: flex;
    flex-direction: column;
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
    flex: 0 0 auto;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.8rem;
    background: #eef3ff;
    color: #6d8ff0;
}

.image-column-heading h6 {
    margin: 0 0 0.2rem;
    color: #27364a;
    font-size: 1rem;
    font-weight: 700;
}

.image-column-heading p {
    margin: 0;
    color: #94a3b8;
    font-size: 0.78rem;
    line-height: 1.4;
}

/* Image Container */
.image-upload-block {
    margin-bottom: 0;
}

.file-upload-container {
    width: 100%;
    aspect-ratio: 1 / 1;
    border: 2px dashed #d9e0eb;
    border-radius: 1.25rem;
    background: linear-gradient(145deg, #fbfcff, #f6f8fc);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
}

.preview-container {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
}

.upload-preview {
    width: 100%;
    height: 100%;
    padding: 0.5rem;
    object-fit: contain;
    background-color: transparent;
}

.sale-settings-under-image {
    margin-top: 1.5rem;
    padding-top: 1.25rem;
    border-top: 1px solid #e8edf5;
}

.sale-settings-under-image ::v-deep .row {
    display: block;
    margin: 0;
}

.sale-settings-under-image ::v-deep [class*="col-"] {
    width: 100%;
    max-width: 100%;
    flex: 0 0 100%;
    padding: 0;
}

.storage-location-row {
    width: 100%;
    margin: 1.25rem 0 0;
    padding-top: 1.25rem;
    border-top: 1px solid #e8edf5;
}

.storage-location-row ::v-deep .row {
    display: block;
    margin: 0;
}

.storage-location-row ::v-deep [class*="col-"] {
    width: 100%;
    max-width: 100%;
    flex: 0 0 100%;
    padding: 0;
}

.currency-prefix {
    color: #6366f1;
    font-weight: 700;
    font-size: 1.1rem;
    margin-right: 0.5rem;
}

/* Badges */
.status-completed {
    background-color: #ecfdf5 !important;
    color: #059669 !important;
    border: 1px solid #a7f3d0 !important;
}

.status-cancelled {
    background-color: #fef2f2 !important;
    color: #dc2626 !important;
    border: 1px solid #fecaca !important;
}

.status-pending {
    background-color: #fffbeb !important;
    color: #d97706 !important;
    border: 1px solid #fde68a !important;
}

.status-update {
    background-color: #eff6ff !important;
    color: #2563eb !important;
    border: 1px solid #bfdbfe !important;
}

/* Action Buttons */
.btn-action-modal {
    border-radius: 30px !important;
    padding: 0.6rem 1.5rem !important;
    font-weight: 600 !important;
    font-size: 0.9rem !important;
    display: inline-flex;
    align-items: center;
    transition: all 0.2s ease;
}

.btn-passed-modal {
    background-color: #10b981 !important;
    border-color: #10b981 !important;
    color: white !important;
}

.btn-passed-modal:hover:not(:disabled) {
    background-color: #059669 !important;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);
}

.btn-failed-modal {
    background-color: #ef4444 !important;
    border-color: #ef4444 !important;
    color: white !important;
}

.btn-failed-modal:hover:not(:disabled) {
    background-color: #dc2626 !important;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(239, 68, 68, 0.25);
}

/* Footer Styling & Language Tabs */
.wizard-footer {
    gap: 1rem;
}

.language-tabs {
    display: inline-flex;
    background: #f1f5f9;
    padding: 4px;
    border-radius: 30px;
    gap: 4px;
}

.language-tab {
    border: none;
    background: transparent;
    padding: 6px 18px;
    border-radius: 20px;
    font-size: 0.88rem;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    transition: all 0.25s ease;
    outline: none;
}

.language-tab:hover {
    color: #1e293b;
}

.language-tab.active {
    background: #ffffff;
    color: #1e293b;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.btn-close-modal {
    background: #f1f5f9;
    color: #475569;
    border: 1px solid #e2e8f0;
    border-radius: 30px;
    padding: 0.65rem 2.25rem;
    font-weight: 600;
    font-size: 0.95rem;
    transition: all 0.2s ease;
}

.btn-close-modal:hover {
    background: #e2e8f0;
    color: #1e293b;
}

/* Responsive Rules */
@media (max-width: 767px) {
    ::v-deep .modal-dialog {
        width: calc(100% - 1rem);
        min-height: calc(100% - 1rem);
        margin: 0.5rem auto;
    }

    ::v-deep .modal-body {
        padding: 0.75rem 1rem;
    }

    .wizard-content-grid {
        grid-template-columns: 1fr;
        gap: 1rem;
    }

    .wizard-image-column {
        position: static;
        padding: 1.5rem 0 0;
        border-top: 1px solid #e8edf5;
        border-left: 0;
    }

    .wizard-footer {
        flex-direction: column;
        align-items: stretch !important;
        gap: 1rem;
    }

    .language-tabs {
        justify-content: center;
    }

    .wizard-actions {
        justify-content: flex-end;
    }
}

.custom-edit-input {
    min-height: 46px;
    border-radius: 10px;
}

.curated-thumbs-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    gap: 8px;
}

.curated-thumb-card {
    position: relative;
    border: 2px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    background: #fff;
    cursor: pointer;
    padding: 2px;
}

.curated-thumb-card.is-public-slot {
    border-color: rgba(168, 139, 56, 0.55);
}

.curated-thumb-card.active {
    border-color: #4a1d18;
    box-shadow: 0 0 0 2px rgba(74, 29, 24, 0.2);
}

.curated-thumb-img {
    width: 100%;
    height: 62px;
    object-fit: cover;
    border-radius: 6px;
    display: block;
}

.curated-slot-badge {
    display: block;
    font-size: 0.65rem;
    font-weight: 700;
    text-align: center;
    padding: 2px 4px;
    color: #475569;
}

.curated-controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    padding: 4px;
    gap: 4px;
}

.curated-remove-x {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    border: none;
    background: rgba(220, 38, 38, 0.92);
    color: #ffffff;
    font-size: 14px;
    font-weight: 700;
    line-height: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 3;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}

.curated-remove-x:hover {
    background: #b91c1c;
}

.btn-cur-ctrl {
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    border-radius: 4px;
    font-size: 0.72rem;
    font-weight: 700;
    padding: 1px 5px;
    cursor: pointer;
}

.btn-cur-pick {
    flex: 1 1 100%;
    color: #4a1d18;
    border-color: rgba(168, 139, 56, 0.7);
    background: #fef9c3;
}
</style>
