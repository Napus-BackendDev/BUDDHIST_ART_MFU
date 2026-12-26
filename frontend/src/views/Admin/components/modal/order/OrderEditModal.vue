<template>
    <CModal 
        :show="show" 
        @update:show="$emit('update:show', $event)"
        size="lg"
        centered
        class="edit-order-modal admin-modal"
    >
        <template #header>
            <div class="modal-header-custom w-100 d-flex justify-content-between align-items-center">
                <div class="d-flex align-items-center">
                    <div class="icon-square bg-blue-light text-blue mr-3">
                        <CIcon name="cil-pencil" size="lg" />
                    </div>
                    <div>
                        <h5 class="modal-title font-weight-bold">{{ $i18n.locale === 'en' ? 'Edit Order' : 'แก้ไขคำสั่งซื้อ' }}</h5>
                        <p class="text-muted small mb-0">{{ $i18n.locale === 'en' ? 'Modify customer and delivery information.' : 'แก้ไขข้อมูลลูกค้าและการจัดส่ง' }} #{{ order ? (order.orderNumber || order._id.substring(order._id.length - 8).toUpperCase()) : '' }}</p>
                    </div>
                </div>
                <button type="button" :aria-label="$i18n.locale === 'en' ? 'Close' : 'ปิด'" class="close-btn" @click="$emit('update:show', false)">
                    <CIcon name="cil-x" size="sm" />
                </button>
            </div>
        </template>

        <div class="wizard-body px-3 py-2" v-if="order">
            <div v-if="uploadError" class="alert alert-danger" role="alert">{{ uploadError }}</div>
            <div class="wizard-content-grid">
                <!-- Left Column: Customer & Order Form -->
                <div class="wizard-form-column">
                    <div class="wizard-panel">
                        <div class="step-heading">
                            <span>01</span>
                            <div>
                                <h6>{{ $i18n.locale === 'en' ? 'Order & Customer Information' : 'ข้อมูลคำสั่งซื้อและลูกค้า' }}</h6>
                                <p>{{ $i18n.locale === 'en' ? 'Customer contact and delivery details.' : 'รายละเอียดผู้สั่งซื้อและสถานที่จัดส่ง' }}</p>
                            </div>
                        </div>

                        <!-- Row 1: Customer Name -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label for="order-edit-customer-name" class="form-label">{{ $i18n.locale === 'en' ? 'Customer Name *' : 'ชื่อลูกค้า *' }}</label>
                                    <div class="input-with-icon-left">
                                        <CIcon name="cil-user" class="input-icon-left" />
                                        <CInput id="order-edit-customer-name"
                                            v-model="form.contact.name" 
                                            :placeholder="$i18n.locale === 'en' ? 'e.g. Alice Johnson' : 'เช่น สมชาย ดีใจ'" 
                                            class="custom-input pl-5 mb-0"
                                        />
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 2: Email & Phone -->
                        <CRow>
                            <CCol md="6">
                                <div class="form-group-custom">
                                    <label for="order-edit-email" class="form-label">{{ $i18n.locale === 'en' ? 'Email Address' : 'ที่อยู่อีเมล' }}</label>
                                    <div class="input-with-icon-left">
                                        <CIcon name="cil-envelope-closed" class="input-icon-left" />
                                        <CInput id="order-edit-email"
                                            v-model="form.contact.email" 
                                            :placeholder="$i18n.locale === 'en' ? 'e.g. alice@example.com' : 'เช่น alice@example.com'" 
                                            class="custom-input pl-5 mb-0"
                                        />
                                    </div>
                                </div>
                            </CCol>
                            <CCol md="6">
                                <div class="form-group-custom">
                                    <label for="order-edit-phone" class="form-label">{{ $i18n.locale === 'en' ? 'Phone Number' : 'เบอร์โทรศัพท์' }}</label>
                                    <div class="input-with-icon-left">
                                        <CIcon name="cil-phone" class="input-icon-left" />
                                        <CInput id="order-edit-phone"
                                            v-model="form.contact.telephone" 
                                            :placeholder="$i18n.locale === 'en' ? 'e.g. 081-234-5678' : 'เช่น 081-234-5678'" 
                                            class="custom-input pl-5 mb-0"
                                        />
                                    </div>
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 3: Billing Address -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <label for="order-edit-billing" class="form-label">{{ $i18n.locale === 'en' ? 'Billing Address' : 'ที่อยู่ใบเสร็จ' }}</label>
                                    <CTextarea id="order-edit-billing"
                                        v-model="form.address.bill" 
                                        :placeholder="$i18n.locale === 'en' ? 'Billing address...' : 'ที่อยู่ใบเสร็จ...'" 
                                        rows="2"
                                        class="custom-textarea"
                                    />
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 4: Shipping Address -->
                        <CRow>
                            <CCol md="12">
                                <div class="form-group-custom">
                                    <div class="d-flex justify-content-between align-items-center mb-1">
                                        <label for="order-edit-shipping" class="form-label mb-0">{{ $i18n.locale === 'en' ? 'Shipping Address' : 'ที่อยู่จัดส่ง' }}</label>
                                        <button 
                                            type="button" 
                                            @click="copyBillingToShipping" 
                                            class="btn-copy-address"
                                        >
                                            <CIcon name="cil-copy" size="sm" class="mr-1" />
                                            {{ $i18n.locale === 'en' ? 'Same as billing' : 'เหมือนที่อยู่ใบเสร็จ' }}
                                        </button>
                                    </div>
                                    <CTextarea id="order-edit-shipping"
                                        v-model="form.address.shipping" 
                                        :placeholder="$i18n.locale === 'en' ? 'Shipping address...' : 'ที่อยู่จัดส่ง...'" 
                                        rows="2"
                                        class="custom-textarea"
                                    />
                                </div>
                            </CCol>
                        </CRow>

                        <!-- Row 5: Search & Add Artworks -->
                        <div class="artwork-selection-section mt-3">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <label class="form-label mb-0">{{ isSavedOrder ? ($i18n.locale === 'en' ? 'Ordered Artworks' : 'ผลงานในคำสั่งซื้อ') : ($i18n.locale === 'en' ? 'Search & Add Artworks *' : 'ค้นหาและเพิ่มผลงานศิลปะ *') }}</label>
                                <span class="badge badge-light border font-weight-bold" v-if="form.artworks.length > 0">
                                    {{ form.artworks.length }} {{ $i18n.locale === 'en' ? 'items' : 'รายการ' }}
                                </span>
                            </div>
                            
                            <div v-if="!isSavedOrder" class="search-box-container position-relative mb-3">
                                <div class="search-input-wrapper-limited position-relative">
                                    <CIcon name="cil-search" class="search-input-icon" />
                                    <CInput 
                                        v-model="artworkSearchQuery" 
                                        :placeholder="$i18n.locale === 'en' ? 'Search by artwork title or artist...' : 'ค้นหาด้วยชื่อผลงานหรือศิลปิน...'" 
                                        class="custom-input-search mb-0 pl-5 pr-5"
                                    />
                                    <button 
                                        v-if="artworkSearchQuery" 
                                        class="search-clear-btn" 
                                        @click="artworkSearchQuery = ''"
                                    >
                                        <CIcon name="cil-x" size="sm" />
                                    </button>
                                </div>
                                
                                <!-- Search Results Dropdown -->
                                <div v-if="artworkSearchQuery.length >= 2" class="search-results-dropdown shadow-lg">
                                    <div v-if="searchResults.length > 0">
                                        <div 
                                            v-for="art in searchResults" 
                                            :key="art._id" 
                                            class="search-result-item d-flex align-items-center p-2"
                                            @click="selectArtwork(art)"
                                        >
                                            <img :src="art.image || '/img/artwork-placeholder.svg'" class="result-thumb mr-3" />
                                            <div class="flex-grow-1 min-w-0 pr-2">
                                                <div class="font-weight-bold text-dark text-truncate">{{ getName($i18n.locale, art) }}</div>
                                                <div class="text-muted small text-truncate">{{ art.artist ? getName($i18n.locale, art.artist) : 'N/A' }}</div>
                                            </div>
                                            <div class="mr-3 font-weight-bold text-primary">฿ {{ formatPrice(art.price) }}</div>
                                            <CButton color="primary" variant="ghost" size="sm" class="rounded-pill">
                                                <CIcon name="cil-plus" />
                                            </CButton>
                                        </div>
                                    </div>
                                    <div v-else class="p-4 text-center text-muted">
                                        <CIcon name="cil-search" size="xl" class="mb-2 d-block mx-auto opacity-50" />
                                        {{ $i18n.locale === 'en' ? 'No artworks found for' : 'ไม่พบผลงานสำหรับ' }} "{{ artworkSearchQuery }}"
                                    </div>
                                </div>
                            </div>

                            <!-- Selected Artworks List -->
                            <div v-if="form.artworks.length > 0" class="selected-artworks-list border rounded-xl p-2 bg-light-empty">
                                <div 
                                    v-for="(art, index) in form.artworks" 
                                    :key="art._id" 
                                    class="selected-art-item d-flex align-items-center p-2 mb-2 bg-white rounded-lg border shadow-sm"
                                >
                                    <img :src="art.image" class="selected-thumb mr-3" />
                                    <div class="flex-grow-1 min-w-0 pr-2">
                                        <div class="font-weight-bold text-dark text-truncate">{{ getName($i18n.locale, art) }}</div>
                                        <div class="text-muted small text-truncate">
                                            {{ art.artist ? getName($i18n.locale, art.artist) : 'N/A' }}
                                            <span v-if="art.category" class="badge badge-light ml-1">{{ getName($i18n.locale, art.category) }}</span>
                                        </div>
                                    </div>
                                    <div class="mr-3 font-weight-bold text-primary">฿ {{ formatPrice(art.price) }}</div>
                                    <CButton v-if="!isSavedOrder" color="danger" variant="ghost" size="sm" @click="removeArtwork(index)" class="btn-remove">
                                        <CIcon name="cil-trash" />
                                    </CButton>
                                </div>
                            </div>
                            <div v-else class="empty-artworks-placeholder text-center py-4 border rounded-xl border-dashed bg-light">
                                <CIcon name="cil-image" size="xl" class="text-muted mb-2 d-block mx-auto opacity-50" />
                                <span class="text-muted small">{{ $i18n.locale === 'en' ? 'No artworks added yet. Search above to add.' : 'ยังไม่ได้เพิ่มผลงานศิลปะ ค้นหาด้านบนเพื่อเลือกผลงาน' }}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right Column: Proof of Payment, Tracking & Order Summary -->
                <aside class="wizard-image-column">
                    <div class="image-column-heading">
                        <span><CIcon name="cil-cloud-upload" size="lg" /></span>
                        <div>
                            <h6>{{ $i18n.locale === 'en' ? 'Payment Slip & Tracking' : 'หลักฐานการโอนเงินและพัสดุ' }}</h6>
                            <p>{{ $i18n.locale === 'en' ? 'Payment proof and delivery information.' : 'หลักฐานการโอนเงินและข้อมูลการจัดส่ง' }}</p>
                        </div>
                    </div>

                    <!-- Proof of Payment Upload Container -->
                    <div class="image-upload-block">
                        <div class="file-upload-container" :class="{ 'has-preview': imagePreview }">
                            <div v-if="!imagePreview && canUploadImage" class="upload-dropzone w-100 h-100 d-flex flex-column align-items-center justify-content-center p-3 text-center" @click="$refs.fileInput.click()">
                                <div class="upload-icon-circle mb-2">
                                    <CIcon name="cil-cloud-upload" size="xl" class="text-primary" />
                                </div>
                                <div class="upload-title font-weight-bold text-dark small mb-1">
                                    {{ $i18n.locale === 'en' ? 'Click to upload payment slip' : 'คลิกเพื่ออัปโหลดหลักฐานการโอนเงิน' }}
                                </div>
                                <div class="upload-hint text-muted small">
                                    {{ $i18n.locale === 'en' ? 'JPG, JFIF, PNG, GIF, WEBP (max 10 MB)' : 'JPG, JFIF, PNG, GIF, WEBP (ไม่เกิน 10 MB)' }}
                                </div>
                            </div>
                            <div v-else-if="imagePreview" class="preview-container position-relative w-100 h-100">
                                <img :src="imagePreview" alt="Payment Proof" class="upload-preview" />
                                <div v-if="canUploadImage" class="preview-overlay d-flex align-items-center justify-content-center">
                                    <button type="button" class="btn btn-sm btn-light rounded-pill mx-1" @click="$refs.fileInput.click()">
                                        <CIcon name="cil-reload" size="sm" class="mr-1" />
                                        {{ $i18n.locale === 'en' ? 'Change' : 'เปลี่ยน' }}
                                    </button>
                                    <button type="button" class="btn btn-sm btn-danger rounded-pill mx-1" @click="removeImage">
                                        <CIcon name="cil-trash" size="sm" class="mr-1" />
                                        {{ $i18n.locale === 'en' ? 'Remove' : 'ลบออก' }}
                                    </button>
                                </div>
                            </div>
                            <div v-else class="text-muted p-3">{{ $i18n.locale === 'en' ? 'No payment slip uploaded' : 'ยังไม่มีหลักฐานการโอนเงิน' }}</div>
                            <input v-if="canUploadImage" type="file" ref="fileInput" class="d-none" @change="handleImageUpload" accept="image/jpeg,image/png,image/gif,image/webp,.jfif">
                        </div>
                        <div v-if="canReplaceImage" class="mt-2">
                            <input type="file" ref="replaceInput" class="d-none" accept="image/jpeg,image/png,image/gif,image/webp,.jfif" @change="handleReplaceSelect">
                            <button type="button" class="btn btn-sm btn-outline-primary" @click="$refs.replaceInput.click()">
                                <CIcon name="cil-reload" size="sm" class="mr-1" />
                                {{ $i18n.locale === 'en' ? 'Replace slip' : 'เปลี่ยนสลิป' }}
                            </button>
                            <p v-if="replaceFile" role="status" class="small text-muted mt-1 mb-0">
                                {{ $i18n.locale === 'en' ? 'New slip selected: ' : 'เลือกสลิปใหม่แล้ว: ' }}{{ replaceFile.name }} {{ $i18n.locale === 'en' ? '(saved with Save Changes; the old slip is kept in history)' : '(บันทึกเมื่อกด Save Changes ระบบเก็บสลิปเดิมไว้ในประวัติ)' }}
                            </p>
                        </div>
                    </div>

                    <!-- Fulfillment / Tracking Information -->
                    <div class="storage-location-row mt-3">
                        <div class="form-group-custom mb-2">
                            <label for="order-edit-carrier" class="form-label">{{ $i18n.locale === 'en' ? 'Carrier / Delivery Service' : 'บริษัทขนส่ง' }}</label>
                            <CSelect id="order-edit-carrier"
                                v-model:value="form.carrier"
                                :options="carrierOptions"
                                class="custom-select-box mb-0"
                            />
                        </div>

                        <div class="form-group-custom mb-2">
                            <label for="order-edit-tracking" class="form-label">{{ $i18n.locale === 'en' ? 'Tracking Number' : 'เลขพัสดุ (Tracking)' }}</label>
                            <div class="input-with-icon-left">
                                <CIcon name="cil-location-pin" class="input-icon-left" />
                                <CInput id="order-edit-tracking"
                                    v-model="form.trackingId" 
                                    :placeholder="$i18n.locale === 'en' ? 'e.g. TH0123456789' : 'เช่น TH0123456789'" 
                                    class="custom-input pl-5 mb-0"
                                />
                            </div>
                        </div>

                        <!-- Total Amount Box -->
                        <div class="form-group-custom mt-3 mb-0">
                            <label class="form-label">{{ $i18n.locale === 'en' ? 'Total Amount' : 'ยอดรวมทั้งสิ้น' }}</label>
                            <div class="custom-display-box bg-white total-amount-box justify-content-between">
                                <span class="text-muted font-weight-500">{{ $i18n.locale === 'en' ? 'Grand Total' : 'ราคารวม' }}</span>
                                <div class="d-flex align-items-center">
                                    <span class="currency-prefix">฿</span>
                                    <span class="font-weight-bold text-primary h4 mb-0">{{ formatPrice(totalAmount) }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </div>

        <template #footer>
            <div class="wizard-footer w-100 d-flex justify-content-between align-items-center py-2">
                <div class="text-muted small">
                    {{ form.artworks.length }} {{ $i18n.locale === 'en' ? 'artworks in this order' : 'รายการในคำสั่งซื้อนี้' }}
                </div>
                <div class="wizard-actions d-flex align-items-center">
                    <CButton 
                        color="secondary" 
                        variant="ghost"
                        @click="$emit('update:show', false)"
                        class="btn-close-modal mr-2"
                        :disabled="saving"
                    >
                        {{ $i18n.locale === 'en' ? 'Cancel' : 'ยกเลิก' }}
                    </CButton>
                    <LoadingButton 
                        color="primary" 
                        @click="handleSave"
                        class="btn-save-modal"
                        :disabled="form.artworks.length === 0 || !form.contact.name"
                        :loading="saving"
                        :loading-text="$i18n.locale === 'en' ? 'Updating...' : 'กำลังอัปเดต...'"
                    >
                        <CIcon name="cil-save" class="mr-2" />
                        {{ $i18n.locale === 'en' ? 'Save Changes' : 'บันทึกการเปลี่ยนแปลง' }}
                    </LoadingButton>
                </div>
            </div>
        </template>
    </CModal>
</template>

<script>
import { orderImageError } from '@/utils/orderImage'
import { checkoutAmounts, orderAmounts } from '@/utils/orderAmounts'
export default {
    name: 'OrderEditModal',
    emits: ['update:show', 'save'],
    props: {
        show: {
            type: Boolean,
            default: false
        },
        order: {
            type: Object,
            default: () => null
        },
        saving: {
            type: Boolean,
            default: false
        }
    },
    data() {
        return {
            artworkSearchQuery: '',
            searchResults: [],
            uploadError: '',
            imagePreview: null,
            imageFile: null,
            replaceFile: null,
            carrierOptions: [
                { value: 'Thailand Post', label: 'Thailand Post (ไปรษณีย์ไทย)' },
                { value: 'Flash Express', label: 'Flash Express' },
                { value: 'Kerry Express', label: 'Kerry Express' },
                { value: 'J&T Express', label: 'J&T Express' },
                { value: 'Other', label: 'Other (อื่นๆ)' }
            ],
            form: {
                _id: '',
                contact: {
                    name: '',
                    email: '',
                    telephone: ''
                },
                address: {
                    bill: '',
                    shipping: ''
                },
                artworks: [],
                carrier: 'Thailand Post',
                trackingId: '',
                deliveryDate: '',
                _image: null
            }
        }
    },
    watch: {
        show(val) {
            if (val) {
                this.initForm();
                this.$store.dispatch('artwork/get');
            }
        },
        artworkSearchQuery(val) {
            if (val.length < 2) {
                this.searchResults = [];
                return;
            }
            const query = val.toLowerCase();
            this.searchResults = this.allArtworks.filter(art => {
                const titleEn = this.getName('en', art).toLowerCase();
                const titleTh = this.getName('th', art).toLowerCase();
                const artistEn = art.artist ? this.getName('en', art.artist).toLowerCase() : '';
                const artistTh = art.artist ? this.getName('th', art.artist).toLowerCase() : '';
                return titleEn.includes(query) || titleTh.includes(query) || artistEn.includes(query) || artistTh.includes(query);
            }).slice(0, 5); 
        }
    },
    computed: {
        isSavedOrder() {
            return Boolean(this.order?._id || this.form._id);
        },
        canUploadImage() {
            const order = this.order;
            if (!order?._id || order.image) return false;
            const reserved = order.status?.code === 'RESERVED' || this.getName('en', order.status) === 'Reserved';
            const createdAt = new Date(order.createdAt).getTime();
            return reserved && Number.isFinite(createdAt) && createdAt + 24 * 60 * 60 * 1000 > Date.now();
        },
        // An administrator may swap the slip while the payment is still under review (Pending).
        canReplaceImage() {
            const order = this.order;
            if (!order?._id || !order.image) return false;
            return String(order.status?.code || '').toUpperCase() === 'PENDING' || this.getName('en', order.status) === 'Pending';
        },
        allArtworks() {
            return this.$store.getters['artwork/artworks'] || [];
        },
        totalAmount() {
            return this.order?._id ? orderAmounts(this.order).total : checkoutAmounts(this.form.artworks).total;
        }
    },
    methods: {
        initForm() {
            if (this.order) {
                this.form = {
                    _id: this.order._id,
                    contact: {
                        name: this.order.contact?.name || '',
                        email: this.order.contact?.email || '',
                        telephone: this.order.contact?.telephone || ''
                    },
                    address: {
                        bill: this.order.address?.bill || '',
                        shipping: this.order.address?.shipping || ''
                    },
                    artworks: Array.isArray(this.order.artwork) ? [...this.order.artwork] : [],
                    carrier: this.order.carrier || 'Thailand Post',
                    trackingId: this.order.trackingId || '',
                    deliveryDate: this.order.deliveryDate ? new Date(this.order.deliveryDate).toISOString().split('T')[0] : '',
                    _image: null
                };
                this.uploadError = '';
                this.imagePreview = this.order.image || null;
                this.imageFile = null;
                this.replaceFile = null;
                this.artworkSearchQuery = '';
                this.searchResults = [];
            }
        },
        getName(lang, item) {
            if (!item) return 'N/A';
            if (typeof item === 'string') return item;
            
            const titleField = item.title || item.name || '';
            if (typeof titleField === 'string' && titleField) return titleField;
            
            if (Array.isArray(titleField)) {
                const nameObj = titleField.find(n => n.key === lang);
                const firstVal = titleField[0] ? titleField[0].value : 'N/A';
                return nameObj ? nameObj.value : firstVal;
            }
            return 'N/A';
        },
        formatPrice(value) {
            if (value === undefined || value === null) return '0.00';
            return parseFloat(value).toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        },
        selectArtwork(art) {
            if (this.isSavedOrder) return;
            if (this.form.artworks.find(a => a._id === art._id)) {
                this.artworkSearchQuery = '';
                return;
            }
            this.form.artworks.push({ ...art });
            this.artworkSearchQuery = '';
        },
        removeArtwork(index) {
            if (this.isSavedOrder) return;
            this.form.artworks.splice(index, 1);
        },
        copyBillingToShipping() {
            this.form.address.shipping = this.form.address.bill;
        },
        handleImageUpload(event) {
            const file = event.target.files[0];
            if (file) {
                this.uploadError = orderImageError(file, this.$i18n.locale);
                if (this.uploadError) {
                    event.target.value = '';
                    return;
                }
                this.imageFile = file;
                const reader = new FileReader();
                reader.onload = (e) => {
                    this.imagePreview = e.target.result;
                };
                reader.readAsDataURL(file);
            }
        },
        handleReplaceSelect(event) {
            const file = event.target.files[0];
            if (!file) return;
            this.uploadError = orderImageError(file, this.$i18n.locale);
            if (this.uploadError) {
                event.target.value = '';
                return;
            }
            this.replaceFile = file;
            const reader = new FileReader();
            reader.onload = (e) => { this.imagePreview = e.target.result; };
            reader.readAsDataURL(file);
        },
        removeImage() {
            this.imagePreview = null;
            this.imageFile = null;
            if (this.$refs.fileInput) {
                this.$refs.fileInput.value = '';
            }
        },
        handleSave() {
            if (!this.form.contact.name || this.form.artworks.length === 0) {
                return;
            }
            
            const submitData = {
                contact: { ...this.form.contact },
                address: { ...this.form.address },
                carrier: this.form.carrier,
                trackingId: this.form.trackingId,
                deliveryDate: this.form.deliveryDate,
                _image: this.canUploadImage ? this.imageFile : null,
                _replaceImage: this.canReplaceImage ? this.replaceFile : null
            };
            
            this.$emit('save', {
                _id: this.form._id,
                ...submitData
            });
        }
    }
}
</script>

<style scoped>
/* Modal Structure & Layout */
:deep(.modal-dialog) {
    width: calc(100% - 2rem);
    max-width: 1100px;
    min-height: calc(100% - 2rem);
    margin: 1rem auto;
}

:deep(.modal-content) {
    max-height: calc(100vh - 2rem);
    display: flex;
    border-radius: 20px;
    border: none;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.15);
}

