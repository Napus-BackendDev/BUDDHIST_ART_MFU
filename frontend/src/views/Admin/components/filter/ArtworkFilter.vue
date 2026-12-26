<template>
    <CCard class="mb-4 border-0 shadow-sm admin-filter-card">
        <CCardBody class="p-4">
            <div class="artwork-filter-top-row" :class="{ 'has-cohort': showCohortFilter }">
                <!-- Search Field -->
                <div>
                    <label for="artwork-filter-search" class="filter-label">{{ $i18n.locale === 'en' ? 'Search Artworks' : 'ค้นหาผลงาน' }}</label>
                    <div class="search-field-wrapper">
                        <CIcon name="cilMagnifyingGlass" class="search-icon-fixed" />
                        <CInput 
                            id="artwork-filter-search"
                            :value="modelValue.search" 
                            @input="updateFilter('search', $event)"
                            class="m-0 border-0 custom-input-plain"
                            :placeholder="$i18n.locale === 'en' ? 'Title, Artist...' : 'ชื่อผลงาน, ศิลปิน...'" 
                        />
                    </div>
                </div>

                <!-- Cohort Dropdown (Submission Tab) -->
                <div v-if="showCohortFilter">
                    <label class="filter-label">{{ $i18n.locale === 'en' ? 'Cohort Works' : 'ผลงานรุ่น' }}</label>
                    <CDropdown :key="(modelValue.cohort || 'all') + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
                        <template #toggler>
                            <CButton type="button" class="filter-select-btn cohort-filter-btn">
                                <span class="text-truncate mr-2">{{ getCohortLabel(modelValue.cohort || 'all') }}</span>
                                <CIcon name="cil-school" class="filter-icon-small" />
                            </CButton>
                        </template>
                        <CDropdownItem @click="updateFilter('cohort', 'all')">{{ $i18n.locale === 'en' ? 'All Cohorts' : 'ทุกรุ่น' }}</CDropdownItem>
                        <CDropdownItem v-for="cohort in cohorts" :key="cohort.key" @click="updateFilter('cohort', cohort.key)">{{ cohort.label }} ({{ cohort.count }})</CDropdownItem>
                    </CDropdown>
                </div>

                <!-- Source Type Filter -->
                <div>
                    <label class="filter-label">{{ $i18n.locale === 'en' ? 'Artwork Type' : 'ประเภทผลงาน' }}</label>
                    <CDropdown :key="(modelValue.source || 'all') + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
                        <template #toggler>
                            <CButton type="button" class="filter-select-btn">
                                <span class="text-truncate mr-2">{{ getSourceLabel(modelValue.source || 'all') }}</span>
                                <CIcon name="cil-paint" class="filter-icon-small" />
                            </CButton>
                        </template>
                        <CDropdownItem v-for="opt in ['all', 'submission', 'independent']" :key="opt" @click="updateFilter('source', opt)">{{ getSourceLabel(opt) }}</CDropdownItem>
                    </CDropdown>
                </div>

                <!-- Sort Order -->
                <div>
                    <label class="filter-label">{{ $i18n.locale === 'en' ? 'Sort By' : 'เรียงลำดับ' }}</label>
                    <CDropdown :key="(modelValue.sort || 'submission_first') + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
                        <template #toggler>
                            <CButton type="button" class="filter-select-btn">
                                <span class="text-truncate mr-2">{{ getSortLabel(modelValue.sort || 'submission_first') }}</span>
                                <CIcon name="cil-sort-descending" class="filter-icon-small" />
                            </CButton>
                        </template>
                        <CDropdownItem v-for="opt in ['submission_first', 'independent_first', 'latest', 'code']" :key="opt" @click="updateFilter('sort', opt)">{{ getSortLabel(opt) }}</CDropdownItem>
                    </CDropdown>
                </div>

                <!-- Category/Status Filters -->
                <div>
                    <label class="filter-label">{{ $i18n.locale === 'en' ? 'Category' : 'หมวดหมู่' }}</label>
                    <CDropdown :key="modelValue.category + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
                        <template #toggler>
                            <CButton type="button" class="filter-select-btn">
                                <span class="text-truncate mr-2">{{ getCategoryLabel(modelValue.category) }}</span>
                                <CIcon name="cil-layers" class="filter-icon-small" />
                            </CButton>
                        </template>
                        <CDropdownItem @click="updateFilter('category', 'All Categories')">{{ $i18n.locale === 'en' ? 'All Categories' : 'หมวดหมู่ทั้งหมด' }}</CDropdownItem>
                        <CDropdownItem v-for="category in categories" :key="category._id" @click="updateFilter('category', category._id)">{{ getCategoryLabel(category._id) }}</CDropdownItem>
                        <CDropdownItem v-if="!categories.length" disabled>{{ $i18n.locale === 'en' ? 'No categories available' : 'ไม่พบหมวดหมู่' }}</CDropdownItem>
                    </CDropdown>
                </div>

                <div>
                    <label class="filter-label">{{ $i18n.locale === 'en' ? 'Status' : 'สถานะ' }}</label>
                    <CDropdown :key="modelValue.status + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
                        <template #toggler>
                            <CButton type="button" class="filter-select-btn">
                                <span class="text-truncate mr-2">{{ getStatusLabel(modelValue.status) }}</span>
                                <CIcon name="cil-filter" class="filter-icon-small" />
                            </CButton>
                        </template>
                        <CDropdownItem @click="updateFilter('status', 'All Status')">{{ $i18n.locale === 'en' ? 'All Status' : 'สถานะทั้งหมด' }}</CDropdownItem>
                        <CDropdownItem @click="updateFilter('status', 'Pending')">{{ $i18n.locale === 'en' ? 'Pending' : 'รอดำเนินการ' }}</CDropdownItem>
                        <CDropdownItem @click="updateFilter('status', 'Approved')">{{ $i18n.locale === 'en' ? 'Approved' : 'อนุมัติแล้ว' }}</CDropdownItem>
                        <CDropdownItem @click="updateFilter('status', 'Rejected')">{{ $i18n.locale === 'en' ? 'Rejected' : 'ปฏิเสธ' }}</CDropdownItem>
                    </CDropdown>
                </div>
            </div>
        </CCardBody>
    </CCard>
