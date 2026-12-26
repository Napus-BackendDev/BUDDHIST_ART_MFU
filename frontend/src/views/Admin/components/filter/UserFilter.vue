<template>
  <CCard class="mb-4 border-0 shadow-sm admin-filter-card">
    <CCardBody class="p-4">
      <CRow class="align-items-end">
        <!-- Search Field -->
        <CCol lg="3" md="12" class="mb-3 mb-lg-0">
          <label for="user-filter-search" class="filter-label">{{ $i18n.locale === 'en' ? 'Search Users' : 'ค้นหาผู้ใช้งาน' }}</label>
          <div class="search-field-wrapper">
            <CIcon name="cilMagnifyingGlass" class="search-icon-fixed" />
            <CInput id="user-filter-search"
              :value="modelValue.search"
              @input="updateFilter('search', $event)"
              class="m-0 border-0 custom-input-plain"
              :placeholder="$i18n.locale === 'en' ? 'Name, Email or Student ID...' : 'ชื่อ อีเมล หรือรหัสนักศึกษา...'"
            />
          </div>
        </CCol>

        <!-- Role Filter -->
        <CCol lg="2" md="6" class="mb-3 mb-lg-0">
          <label class="filter-label">{{ $i18n.locale === 'en' ? 'Role' : 'บทบาท' }}</label>
          <CDropdown :key="modelValue.role + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
            <template #toggler>
              <CButton type="button" class="filter-select-btn shadow-none">
                <span class="text-truncate mr-2">{{ getSelectedRoleLabel }}</span>
                <CIcon name="cil-user" class="filter-icon-small" />
              </CButton>
            </template>
            <CDropdownItem @click="updateFilter('role', 'All Roles')">{{ $i18n.locale === 'en' ? 'All Roles' : 'บทบาททั้งหมด' }}</CDropdownItem>
            <CDropdownItem v-for="r in roles" :key="r._id || r.nameEn" @click="updateFilter('role', r.nameEn || r.name)">
              {{ r.name }}
            </CDropdownItem>
            <CDropdownItem v-if="roles.length === 0" disabled class="small text-muted">{{ $i18n.locale === 'en' ? 'No Roles Available' : 'ไม่มีบทบาท' }}</CDropdownItem>
          </CDropdown>
        </CCol>

        <!-- Status Filter -->
        <CCol lg="3" md="6" class="mb-3 mb-lg-0">
          <label class="filter-label">{{ $i18n.locale === 'en' ? 'Status' : 'สถานะ' }}</label>
          <CDropdown :key="modelValue.status + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
            <template #toggler>
              <CButton type="button" class="filter-select-btn shadow-none">
                <span class="text-truncate mr-2">{{ getSelectedStatusLabel }}</span>
                <CIcon name="cil-filter" class="filter-icon-small" />
              </CButton>
            </template>
            <CDropdownItem @click="updateFilter('status', 'All Status')">{{ $i18n.locale === 'en' ? 'All Status' : 'สถานะทั้งหมด' }}</CDropdownItem>
            <CDropdownItem v-for="s in statuses" :key="s._id || s.nameEn" @click="updateFilter('status', s.nameEn || s.name)">
              {{ s.name }}
            </CDropdownItem>
            <CDropdownItem @click="updateFilter('status', 'Active')">
              {{ $i18n.locale === 'en' ? 'Active (General Account)' : 'ใช้งานอยู่ (บัญชีทั่วไป)' }}
            </CDropdownItem>
            <CDropdownItem v-if="statuses.length === 0" disabled class="small text-muted">{{ $i18n.locale === 'en' ? 'No Status Available' : 'ไม่มีสถานะ' }}</CDropdownItem>
          </CDropdown>
        </CCol>

        <!-- Course Filter -->
        <CCol lg="4" md="6" class="mb-3 mb-lg-0">
          <label class="filter-label">{{ $i18n.locale === 'en' ? 'Course' : 'หลักสูตร' }}</label>
          <CDropdown :key="modelValue.course + '_' + $i18n.locale" :caret="false" class="w-100 custom-add-dropdown">
            <template #toggler>
              <CButton type="button" class="filter-select-btn shadow-none">
                <span class="text-truncate mr-2">{{ getSelectedCourseLabel }}</span>
                <CIcon name="cil-filter" class="filter-icon-small" />
              </CButton>
            </template>
            <CDropdownItem @click="updateFilter('course', 'All Courses')">{{ $i18n.locale === 'en' ? 'All Courses' : 'ทุกหลักสูตร' }}</CDropdownItem>
            <CDropdownItem v-for="c in courses" :key="c.value" @click="updateFilter('course', c.value)">{{ $i18n.locale === 'en' ? c.en : c.th }}</CDropdownItem>
          </CDropdown>
        </CCol>
      </CRow>
    </CCardBody>
  </CCard>
</template>

<script>
import { COURSES, courseLabel } from '@/utils/courses'
import { getRoleDisplayLabel } from '@/utils/roles'

