<template>
  <div>
    <!-- Main Card with Glass effect -->
    <div class="profile-header-card shadow-premium overflow-hidden">
      
      <!-- Premium Multi-Layer Banner -->
      <div class="header-banner">
        <div class="banner-mesh"></div>
        <div class="banner-gradient"></div>
        <img
          v-if="user && user.coverImage"
          :src="user.coverImage"
          :alt="displayName"
          class="banner-cover-img"
        />
        <div class="banner-overlay"></div>

        <div v-if="!isPublic" class="banner-cover-actions">
          <input
            ref="coverInput"
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp,.jfif"
            class="d-none"
            @change="onCoverFileChange"
          />
          <button
            type="button"
            class="btn-edit-cover"
            :disabled="uploadingCover"
            @click="$refs.coverInput && $refs.coverInput.click()"
          >
            <CIcon name="cil-camera" class="mr-1" size="sm" />
            <span>{{ uploadingCover ? ($i18n.locale === 'en' ? 'Uploading...' : 'กำลังอัปโหลด...') : ($i18n.locale === 'en' ? 'Change Cover' : 'เปลี่ยนภาพปก') }}</span>
          </button>
          <span v-if="coverError" class="cover-error-pill" role="alert">{{ coverError }}</span>
        </div>
      </div>
      
      <!-- Content Section -->
      <div class="header-content px-4 px-md-5 pb-4 pt-0">
        <div class="d-flex flex-column flex-md-row align-items-center align-items-md-end">
          
          <!-- Avatar Section -->
          <div class="avatar-outer-wrapper mb-3 mb-md-0 mr-md-4">
            <div class="avatar-ring">
              <div 
                class="avatar-main shadow-sm"
                :style="{ backgroundColor: user && user.image ? 'transparent' : '#8c1515' }"
              >
                <img v-if="user && user.image" :src="user.image" :alt="displayName" class="avatar-image" />
                <CIcon v-else name="cil-user" size="2xl" class="text-white" />
              </div>
            </div>
          </div>
          
          <!-- User Details Section -->
          <div class="user-details-wrapper flex-grow-1 text-center text-md-left mt-2 mb-3 mb-md-0 pb-1">
            <div class="d-flex flex-column flex-md-row align-items-center mb-1 ">
              <h2 class="display-name font-weight-bold mb-0 mr-md-3">{{ displayName }}</h2>
              <div class="status-pill-modern" :class="statusClass">
                <span class="dot"></span>
                <span class="status-text">{{ statusName }}</span>
              </div>
            </div>
            
            <p class="profile-bio text-muted mb-0">
              {{ bio || (isPublic ? ($i18n.locale === 'en' ? 'No biography provided yet.' : 'ยังไม่มีข้อมูลประวัติศิลปิน') : ($i18n.locale === 'en' ? 'No biography provided yet. Express your unique artistic vision in your profile.' : 'ยังไม่มีข้อมูลประวัติส่วนตัว โปรดระบุข้อมูลเพื่อแสดงความเป็นเอกลักษณ์ทางศิลปะของคุณในโปรไฟล์')) }}
            </p>
          </div>
          
          <!-- Actions Section -->
          <div v-if="!isPublic" class="header-actions-wrapper ml-md-auto pb-2">
            <CButton 
              class="btn-edit-premium px-4 py-2 font-weight-bold d-flex align-items-center shadow-sm"
              @click="$emit('edit')"
            >
              <CIcon name="cil-pencil" class="mr-2 icon-pulse" /> {{ $i18n.locale === 'en' ? 'Edit Profile' : 'แก้ไขโปรไฟล์' }}
            </CButton>
          </div>
        </div>
        
        <!-- Bottom Divider -->
         <div class="header-divider my-4"></div>

        <!-- Meta Information Row + Navigation -->
        <div class="d-flex flex-column flex-md-row justify-content-between align-items-center">
            <!-- Meta Information Row -->
            <div class="meta-info-grid d-flex flex-wrap justify-content-center justify-content-md-start">
              <div class="meta-pill mr-md-4 mb-2">
                <div class="pill-icon-box">
                  <CIcon name="cil-envelope-closed" />
                </div>
                <span class="pill-text">{{ email || ($i18n.locale === 'en' ? 'No email provided' : 'ไม่มีข้อมูลอีเมล') }}</span>
              </div>
              
              <!-- phone hidden on public/read-only view per client 2026-07; shown only to owner/back-office -->
              <div v-if="!isPublic" class="meta-pill mr-md-4 mb-2">
                <div class="pill-icon-box">
                  <CIcon name="cil-phone" />
                </div>
                <span class="pill-text">{{ telephone || ($i18n.locale === 'en' ? 'No phone number' : 'ไม่มีเบอร์โทรศัพท์') }}</span>
              </div>
              
              <div class="meta-pill mb-2 mr-md-4">
                <div class="pill-icon-box">
                  <CIcon name="cil-calendar" />
                </div>
                <span class="pill-text">{{ $i18n.locale === 'en' ? 'Artist since' : 'เข้าร่วมเมื่อ' }} {{ joinedDate }}</span>
              </div>

              <div v-if="cohortBadgeLabel" class="meta-pill mb-2 cohort-meta-pill">
                <div class="pill-icon-box">
                  <CIcon name="cil-school" />
                </div>
                <span class="pill-text font-weight-bold">{{ cohortBadgeLabel }}</span>
              </div>
            </div>

            <!-- Quick Navigation Buttons -->
            <div v-if="!isPublic" class="header-quick-nav d-flex flex-wrap justify-content-center mt-3 mt-md-0">
                <CButton 
                  class="btn-nav-premium px-3 py-1 font-weight-bold d-flex align-items-center mr-2 mb-2"
                  @click="$emit('navigate', 'portfolio')"
                >
                  <CIcon name="cil-user" class="mr-2" /> {{ $i18n.locale === 'en' ? 'Profile' : 'โปรไฟล์' }}
                </CButton>
                <CButton 
                  class="btn-nav-premium btn-nav-submission-primary px-4 py-2 font-weight-bold d-flex align-items-center mr-2 mb-2"
                  @click="$emit('navigate', 'submissions')"
                >
                  <CIcon name="cil-cloud-upload" class="mr-2" /> {{ $i18n.locale === 'en' ? 'Submission' : 'ส่งงาน' }}
                </CButton>
                <CButton 
                  class="btn-nav-premium px-3 py-1 font-weight-bold d-flex align-items-center mb-2"
                  @click="$emit('navigate', 'orders')"
                >
                  <CIcon name="cil-cart" class="mr-2" /> {{ $i18n.locale === 'en' ? 'Order' : 'คำสั่งซื้อ' }}
                </CButton>
            </div>
        </div>

        <!-- Owner-only Bio Share Link + QR Generator (Item 6) -->
        <div v-if="!isPublic && shortBioUrl" class="bio-share-card mt-4 p-3 rounded-lg">
          <div class="d-flex flex-column flex-md-row align-items-md-center justify-content-between" style="gap: 12px;">
            <div class="bio-share-meta overflow-hidden">
              <div class="bio-share-title font-weight-bold">
                {{ $i18n.locale === 'en' ? 'Share Profile Link & QR Code' : 'แชร์ลิงก์โปรไฟล์ส่วนตัว & QR Code' }}
              </div>
              <div class="bio-share-url text-truncate">{{ shortBioUrl }}</div>
            </div>
            <div class="bio-share-actions d-flex flex-wrap align-items-center" style="gap: 8px;">
              <button type="button" class="btn-bio-share" @click="copyBioUrl">
                <CIcon name="cil-copy" size="sm" class="mr-1" />
                <span>{{ copiedBioUrl ? ($i18n.locale === 'en' ? 'Copied' : 'คัดลอกแล้ว') : ($i18n.locale === 'en' ? 'Copy Link' : 'คัดลอกลิงก์') }}</span>
              </button>
              <button type="button" class="btn-bio-share btn-bio-qr" @click="handleQuickDownloadQr">
                <CIcon name="cil-qr-code" size="sm" class="mr-1" />
                <span>{{ $i18n.locale === 'en' ? 'Download Profile QR' : 'ดาวน์โหลด QR โปรไฟล์' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="!isPublic && shortBioUrl" ref="bioQrContainer" class="qr-offscreen-renderer" aria-hidden="true">
      <qr-code :value="shortBioUrl" :size="320" level="M" />
    </div>

    <CModal
      v-if="!isPublic"
      v-model:show="showBioQrModal"
      centered
      size="sm"
      class="qr-download-modal"
    >
      <template #header-wrapper><span></span></template>
      <div class="qr-download-feedback text-center position-relative" role="status" aria-live="polite">
        <button
          type="button"
          class="qr-status-close"
          :aria-label="$i18n.locale === 'en' ? 'Close' : 'ปิด'"
          @click="showBioQrModal = false"
        >&times;</button>
        <div class="qr-download-icon-ring mx-auto mb-3">
          <CIcon name="cil-cloud-download" size="xl" />
        </div>
        <h6 class="font-weight-bold text-dark mb-1">
          {{ $i18n.locale === 'en' ? 'Downloading QR Code' : 'กำลังดาวน์โหลด QR Code' }}
        </h6>
        <p class="small text-muted mb-0">
          {{ $i18n.locale === 'en'
            ? 'Downloading the profile QR code to your device...'
            : 'กำลังดาวน์โหลด QR Code โปรไฟล์เข้าเครื่องของคุณ...' }}
        </p>
      </div>
      <template #footer-wrapper><span></span></template>
    </CModal>
  </div>
</template>

<script>
import { statusBadgeMixin } from '@/mixins/statusBadgeMixin';
import { readArtworkImage } from '@/utils/artworkImage';

export default {
  name: 'ArtistProfileHeader',
  emits: ['edit', 'navigate', 'upload-cover'],
  mixins: [statusBadgeMixin],
  props: {
    user: {
      type: Object,
      default: () => null
    },
    isPublic: {
      type: Boolean,
      default: false
    },
    uploadingCover: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      coverError: '',
      copiedBioUrl: false,
      showBioQrModal: false,
      qrDownloadTimer: null
    };
  },
  beforeUnmount() {
    if (this.qrDownloadTimer) {
      clearTimeout(this.qrDownloadTimer);
    }
  },
  computed: {
    displayName() {
      if (!this.user) return 'Loading...';
      const lang = this.$i18n.locale || 'en';
      const getName = (l) => {
        if (Array.isArray(this.user.name)) {
          const obj = this.user.name.find(n => n.key === l);
          return obj ? obj.value : '';
        }
        return typeof this.user.name === 'string' ? this.user.name : '';
      };
      return getName(lang) || getName('en') || getName('th') || 'Artist Name';
    },
    username() {
      if (!this.displayName || this.displayName === 'Loading...') return 'artist';
      return this.displayName.toLowerCase().replace(/\s+/g, '').substring(0, 15);
    },
    statusName() {
      if (!this.user || !this.user.status) return this.$i18n.locale === 'en' ? 'New Learner' : 'ผู้เรียนใหม่';
      const status = this.user.status;
      if (typeof status === 'string') return this.getStatusBadge(status).label;
      if (typeof status === 'object' && status.title && Array.isArray(status.title)) {
        const titleLang = status.title.find(t => t.key === (this.$i18n.locale || 'en'));
        if (titleLang) return this.getStatusBadge(titleLang.value).label;
        const titleEn = status.title.find(t => t.key === 'en');
        return this.getStatusBadge(titleEn ? titleEn.value : (status.title[0] ? status.title[0].value : 'Status')).label;
      }
      return this.$i18n.locale === 'en' ? 'Learner' : 'ผู้เรียน';
    },
    statusClass() {
      let statusStr = 'new student';
      if (this.user && this.user.status) {
        if (typeof this.user.status === 'string') statusStr = this.user.status;
        else if (typeof this.user.status === 'object' && this.user.status.title && Array.isArray(this.user.status.title)) {
          const titleEn = this.user.status.title.find(t => t.key === 'en');
          if (titleEn) statusStr = titleEn.value;
        }
      }
      const name = statusStr.toLowerCase();
      if (name.includes('new') || name.includes('ใหม่')) return 'status-new';
      if (name.includes('active')) return 'status-active';
      return 'status-default';
    },
    bio() {
      return this.user ? this.user.bio : '';
    },
    email() {
      return this.user && this.user.contact ? (this.user.contact.personalEmail || this.user.contact.studentEmail) : '';
    },
    telephone() {
      return this.user && this.user.contact ? this.user.contact.telephone : '';
    },
    joinedDate() {
      // Legacy/imported users may lack createdAt; the ObjectId still carries the real creation time.
      const id = this.user && String(this.user._id || '');
      const created = this.user && (this.user.createdAt || (/^[0-9a-f]{24}$/.test(id) && parseInt(id.slice(0, 8), 16) * 1000));
      if (created) {
        const date = new Date(created);
        const lang = this.$i18n ? this.$i18n.locale : 'en';
        return date.toLocaleDateString(lang === 'en' ? 'en-US' : 'th-TH', {
          year: 'numeric',
          month: 'long'
        });
      }
      return '-';
    },
    cohortBadgeLabel() {
      if (!this.user) return '';
      if (this.user.course && String(this.user.course).trim()) {
        return String(this.user.course).trim();
      }
      const studentId = String(this.user.studentId || '').trim();
      const match = studentId.match(/^(?:[A-Za-z]+[-_]?)?(6\d)/);
      if (match) {
        const cohortNum = Number(match[1]) - 63;
        if (cohortNum > 0) {
          return this.$i18n && this.$i18n.locale === 'en'
            ? `Cohort ${String(cohortNum).padStart(2, '0')}`
            : `รุ่นที่ ${String(cohortNum).padStart(2, '0')}`;
        }
      }
      return '';
    },
    shortBioUrl() {
      if (!this.user) return '';
      const slug = this.user.studentId || this.user._id;
      if (!slug) return '';
      const origin = typeof window !== 'undefined' && window.location ? window.location.origin : '';
      return `${origin}/u/${encodeURIComponent(String(slug))}`;
    }
  },
  methods: {
    async onCoverFileChange(event) {
      const file = event && event.target && event.target.files && event.target.files[0];
      if (!file) return;
      this.coverError = '';
      try {
        await readArtworkImage(file, this.$i18n ? this.$i18n.locale : 'th');
        this.$emit('upload-cover', file);
      } catch (err) {
        this.coverError = err && err.message ? err.message : 'Unable to read image.';
      } finally {
        if (event && event.target) event.target.value = '';
      }
    },
    async copyBioUrl() {
      if (!this.shortBioUrl) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(this.shortBioUrl);
        } else if (typeof document !== 'undefined') {
          const input = document.createElement('textarea');
          input.value = this.shortBioUrl;
          input.setAttribute('readonly', '');
          input.style.position = 'fixed';
          input.style.opacity = '0';
          document.body.appendChild(input);
          input.select();
          document.execCommand('copy');
          document.body.removeChild(input);
        }
        this.copiedBioUrl = true;
        setTimeout(() => {
          this.copiedBioUrl = false;
        }, 2500);
      } catch (_) {
        this.copiedBioUrl = false;
      }
    },
    handleQuickDownloadQr() {
      this.showBioQrModal = true;
      this.$nextTick(() => {
        if (!this.downloadBioQr()) {
          setTimeout(() => this.downloadBioQr(), 120);
        }
      });
      if (this.qrDownloadTimer) clearTimeout(this.qrDownloadTimer);
      this.qrDownloadTimer = setTimeout(() => {
        this.showBioQrModal = false;
      }, 1800);
    },
    downloadBioQr() {
      const box = this.$refs.bioQrContainer;
      if (!box) return false;
      const canvas = box.querySelector('canvas');
      const img = box.querySelector('img');
      const dataUrl = canvas ? canvas.toDataURL('image/png') : (img ? img.src : '');
      if (!dataUrl) return false;
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `artist-${(this.user && (this.user.studentId || this.user._id)) || 'profile'}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    },
    getAvatarColor(name) {
      const colors = ['#fec260', '#8c1515', '#10b981', '#ef4444', '#321fdb'];
      if (!name) return colors[0];
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      return colors[Math.abs(hash) % colors.length];
    }
  }
}
</script>

<style scoped>
/* Main Container & Card */
.profile-header-card {
  background: #ffffff;
  border-radius: 24px;
  border: 1px solid #f1f5f9;
  position: relative;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.shadow-premium {
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 10px 15px -3px rgba(0, 0, 0, 0.02);
}

/* Banner Design */
.header-banner {
  height: 240px;
  width: 100%;
  position: relative;
  overflow: hidden;
  background-color: #8c1515; /* Base color */
}

.banner-gradient {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #fec260 0%, #8c1515 100%);
  opacity: 0.9;
}

.banner-mesh {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-image: 
    radial-gradient(at 10% 20%, #fec260aa 0px, transparent 50%),
    radial-gradient(at 90% 10%, #8c1515aa 0px, transparent 50%),
    radial-gradient(at 50% 50%, #ffffff33 0px, transparent 50%);
  filter: blur(20px);
}

.banner-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: url('https://www.transparenttextures.com/patterns/carbon-fibre.png'); /* Subtle texture */
  opacity: 0.05;
}

/* Content Layout */
.header-content {
  position: relative;
  z-index: 2;
}

/* Avatar Section */
.avatar-outer-wrapper {
  margin-top: -85px; /* Significant overlap */
  position: relative;
}

.avatar-ring {
  padding: 6px;
  background: #ffffff;
  border-radius: 50%;
  display: inline-block;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1);
}

.avatar-main {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
  border: 4px solid #ffffff;
}

.avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.verified-icon-floating {
  position: absolute;
  bottom: 8px;
  right: 8px;
  width: 32px;
  height: 32px;
  background-color: #3b82f6;
  border-radius: 50%;
  border: 4px solid #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 3;
}

/* User Text Section */
.display-name {
  font-size: 1.85rem;
  color: #1e293b;
  letter-spacing: -0.01em;
}

.username-handle {
  font-size: 1rem;
}

.profile-bio {
  font-size: 0.95rem;
  line-height: 1.6;
  max-width: 800px;
  font-weight: 400;
}

/* Status Pill */
.status-pill-modern {
  display: inline-flex;
  align-items: center;
  padding: 4px 12px;
  border-radius: 50px;
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border: 1px solid transparent;
}

.status-new {
  background: #f0fdf4;
  color: #16a34a;
  border-color: #bbf7d0;
}

.status-active {
  background: #eff6ff;
  color: #2563eb;
  border-color: #dbeafe;
}

.status-pill-modern .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: currentColor;
  margin-right: 8px;
  box-shadow: 0 0 8px currentColor;
}

/* Actions Section */
.btn-edit-premium {
  background: linear-gradient(135deg, #8c1515 0%, #701111 100%);
  border: none;
  color: white;
  border-radius: 50px;
  transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.btn-edit-premium:hover {
  transform: translateY(-4px) scale(1.02);
  box-shadow: 0 10px 20px -5px rgba(140, 21, 21, 0.4);
  color: white;
}

.btn-nav-premium {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  border-radius: 50px;
  font-size: 0.85rem;
  transition: all 0.3s ease;
}

.btn-nav-premium:hover {
  background: #ffffff;
  border-color: #d4af37;
  color: #612721;
  transform: translateY(-2px);
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.btn-nav-submission-primary {
  background: linear-gradient(135deg, #8c1515 0%, #701111 100%);
  border: 1px solid #8c1515;
  color: #ffffff;
  font-size: 0.95rem;
  min-height: 44px;
  box-shadow: 0 6px 14px -4px rgba(140, 21, 21, 0.38);
}

.btn-nav-submission-primary:hover,
.btn-nav-submission-primary:focus {
  background: linear-gradient(135deg, #701111 0%, #590d0d 100%);
  border-color: #701111;
  color: #ffffff;
  transform: translateY(-2px);
  box-shadow: 0 10px 20px -5px rgba(140, 21, 21, 0.45);
}

.icon-pulse:hover {
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.2); }
  100% { transform: scale(1); }
}

/* Horizontal Divider */
.header-divider {
  height: 1px;
  width: 100%;
  background: linear-gradient(to right, transparent, #e2e8f0, transparent);
}

/* Meta Information Grid */
.meta-pill {
  display: flex;
  align-items: center;
  padding: 6px 14px;
  background: #f8fafc;
  border-radius: 12px;
  border: 1px solid #f1f5f9;
  transition: all 0.2s ease;
}

.meta-pill:hover {
  background: #ffffff;
  border-color: #e2e8f0;
  transform: translateY(-2px);
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.pill-icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  margin-right: 10px;
  width: 16px;
  height: 16px;
}

.pill-text {
  font-size: 0.85rem;
  color: #475569;
  font-weight: 600;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .header-banner {
    height: 140px;
  }
  .avatar-main {
    width: 120px;
    height: 120px;
  }
  .avatar-outer-wrapper {
    margin-top: -65px;
  }
  .display-name {
    font-size: 1.5rem;
  }
  .btn-edit-premium {
    width: 100%;
    margin-top: 1rem;
  }
  .status-pill-modern {
    margin-top: 0.5rem;
  }
}
@media (max-width: 767.98px) {
  .meta-pill {
    max-width: 100%;
    min-width: 0;
  }

  .pill-text {
    min-width: 0;
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  .btn-edit-premium {
    min-height: 44px;
    display: inline-flex !important;
    align-items: center;
    justify-content: center;
  }

  .header-quick-nav {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.5rem !important;
    width: 100%;
  }

  .btn-quick-nav {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 1 1 110px;
    max-width: 180px;
  }
}

@media (max-width: 575.98px) {
  .btn-edit-premium {
    width: 100%;
  }
}

.banner-cover-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 1;
}

.banner-cover-actions {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.btn-edit-cover {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.38);
  background: rgba(28, 25, 23, 0.72);
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  backdrop-filter: blur(4px);
  transition: background-color 0.2s ease;
}

.btn-edit-cover:hover {
  background: rgba(74, 29, 24, 0.92);
}

.cover-error-pill {
  background: #fee2e2;
  color: #991b1b;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 0.78rem;
  font-weight: 600;
}

.bio-share-card {
  background: #faf9f6;
  border: 1px solid rgba(168, 139, 56, 0.28);
}

.bio-share-title {
  color: #4a1d18;
  font-size: 0.9rem;
}

.bio-share-url {
  color: #57534e;
  font-size: 0.82rem;
  font-family: monospace;
}

.btn-bio-share {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid #4a1d18;
  background: #ffffff;
  color: #4a1d18;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-bio-share.btn-bio-qr {
  background: #4a1d18;
  color: #ffffff;
}

.qr-offscreen-renderer {
  position: fixed;
  left: -9999px;
  top: -9999px;
  width: 320px;
  height: 320px;
  opacity: 0;
  pointer-events: none;
}

.qr-download-modal :deep(.modal-dialog) {
  max-width: 310px !important;
  width: calc(100% - 2rem) !important;
  margin: 0.75rem auto !important;
}

.qr-download-modal :deep(.modal-content) {
  border: 1px solid rgba(226, 232, 240, 0.95);
  border-radius: 20px;
  background: #ffffff;
  box-shadow: 0 20px 45px rgba(15, 23, 42, 0.18);
  overflow: hidden;
}

.qr-download-modal :deep(.modal-body) {
  padding: 0;
}

.qr-download-feedback {
  padding: 1.35rem 1.25rem;
}

.qr-download-icon-ring {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: rgba(74, 29, 24, 0.08);
  color: #4a1d18;
  display: flex;
  align-items: center;
  justify-content: center;
}

.qr-status-close {
  position: absolute;
  top: 10px;
  right: 12px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
}
</style>