</template>

<script>
export default {
    name: 'ArtworkFilter',
    emits: ['update:modelValue'],
    props: {
        modelValue: {
            type: Object,
            required: true
        },
        categories: {
            type: Array,
            default: () => []
        },
        cohorts: {
            type: Array,
            default: () => []
        },
        showCohortFilter: {
            type: Boolean,
            default: false
        }
    },
    methods: {
        getSourceLabel(key) {
            const en = this.$i18n.locale === 'en';
            if (key === 'submission') return en ? 'Course Submission' : 'งานส่งรายวิชา';
            if (key === 'independent') return en ? 'Independent Work' : 'ผลงานอิสระ';
            return en ? 'All Types' : 'ทั้งหมด';
        },
        getSortLabel(key) {
            const en = this.$i18n.locale === 'en';
            if (key === 'submission_first') return en ? 'Coursework first' : 'งานเรียนขึ้นก่อน';
            if (key === 'independent_first') return en ? 'Independent first' : 'ผลงานอิสระขึ้นก่อน';
            if (key === 'code') return en ? 'Artwork Code' : 'รหัสผลงาน';
            return en ? 'Newest first' : 'อัปเดตล่าสุด';
        },
        getCohortLabel(cohortKey) {
            if (!cohortKey || cohortKey === 'all') {
                return this.$i18n.locale === 'en' ? 'All Cohorts' : 'ทุกรุ่น';
            }
            const found = this.cohorts.find(c => c.key === cohortKey);
            return found ? `${found.label} (${found.count})` : cohortKey;
        },
        getCategoryLabel(category) {
            if (category === 'All Categories') {
                return this.$i18n.locale === 'en' ? 'All Categories' : 'หมวดหมู่ทั้งหมด';
            }
            const selected = this.categories.find(item => String(item._id) === String(category));
            return selected ? (this.getName(this.$i18n.locale, selected) || this.getName('en', selected)) : category;
        },
        getName(lang, item) {
            const title = item && (item.title || item.name);
            if (typeof title === 'string') return title;
            if (!Array.isArray(title)) return '';
            return (title.find(value => value.key === lang) || title[0] || {}).value || '';
        },
        getStatusLabel(status) {
            if (status === 'All Status') {
                return this.$i18n.locale === 'en' ? 'All Status' : 'สถานะทั้งหมด';
            }
            if (status === 'Pending') {
                return this.$i18n.locale === 'en' ? 'Pending' : 'รอดำเนินการ';
            }
            if (status === 'Approved') {
                return this.$i18n.locale === 'en' ? 'Approved' : 'อนุมัติแล้ว';
            }
            if (status === 'Rejected') {
                return this.$i18n.locale === 'en' ? 'Rejected' : 'ปฏิเสธ';
            }
            return status;
        },
        updateFilter(key, val) {
            const newFilters = { ...this.modelValue, [key]: val }
            this.$emit('update:modelValue', newFilters)
        }
    }
}
</script>