export default {
  name: 'UserFilter',
  emits: ['update:modelValue'],
  props: {
    modelValue: {
      type: Object,
      required: true
    },
    roles: {
      type: Array,
      default: () => []
    },
    statuses: {
      type: Array,
      default: () => []
    }
  },
  data() {
    return { courses: COURSES }
  },
  computed: {
    getSelectedCourseLabel() {
      if (!this.modelValue.course || this.modelValue.course === 'All Courses') {
        return this.$i18n.locale === 'en' ? 'All Courses' : 'ทุกหลักสูตร'
      }
      return courseLabel(this.modelValue.course, this.$i18n.locale)
    },
    getSelectedRoleLabel() {
      if (!this.modelValue.role || this.modelValue.role === 'All Roles') {
        return this.$i18n.locale === 'en' ? 'All Roles' : 'บทบาททั้งหมด';
      }
      const valLower = String(this.modelValue.role).trim().toLowerCase();
      const role = this.roles.find(r =>
        (r.nameEn && r.nameEn.toLowerCase() === valLower) ||
        String(r._id) === this.modelValue.role ||
        (r.name && r.name.toLowerCase() === valLower)
      );
      if (role) {
        return role.name;
      }
      return getRoleDisplayLabel(this.modelValue.role, this.$i18n ? this.$i18n.locale : 'th', this.roles);
    },
    getSelectedStatusLabel() {
      if (!this.modelValue.status || this.modelValue.status === 'All Status') {
        return this.$i18n.locale === 'en' ? 'All Status' : 'สถานะทั้งหมด';
      }
      const valLower = String(this.modelValue.status).trim().toLowerCase();
      if (valLower === 'active' || valLower === 'ใช้งานอยู่') {
        return this.$i18n.locale === 'en' ? 'Active (General Account)' : 'ใช้งานอยู่ (บัญชีทั่วไป)';
      }
      const status = this.statuses.find(s =>
        (s.nameEn && s.nameEn.toLowerCase() === valLower) ||
        String(s._id) === this.modelValue.status ||
        (s.name && s.name.toLowerCase() === valLower) ||
        (s.code && s.code.toLowerCase() === valLower)
      );
      if (status) {
        return status.name;
      }
      if (valLower.includes('newstudent') || valLower.includes('new_student') || valLower.includes('ผู้เรียนใหม่')) {
        return this.$i18n.locale === 'en' ? 'NewStudent' : 'ผู้เรียนใหม่';
      }
      if (valLower.includes('oldstudent') || valLower.includes('old_student') || valLower.includes('ผู้เรียนเก่า')) {
        return this.$i18n.locale === 'en' ? 'OldStudent' : 'ผู้เรียนเก่า';
      }
      return this.modelValue.status;
    }
  },
  methods: {
    updateFilter(key, val) {
      const newFilters = { ...this.modelValue, [key]: val };
      this.$emit('update:modelValue', newFilters);
    }
  }
}
</script>

<style scoped>
.admin-filter-card {
  position: relative !important;
  z-index: 5 !important; /* Above table, below modals */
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
  position: relative;
  display: flex;
  align-items: center;
  background-color: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  height: 42px;
  padding: 0 12px;
  transition: all 0.2s;
}

.search-field-wrapper:focus-within {
  border-color: #321fdb;
  background-color: #fff;
  box-shadow: 0 0 0 3px rgba(50, 31, 219, 0.1);
}

.search-icon-fixed {
  color: #8c98a9;
  width: 16px;
  height: 16px;
  margin-right: 10px;
}

.custom-input-plain {
  flex: 1 1 0%;
  min-width: 0;
  width: 100%;
}

:deep(.custom-input-plain .form-group) {
  margin-bottom: 0 !important;
  width: 100%;
}

:deep(.custom-input-plain .form-control) {
  border: none !important;
  background: transparent !important;
  padding: 0 !important;
  height: auto !important;
  width: 100% !important;
  font-size: 0.9rem;
  color: #2c3e50;
  box-shadow: none !important;
  outline: none !important;
}

.filter-select-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  height: 42px;
  background-color: #f8f9fa;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0 16px;
  font-size: 0.9rem;
  font-weight: 600;
  color: #44546d;
  transition: all 0.2s;
  outline: none !important;
}

.filter-select-btn:hover {
  background-color: #f1f3f5;
  border-color: #cbd5e0;
}

.filter-icon-small {
  width: 14px;
  height: 14px;
  color: #8a93a2;
}

.btn-primary-premium {
  background-color: #321fdb;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  height: 42px;
  font-weight: 600;
  font-size: 0.9rem;
  transition: all 0.2s;
  box-shadow: 0 2px 6px rgba(50, 31, 219, 0.2);
}

.btn-primary-premium:hover {
  background-color: #2c1bbd;
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(50, 31, 219, 0.3);
}

.btn-export-soft {
  background-color: #f0f2f5;
  color: #4f5d73;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  height: 42px;
  font-weight: 600;
  font-size: 0.9rem;
  transition: all 0.2s;
}

.btn-export-soft:hover {
  background-color: #e4e7eb;
  color: #2c3e50;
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
  z-index: 1050 !important; /* Above table, below modals */
  transform: none !important; /* Prevent CoreUI from shifting it weirdly */
  top: 100% !important;
  left: 0 !important;
  right: auto !important;
  bottom: auto !important;
  inset: auto !important;
}
</style>
