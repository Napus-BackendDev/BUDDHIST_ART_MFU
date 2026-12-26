<template>
  <div class="artist-submissions-list mt-2">
    <p v-if="loading" role="status">{{ $i18n.locale === 'en' ? 'Loading submissions...' : 'กำลังโหลดรายการส่งงาน...' }}</p>
    <div v-else-if="loadError" role="alert" class="alert alert-warning">
      <p>{{ loadMessage }}</p>
      <button type="button" class="btn btn-warning" :disabled="retryNow < retryAt" @click="fetchSubmissions">{{ $i18n.locale === 'en' ? 'Try again' : 'ลองใหม่' }}</button>
    </div>
    <div v-else-if="displayedSubmissions && displayedSubmissions.length > 0">
      <div 
        v-for="(item, index) in displayedSubmissions" 
        :key="item._id" 
        class="submission-bar-item mb-3 animate-up"
        :style="{ animationDelay: (index * 0.05) + 's' }"
        @click="handleView(item)"
      >
        <div class="submission-bar-content shadow-premium-sm rounded-xl bg-white border-0 overflow-hidden d-flex align-items-center">
          <!-- Left accent strip -->
          <div class="status-accent" :class="getStatusClass(item)"></div>
          
          <div class="submission-row-inner p-3 px-md-4 w-100 d-flex align-items-center justify-content-between flex-wrap">
            <!-- Left Info Side -->
            <div class="submission-main d-flex align-items-center flex-grow-1 mr-md-4 py-2">
              <div class="icon-container-minimal mr-3 d-none d-sm-flex" :class="getStatusClass(item)">
                <CIcon :name="getStatusIcon(item)" size="lg" />
              </div>
              <div class="title-details">
                <h5 class="mb-1 font-weight-bold text-dark-premium submission-title-text">{{ getName($i18n.locale, item) }}</h5>
                <div class="d-flex align-items-center flex-wrap submission-meta-list">
                  <div class="meta-item-minimal mr-3">
                    <CIcon name="cil-calendar" class="mr-1 opacity-6" size="sm" />
                    <span>{{ $i18n.locale === 'en' ? 'Due' : 'กำหนดส่ง' }}: {{ formatDate(item.create.endAt) }}</span>
                  </div>
                  <div class="meta-item-minimal mr-3">
                    <CIcon name="cil-description" class="mr-1 opacity-6" size="sm" />
                    <span class="font-weight-bold">{{ getAssignmentCount(item) }}</span>
                    <span class="ml-1">{{ $i18n.locale === 'en' ? 'Assignments' : 'งานที่มอบหมาย' }}</span>
                  </div>
                  <div v-if="getReviewCounts(item).total > 0" class="d-flex flex-wrap align-items-center" style="gap: 6px;">
                    <span v-if="getReviewCounts(item).approved > 0" class="badge badge-success px-2 py-1">
                      {{ $i18n.locale === 'en' ? `Approved ${getReviewCounts(item).approved}` : `ผ่าน ${getReviewCounts(item).approved}` }}
                    </span>
                    <span v-if="getReviewCounts(item).pending > 0" class="badge badge-warning px-2 py-1">
                      {{ $i18n.locale === 'en' ? `Pending ${getReviewCounts(item).pending}` : `รอตรวจ ${getReviewCounts(item).pending}` }}
                    </span>
                    <span v-if="getReviewCounts(item).rejected > 0" class="badge badge-danger px-2 py-1">
                      {{ $i18n.locale === 'en' ? `Revision ${getReviewCounts(item).rejected}` : `แก้ไข ${getReviewCounts(item).rejected}` }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right Status/Progress Side -->
            <div class="submission-meta-actions d-flex align-items-center py-2 flex-wrap ml-auto">
              <!-- Progress Indicator -->
              <div class="progress-wrapper-minimal mr-md-5 mr-3 d-none d-lg-block" style="width: 140px;">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="text-muted-xs font-weight-bold uppercase">{{ $i18n.locale === 'en' ? 'Progress' : 'ความคืบหน้า' }}</span>
                  <span class="font-weight-bold text-dark-premium small">{{ calculateProgress(item) }}%</span>
                </div>
                <CProgress 
                  :value="calculateProgress(item)" 
                  :color="getProgressColor(calculateProgress(item))" 
                  height="5px" 
                  class="progress-minimal-bar" 
                />
              </div>

              <!-- Status Pill -->
              <div class="status-container-minimal mr-md-4 mr-2">
                <div :class="['status-pill-flat', getStatusClass(item)]">
                  <div class="status-dot mr-2"></div>
                  {{ getStatusLabel(item, $i18n.locale) }}
                </div>
              </div>

              <!-- Action Link -->
              <div class="action-container-minimal ml-md-2">
                <button type="button" class="btn-circle-action shadow-sm" :aria-label="($i18n.locale === 'en' ? 'Open submission: ' : 'เปิดการส่งงาน: ') + getName($i18n.locale, item)" @click.stop="handleView(item)">
                  <CIcon name="cil-chevron-right" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="empty-state-list-modern text-center py-5 rounded-xl">
      <div class="empty-art mb-4">
        <div class="empty-icon-ring">
          <CIcon name="cil-list" size="2xl" class="text-muted-light" />
        </div>
      </div>
      <h5 class="font-weight-bold text-dark-premium mb-2">{{ $i18n.locale === 'en' ? 'No Active Submissions' : 'ไม่มีรอบส่งงานที่เปิดอยู่ในขณะนี้' }}</h5>
      <p class="text-muted small mx-auto" style="max-width: 320px;">
        {{ $i18n.locale === 'en' ? 'Closed rounds are not shown. View all your artworks on your Bio page.' : 'ไม่แสดงรอบที่ปิดแล้ว ดูผลงานทั้งหมดของคุณได้ที่หน้า Bio' }}
      </p>
    </div>
  </div>
</template>

<script>
import moment from 'moment'
import { mapGetters } from 'vuex'
import { retryAtFromHeaders } from '@/utils/rateLimit'

export default {
    name: 'ArtistSubmissions',
    emits: ['view-detail'],
    data() {
        return { loading: false, loadError: '', retryAt: 0, retryNow: 0, retryTimer: null }
    },
    computed: {
        loadMessage() {
            if (this.loadError === 'rate') return this.$i18n.locale === 'en' ? 'Too many requests. Please wait before retrying.' : 'มีคำขอถี่เกินกำหนด กรุณารอก่อนลองใหม่';
            return this.$i18n.locale === 'en' ? 'Unable to load submissions. Please try again.' : 'โหลดรายการส่งงานไม่สำเร็จ กรุณาลองใหม่';
        },
        ...mapGetters({
            submissions: 'submission/submissions',
            userId: 'auth/userId'
        }),
        displayedSubmissions() {
            const list = Array.isArray(this.submissions) ? this.submissions : [];
            // Server returns only rounds assigned to this artist's cohort; show open rounds + closed ones the artist really submitted to
            return list.filter(sub => !this.isSubmissionClosed(sub) || this.hasMySubmittedWork(sub));
        }
    },
    created() {
        this.fetchSubmissions();
    },
    beforeUnmount() {
        clearTimeout(this.retryTimer);
    },
    methods: {
        async fetchSubmissions() {
            if (this.loading || Date.now() < this.retryAt) return;
            this.loading = true;
            try {
                await this.$store.dispatch('submission/get', { artist: this.userId });
                this.loadError = '';
            } catch (error) {
                this.loadError = error.response?.status === 429 ? 'rate' : 'load';
                if (this.loadError === 'rate') {
                    this.retryAt = retryAtFromHeaders(error.response.headers);
                    this.retryNow = Date.now();
                    clearTimeout(this.retryTimer);
                    this.retryTimer = setTimeout(() => { this.retryNow = Date.now(); }, Math.max(0, this.retryAt - Date.now()));
                }
            } finally { this.loading = false; }
        },
        handleView(item) {
            if (this.$route?.name === 'ArtistSubmissions') {
                this.$router.push({ name: 'ArtistSubmissionsDetail', params: { id: item._id } });
            } else this.$emit('view-detail', item._id);
        },
        formatDate(date) {
            if (!date) return 'N/A';
            return moment(date).format('DD/MM/YYYY')
        },
        getProgressColor(progress) {
            if (progress === 100) return 'success'
            if (progress > 70) return 'info'
            if (progress > 30) return 'warning'
            return 'danger'
        },
        getName(lang, item) {
            if (!item || !item.title) return 'N/A';
            if (typeof item.title === 'string') return item.title;
            if (Array.isArray(item.title)) {
                const nameObj = item.title.find(n => n.key === lang);
                return nameObj ? nameObj.value : (item.title[0] ? item.title[0].value : 'N/A');
            }
            return 'N/A';
        },
        getAssignmentCount(item) {
            return item.assignments ? item.assignments.length : 0;
        },
        calculateProgress(item) {
            if (!item.assignments || item.assignments.length === 0) return 0;
            
            const totalAssignments = item.assignments.length;
            let submittedAssignmentsCount = 0;
            const currentUserId = this.userId;

            item.assignments.forEach(assign => {
                // เช็คว่าในหัวข้อนี มีรูปทีเป็นของเรา (owner) ส่งไปแล้วอย่างน้อย 1 รูปหรือไม่
                const hasMyWork = assign.artworks && assign.artworks.some(art => {
                    const ownerId = art.owner?._id || art.owner;
                    return String(ownerId) === String(currentUserId);
                });

                if (hasMyWork) {
                    submittedAssignmentsCount++;
                }
            });

            return Math.round((submittedAssignmentsCount / totalAssignments) * 100);
        },
        hasMySubmittedWork(item) {
            if (!item || !Array.isArray(item.assignments)) return false;
            return item.assignments.some(assign => (assign.artworks || []).some(art => {
                const ownerId = art.owner?._id || art.owner;
                return ownerId && String(ownerId) === String(this.userId);
            }));
        },
        isSubmissionClosed(item) {
            if (!item || !item.create || !item.create.endAt) return false;
            const now = moment();
            const mainClosed = moment(item.create.endAt).isBefore(now);
            const hasOpenAssignment = Array.isArray(item.assignments) && item.assignments.some(assign => {
                const endAt = assign && assign.create && assign.create.endAt;
                return endAt && moment(endAt).isAfter(now);
            });
            return mainClosed && !hasOpenAssignment;
        },
        getReviewCounts(item) {
            const counts = { approved: 0, pending: 0, rejected: 0, total: 0 };
            if (!item || !Array.isArray(item.assignments)) return counts;
            item.assignments.forEach(assign => {
                (assign.artworks || []).forEach(art => {
                    const ownerId = art.owner && (art.owner._id || art.owner);
                    if (this.userId && String(ownerId) !== String(this.userId)) return;
                    const statusObj = (art.status && art.status.approval) ? art.status.approval : art.status;
                    const raw = this.getName('en', { title: statusObj && (statusObj.title || statusObj.name) }) || (typeof statusObj === 'string' ? statusObj : '');
                    const lower = String(raw || '').toLowerCase();
                    if (lower.includes('approved') || lower.includes('pass')) counts.approved += 1;
                    else if (lower.includes('reject')) counts.rejected += 1;
                    else counts.pending += 1;
                    counts.total += 1;
                });
            });
            return counts;
        },
        getStatusLabel(item, lang = 'en') {
            if (!item.create || !item.create.startAt || !item.create.endAt) return lang === 'en' ? 'N/A' : 'ไม่มีข้อมูล';
            const now = moment();
            const start = moment(item.create.startAt);
            const end = moment(item.create.endAt);

            if (now.isBefore(start)) return lang === 'en' ? 'Upcoming' : 'เร็วๆนี้';
            if (now.isBetween(start, end)) return lang === 'en' ? 'Open' : 'เปิดรับ';
            return lang === 'en' ? 'Closed' : 'ปิดแล้ว';
        },
        getStatusClass(item) {
            const status = this.getStatusLabel(item, 'en').toLowerCase().replace('/', '');
            return `status-${status}`;
        },
        getStatusIcon(item) {
            const status = this.getStatusLabel(item, 'en');
            if (status === 'Open') return 'cilLockUnlocked';
            if (status === 'Closed') return 'cilLockLocked';
            return 'cilHistory';
        }
    }
}
</script>

<style scoped>
.artist-submissions-list {
    perspective: 1000px;
}

.submission-bar-item {
    cursor: pointer;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.submission-bar-item:hover {
    transform: translateX(8px);
}

.submission-bar-content {
    position: relative;
    border: 1px solid #f1f5f9;
    min-height: 80px;
}

.submission-bar-item:hover .submission-bar-content {
    border-color: #e2e8f0;
    box-shadow: 0 12px 20px -10px rgba(0, 0, 0, 0.08) !important;
}

.status-accent {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 6px;
    background: #e2e8f0;
}

.status-accent.status-open { background: #10b981; }
.status-accent.status-closed { background: #ef4444; }
.status-accent.status-upcoming { background: #f59e0b; }

.icon-container-minimal {
    width: 46px;
    height: 46px;
    border-radius: 12px;
    align-items: center;
    justify-content: center;
    background: #f8fafc;
    color: #94a3b8;
    transition: all 0.3s ease;
}

.icon-container-minimal.status-open { background: #ecfdf5; color: #10b981; }
.icon-container-minimal.status-closed { background: #fef2f2; color: #ef4444; }
.icon-container-minimal.status-upcoming { background: #fffbeb; color: #f59e0b; }

.text-dark-premium { color: #1e293b; }

.meta-item-minimal {
    font-size: 0.75rem;
    color: #64748b;
    font-weight: 500;
}

.opacity-6 { opacity: 0.6; }

.text-muted-xs {
    font-size: 0.65rem;
    color: #94a3b8;
    letter-spacing: 0.05em;
}

.progress-minimal-bar {
    border-radius: 4px;
    background-color: #f1f5f9;
}

.status-pill-flat {
    padding: 6px 14px;
    border-radius: 30px;
    font-size: 0.75rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    background: #f8fafc;
    color: #64748b;
}

.status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

.status-pill-flat.status-open { background: #d1fae5; color: #065f46; }
.status-pill-flat.status-closed { background: #fee2e2; color: #991b1b; }
.status-pill-flat.status-upcoming { background: #fef3c7; color: #92400e; }

.btn-circle-action {
    border: 0;
    padding: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: white;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #cbd5e1;
    transition: all 0.3s ease;
}

.submission-bar-item:hover .btn-circle-action,
.btn-circle-action:focus-visible {
    background: #8b5cf6;
    color: white;
    transform: scale(1.1);
}

.btn-circle-action:focus-visible { outline: 2px solid #8b633b; outline-offset: 3px; }

.empty-state-list-modern {
    background: #fcfcfc;
    border: 2px dashed #f1f5f9;
}

.empty-icon-ring {
    width: 70px;
    height: 70px;
    border-radius: 50%;
    border: 4px solid #f8fafc;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
}

.animate-up {
    animation: fadeInUp 0.4s ease-out both;
}

@keyframes fadeInUp {
    from { opacity: 0; transform: translateY(15px); }
    to { opacity: 1; transform: translateY(0); }
}

.shadow-premium-sm {
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03) !important;
}

.uppercase { text-transform: uppercase; }

.rounded-xl {
    border-radius: 20px !important;
}
.submission-main {
  min-width: 0;
  flex: 1 1 240px;
}

.title-details {
  min-width: 0;
  flex: 1;
}

.submission-title-text {
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.35;
}

@media (min-width: 768px) {
  .submission-title-text {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

@media (max-width: 767.98px) {
  .submission-bar-content:hover {
    transform: none !important;
  }

  .submission-row-inner {
    gap: 0.5rem;
  }

  .submission-main {
    flex: 1 1 100%;
    padding-bottom: 0.25rem !important;
  }

  .submission-title-text {
    font-size: 1rem;
    white-space: normal;
  }

  .submission-meta-list {
    gap: 0.35rem 0.75rem;
  }

  .submission-meta-actions {
    width: 100%;
    margin-left: 0 !important;
    padding-top: 0.65rem !important;
    border-top: 1px solid #f1f5f9;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .btn-circle-action {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
  }
}
</style>