<style scoped>
.artwork-filter-top-row {
    display: grid;
    grid-template-columns: minmax(170px, 1.2fr) repeat(4, minmax(0, 1fr));
    gap: 14px;
}

.artwork-filter-top-row.has-cohort {
    grid-template-columns: minmax(170px, 1.2fr) repeat(5, minmax(0, 1fr));
}

.artwork-filter-top-row > div {
    min-width: 0;
}

@media (max-width: 991.98px) {
    .artwork-filter-top-row,
    .artwork-filter-top-row.has-cohort {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    }
}

.admin-filter-card {
    position: relative !important;
    z-index: 5 !important;
    overflow: visible !important;
    border-radius: 12px;
}

.custom-add-dropdown {
    position: relative !important;
}

.filter-label {
    font-size: 0.75rem;
    font-weight: 700;
    color: #4f5d73;
    margin-bottom: 8px;
    display: block;
    text-transform: uppercase;
    letter-spacing: 0.5px;
}

.search-field-wrapper {
    display: flex;
    align-items: center;
    background: #f8f9fa;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 0 12px;
    height: 42px;
    transition: all 0.2s ease;
}

.search-field-wrapper:focus-within {
    background: #ffffff;
    border-color: #321fdb;
    box-shadow: 0 0 0 3px rgba(50, 31, 219, 0.1);
}

.search-icon-fixed {
    color: #8c98a9;
    width: 16px;
    margin-right: 10px;
}

.custom-input-plain {
    flex: 1 1 0%;
    min-width: 0;
    width: 100%;
}

.custom-input-plain :deep(.form-group) {
    margin-bottom: 0 !important;
    width: 100%;
}

.custom-input-plain :deep(.form-control) {
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    outline: none !important;
    padding: 0 !important;
    font-size: 0.9rem;
    height: auto !important;
    width: 100% !important;
    color: #2c3e50;
}

.filter-select-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #f8f9fa;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 0 16px;
    height: 42px;
    font-size: 0.9rem;
    font-weight: 600;
    color: #44546d;
    transition: all 0.2s ease;
    outline: none;
}

.filter-select-btn:hover {
    background: #ffffff;
    border-color: #321fdb;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
}

.filter-select-btn:focus {
    box-shadow: none !important;
}

.filter-icon-small {
    width: 12px;
    color: #8a93a2;
}

:deep(.dropdown-menu) {
  width: 100% !important;
  min-width: 100% !important;
  max-width: 100% !important;
  background-color: #ffffff !important;
  opacity: 1 !important;
  border-radius: 10px !important;
  border: 1px solid #eef0f3 !important;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.12) !important;
  padding: 6px !important;
  margin-top: 6px !important;
  max-height: 136px !important;
  overflow-y: auto !important;
  z-index: 1050 !important;
  transform: none !important;
  top: 100% !important;
  left: 0 !important;
  right: auto !important;
  bottom: auto !important;
  inset: auto !important;
}
</style>