:deep(.modal-header) {
    border-bottom: 1px solid #f1f5f9;
    padding: 1.5rem 2rem;
}

:deep(.modal-body) {
    flex: 1;
    min-height: 0;
    max-height: none;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
    padding: 1rem 2rem;
}

:deep(.modal-footer) {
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

/* Form Groups & Inputs */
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

.input-with-icon-left {
    position: relative;
}

.input-icon-left {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    width: 16px;
    z-index: 2;
}

.custom-input :deep(input) {
    min-height: 48px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background-color: #f8fafc;
    font-size: 0.95rem;
    color: #1e293b;
    transition: all 0.2s ease;
}

.custom-input :deep(input:focus) {
    border-color: #3b82f6;
    background-color: #ffffff;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
}

.custom-select-box :deep(select) {
    min-height: 48px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background-color: #f8fafc;
    font-size: 0.95rem;
    color: #1e293b;
}

.custom-textarea {
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background-color: #f8fafc;
    font-size: 0.95rem;
    color: #1e293b;
    padding: 0.75rem 1rem;
    width: 100%;
    transition: all 0.2s ease;
    resize: vertical;
}

.custom-textarea:focus {
    border-color: #3b82f6;
    background-color: #ffffff;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
    outline: none;
}

.btn-copy-address {
    background: transparent;
    border: none;
    color: #3b82f6;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    padding: 0;
    transition: color 0.2s ease;
}

.btn-copy-address:hover {
    color: #1d4ed8;
    text-decoration: underline;
}

/* Search Box & Dropdown */
.search-input-icon {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    width: 16px;
    z-index: 2;
}

.custom-input-search :deep(input) {
    min-height: 48px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background-color: #f8fafc;
    font-size: 0.95rem;
}

.search-clear-btn {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: #94a3b8;
    padding: 4px;
    cursor: pointer;
    z-index: 2;
}

.search-results-dropdown {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background: #ffffff;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    z-index: 100;
    max-height: 240px;
    overflow-y: auto;
    margin-top: 4px;
}

.search-result-item {
    cursor: pointer;
    transition: background-color 0.15s ease;
    border-bottom: 1px solid #f1f5f9;
}

.search-result-item:last-child {
    border-bottom: none;
}

.search-result-item:hover {
    background-color: #f8fafc;
}

.result-thumb, .selected-thumb {
    width: 44px;
    height: 44px;
    border-radius: 8px;
    object-fit: cover;
    background: #f1f5f9;
    flex-shrink: 0;
}

.selected-art-item {
    border-color: #e2e8f0 !important;
}

.btn-remove {
    padding: 4px 8px;
    border-radius: 8px;
}

/* Custom Display Boxes */
.custom-display-box {
    width: 100%;
    min-height: 50px;
    padding: 0.75rem 1.25rem;
    background-color: #f8fafc;
    border: 1px solid #f1f5f9;
    border-radius: 12px;
    font-size: 1rem;
    color: #1e293b;
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.dropdown-icon {
    color: #94a3b8;
    width: 14px;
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
    cursor: pointer;
    transition: all 0.2s ease;
}

.file-upload-container:hover:not(.has-preview) {
    border-color: #3b82f6;
    background: #eff6ff;
}

.upload-icon-circle {
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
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
}

.preview-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(15, 23, 42, 0.6);
    opacity: 0;
    transition: opacity 0.2s ease;
    border-radius: 1.25rem;
}

.preview-container:hover .preview-overlay {
    opacity: 1;
}

.storage-location-row {
    width: 100%;
    margin: 1.25rem 0 0;
    padding-top: 1.25rem;
    border-top: 1px solid #e8edf5;
}

.currency-prefix {
    color: #6366f1;
    font-weight: 700;
    font-size: 1.1rem;
    margin-right: 0.4rem;
}

.total-amount-box {
    border: 1.5px solid #e0e7ff !important;
    background-color: #f5f7ff !important;
}

/* Footer Styling */
.wizard-footer {
    gap: 1rem;
}

.btn-close-modal {
    background: #f1f5f9;
    color: #475569;
    border: 1px solid #e2e8f0;
    border-radius: 30px;
    padding: 0.65rem 2rem;
    font-weight: 600;
    font-size: 0.95rem;
    transition: all 0.2s ease;
}

.btn-close-modal:hover {
    background: #e2e8f0;
    color: #1e293b;
}

.btn-save-modal {
    border-radius: 30px !important;
    padding: 0.65rem 2rem !important;
    font-weight: 600 !important;
    font-size: 0.95rem !important;
}

/* Responsive Rules */
@media (max-width: 767px) {
    :deep(.modal-dialog) {
        width: calc(100% - 1rem);
        min-height: calc(100% - 1rem);
        margin: 0.5rem auto;
    }

    :deep(.modal-body) {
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
}
</style>
