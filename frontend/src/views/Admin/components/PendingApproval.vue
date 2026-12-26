<template>
    <CCard class="pending-card mb-4 mt-2">
        <CCardHeader class="bg-white border-0 pt-4 pb-2">
            <div class="d-flex justify-content-between align-items-center mb-2">
                <h4 class="card-title mb-0">{{ $i18n.locale === 'en' ? 'Pending Approval' : 'รอการอนุมัติ' }}</h4>
                <router-link to="/admin/artworks" class="view-all-link">{{ $i18n.locale === 'en' ? 'View All' : 'ดูทั้งหมด' }}</router-link>
            </div>
            <div class="pending-toolbar">
                <div class="pending-tabs" role="tablist" :aria-label="$i18n.locale === 'en' ? 'Filter pending artworks by type' : 'กรองผลงานรออนุมัติตามประเภท'">
                    <button
                        v-for="tab in sourceTabs"
                        :key="tab.key"
                        type="button"
                        role="tab"
                        :aria-selected="sourceTab === tab.key ? 'true' : 'false'"
                        :class="['pending-tab-btn', sourceTab === tab.key ? `is-active-${tab.key}` : '']"
                        @click="sourceTab = tab.key"
                    >
                        {{ tab.label }} ({{ tab.count }})
                    </button>
                </div>
                <select
                    v-model="sortBy"
                    class="pending-sort-select"
                    :aria-label="$i18n.locale === 'en' ? 'Sort pending artworks' : 'เรียงลำดับผลงานรออนุมัติ'"
                >
                    <option v-for="opt in sortOptions" :key="opt.key" :value="opt.key">{{ opt.label }}</option>
                </select>
            </div>
        </CCardHeader>
        <CCardBody class="pt-2">
            <div v-if="actionError" class="alert alert-danger" role="alert">
                {{ actionError }}
                <button type="button" class="btn btn-link p-0 ml-2" @click="actionError = ''">{{ $i18n.locale === 'en' ? 'Dismiss' : 'ปิดข้อความ' }}</button>
            </div>
            <div class="scrollable-list">
                <div v-if="!filteredPendingArtworks.length" class="text-center text-muted mt-4">
                    {{ $i18n.locale === 'en' ? 'No pending artworks.' : 'ไม่มีผลงานที่รออนุมัติ' }}
                </div>
                <div v-for="item in filteredPendingArtworks" :key="item._id" class="pending-item">
                    <div class="d-flex align-items-center flex-grow-1" style="min-width: 0;">
                        <img v-if="item.image" :src="item.image" class="image-placeholder" style="object-fit: cover;" alt="Artwork" />
                        <div v-else class="image-placeholder"></div>
                        <div class="ml-3" style="min-width: 0; flex: 1;">
                            <div class="item-title text-truncate">{{ getName($i18n.locale, item.title) || ($i18n.locale === 'en' ? 'Untitled' : 'ไม่มีชื่อ') }}</div>
                            <div class="item-subtitle text-truncate">{{ getName($i18n.locale, item.artist) || ($i18n.locale === 'en' ? 'Unknown Artist' : 'ไม่ระบุศิลปิน') }} &bull; {{ formatDate(item.createdAt) }}</div>
                            <div class="item-type-row">
                                <span :class="['source-pill-admin', isSubmission(item) ? 'is-submission' : 'is-independent']">
                                    {{ getSourceLabel(item) }}
                                </span>
                                <span v-if="codeParts(item)" class="code-inline">
                                    {{ codeParts(item).prefix }}<span v-if="codeParts(item).level" :class="['code-hl', isSubmission(item) ? 'is-submission' : 'is-independent']">{{ codeParts(item).level }}</span>{{ codeParts(item).suffix }}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="action-buttons d-flex align-items-center">
                        <CButton :aria-label="($i18n.locale === 'en' ? 'View artwork: ' : 'ดูผลงาน: ') + (getName($i18n.locale, item.title) || ($i18n.locale === 'en' ? 'Untitled' : 'ไม่มีชื่อ'))" @click="goToArtwork(item)" color="transparent" class="btn-icon p-1 text-info mr-1" v-c-tooltip="$i18n.locale === 'en' ? 'View Details' : 'ดูรายละเอียด'">
                            <CIcon name="cilMagnifyingGlass" size="lg" />
                        </CButton>
                        <CButton v-if="!readOnly" :aria-label="($i18n.locale === 'en' ? 'Approve artwork: ' : 'อนุมัติผลงาน: ') + (getName($i18n.locale, item.title) || ($i18n.locale === 'en' ? 'Untitled' : 'ไม่มีชื่อ'))" @click="handleApprove(item)" color="transparent" class="btn-icon p-1 text-success mr-1" v-c-tooltip="$i18n.locale === 'en' ? 'Approve' : 'อนุมัติ'">
                            <CIcon name="cil-check" size="lg" />
                        </CButton>
                        <CButton v-if="!readOnly" :aria-label="($i18n.locale === 'en' ? 'Reject artwork: ' : 'ปฏิเสธผลงาน: ') + (getName($i18n.locale, item.title) || ($i18n.locale === 'en' ? 'Untitled' : 'ไม่มีชื่อ'))" @click="handleReject(item)" color="transparent" class="btn-icon p-1 text-danger" v-c-tooltip="$i18n.locale === 'en' ? 'Reject' : 'ปฏิเสธ'">
                            <CIcon name="cil-x" size="lg" />
                        </CButton>
                    </div>
                </div>
            </div>
        </CCardBody>
    </CCard>
</template>

<script>
import { mapState } from 'vuex';
import moment from 'moment';
import {
    getArtworkCodeLevel,
    getArtworkCodeParts,
    isSubmissionArtwork,
    sortArtworksByOption
} from '@/utils/artworkPurchase';

export default {
    name: 'PendingApproval',
    props: {
        readOnly: { type: Boolean, default: false }
    },
    data() {
        return {
            actionError: '',
            sourceTab: 'all',
            sortBy: 'submission_first'
        };
    },
    computed: {
        ...mapState('dashboard', ['stats']),
        pendingArtworks() {
            return this.stats && this.stats.pendingArtworks ? this.stats.pendingArtworks : [];
        },
        submissionPending() {
            return this.pendingArtworks.filter(item => isSubmissionArtwork(item));
        },
        independentPending() {
            return this.pendingArtworks.filter(item => !isSubmissionArtwork(item));
        },
        sourceTabs() {
            const en = this.$i18n.locale === 'en';
            return [
                { key: 'all', label: en ? 'All' : 'ทั้งหมด', count: this.pendingArtworks.length },
                { key: 'submission', label: en ? 'Coursework' : 'งานเรียน', count: this.submissionPending.length },
                { key: 'independent', label: en ? 'Independent' : 'อิสระ', count: this.independentPending.length }
            ];
        },
        sortOptions() {
            const en = this.$i18n.locale === 'en';
            return [
                { key: 'submission_first', label: en ? 'Sort: Coursework first' : 'เรียง: งานเรียนก่อน' },
                { key: 'independent_first', label: en ? 'Sort: Independent first' : 'เรียง: งานอิสระก่อน' },
                { key: 'latest', label: en ? 'Sort: Newest' : 'เรียง: ล่าสุด' },
                { key: 'code', label: en ? 'Sort: Code' : 'เรียง: รหัสผลงาน' }
            ];
        },
        filteredPendingArtworks() {
            let list = this.pendingArtworks;
            if (this.sourceTab === 'submission') list = this.submissionPending;
            else if (this.sourceTab === 'independent') list = this.independentPending;
            return sortArtworksByOption(list, this.sortBy);
        }
    },
    methods: {
        isSubmission(item) {
            return isSubmissionArtwork(item);
        },
        codeParts(item) {
            return item && item.artworkCode ? getArtworkCodeParts(item.artworkCode) : null;
        },
        getSourceLabel(item) {
            const en = this.$i18n.locale === 'en';
            if (isSubmissionArtwork(item)) {
                const level = getArtworkCodeLevel(item);
                return en
                    ? `Submission${level ? ' #' + level : ''}`
                    : `งานเรียน${level ? ' รุ่น ' + level : ''}`;
            }
            return en ? 'Independent (00)' : 'ผลงานอิสระ (00)';
        },
        getName(lang, obj) {
            if (!obj) return '';
            const title = obj.title || obj.name || obj;
            if (Array.isArray(title)) {
                const found = title.find(t => t.key === lang);
                return found ? found.value : (title[0] ? title[0].value : '');
            }
            return typeof title === 'string' ? title : '';
        },
        formatDate(dateStr) {
            if (!dateStr) return '';
            return moment(dateStr).fromNow();
        },
        goToArtwork(item) {
            const title = this.getName('en', item.title) || this.getName('th', item.title) || '';
            this.$router.push({ path: '/admin/artworks', query: { search: title } });
        },
        async handleApprove(artwork) {
            const confirmMsg = this.$i18n.locale === 'en'
                ? `Are you sure you want to approve "${this.getName('en', artwork.title) || this.getName('th', artwork.title)}"?`
                : `คุณแน่ใจหรือไม่ว่าต้องการอนุมัติผลงาน "${this.getName('th', artwork.title) || this.getName('en', artwork.title)}"?`;
            if (!confirm(confirmMsg)) return;
            this.actionError = '';

            try {
                this.$store.commit("dialog/loading", true);
                let statuses = this.$store.getters['setting/status/item'] || [];
                if (statuses.length === 0) {
                    await this.$store.dispatch('setting/status/get');
                    statuses = this.$store.getters['setting/status/item'] || [];
                }
                const approvedStatus = statuses.find(s => s.code === 'APPROVED') || statuses.find(s => {
                    const enVal = (s.title && s.title.find(t => t.key === 'en')?.value) || '';
                    return enVal.toLowerCase() === 'approved';
                });
                
                if (!approvedStatus) {
                    throw new Error("Approved status not found");
                }

                await this.$store.dispatch('artwork/update', {
                    _id: artwork._id,
                    status: {
                        ...artwork.status,
                        approval: approvedStatus._id
                    }
                });

                // Refresh dashboard stats
                await this.$store.dispatch('dashboard/getStats');
                
                this.$store.commit('dialog/showToast', {
                    title: this.$i18n.locale === 'en' ? 'Success' : 'สำเร็จ',
                    message: this.$i18n.locale === 'en' ? 'Artwork approved successfully.' : 'อนุมัติผลงานศิลปะเรียบร้อยแล้ว',
                    variant: 'success'
                });
            } catch (err) {
                this.actionError = this.getName(this.$i18n.locale, err && err.response && err.response.data && err.response.data.message) ||
                    (this.$i18n.locale === 'en' ? 'Unable to approve artwork. Please try again.' : 'ไม่สามารถอนุมัติผลงานได้ กรุณาลองใหม่');
            } finally {
                this.$store.commit("dialog/loading", false);
            }
        },
        async handleReject(artwork) {
            const confirmMsg = this.$i18n.locale === 'en'
                ? `Are you sure you want to reject "${this.getName('en', artwork.title) || this.getName('th', artwork.title)}"?`
                : `คุณแน่ใจหรือไม่ว่าต้องการปฏิเสธผลงาน "${this.getName('th', artwork.title) || this.getName('en', artwork.title)}"?`;
            if (!confirm(confirmMsg)) return;
            this.actionError = '';

            try {
                this.$store.commit("dialog/loading", true);
                let statuses = this.$store.getters['setting/status/item'] || [];
                if (statuses.length === 0) {
                    await this.$store.dispatch('setting/status/get');
                    statuses = this.$store.getters['setting/status/item'] || [];
                }
                const rejectedStatus = statuses.find(s => s.code === 'REJECTED') || statuses.find(s => {
                    const enVal = (s.title && s.title.find(t => t.key === 'en')?.value) || '';
                    return enVal.toLowerCase() === 'rejected';
                });
                
                if (!rejectedStatus) {
                    throw new Error("Rejected status not found");
                }

                await this.$store.dispatch('artwork/update', {
                    _id: artwork._id,
                    status: {
                        ...artwork.status,
                        approval: rejectedStatus._id
                    }
                });

                // Refresh dashboard stats
                await this.$store.dispatch('dashboard/getStats');

                this.$store.commit('dialog/showToast', {
                    title: this.$i18n.locale === 'en' ? 'Success' : 'สำเร็จ',
                    message: this.$i18n.locale === 'en' ? 'Artwork rejected successfully.' : 'ปฏิเสธผลงานศิลปะเรียบร้อยแล้ว',
                    variant: 'success'
                });
            } catch (err) {
                this.actionError = this.getName(this.$i18n.locale, err && err.response && err.response.data && err.response.data.message) ||
                    (this.$i18n.locale === 'en' ? 'Unable to reject artwork. Please try again.' : 'ไม่สามารถปฏิเสธผลงานได้ กรุณาลองใหม่');
            } finally {
                this.$store.commit("dialog/loading", false);
            }
        }
    }
}
</script>

<style scoped>
.pending-card {
    border-radius: 12px;
    border: 1px solid #eef0f3;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.02);
    height: 100%;
    margin-bottom: 1rem;
}

.card-title {
    font-weight: 700;
    color: #172b4d;
    font-size: 1.35rem;
}

.view-all-link {
    color: #eb6161;
    font-weight: 600;
    font-size: 0.95rem;
    text-decoration: none;
}

.view-all-link:hover {
    text-decoration: underline;
}


.pending-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding-bottom: 10px;
    border-bottom: 1px solid #f1f3f5;
}

.pending-tabs {
    display: inline-flex;
    background: #f4f5f7;
    padding: 3px;
    border-radius: 8px;
    gap: 2px;
}

.pending-tab-btn {
    border: none;
    background: transparent;
    padding: 4px 9px;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
    color: #5c687a;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.15s ease, color 0.15s ease;
}

.pending-tab-btn.is-active-all {
    background: #ffffff;
    color: #172b4d;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.pending-tab-btn.is-active-submission {
    background: #fbf7ec;
    color: #8a6412;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.pending-tab-btn.is-active-independent {
    background: #eff6ff;
    color: #1d4ed8;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.pending-sort-select {
    height: 30px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    background: #f8f9fa;
    color: #44546d;
    font-size: 0.76rem;
    font-weight: 600;
    padding: 0 8px;
    cursor: pointer;
}

.scrollable-list {
    max-height: 400px;
    overflow-y: auto;
}

/* Using simple text arrows for scroll arrows, but styling track is enough usually */

.pending-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0.8rem 0.9rem;
    margin-bottom: 0.65rem;
    background-color: #f8f9fa;
    border-radius: 12px;
    transition: all 0.2s ease;
}

.pending-item:last-child {
    margin-bottom: 0;
}

.pending-item:hover {
    background-color: #f1f3f5;
}

.image-placeholder {
    width: 48px;
    height: 48px;
    background-color: #e2e4e8;
    border-radius: 10px;
    flex-shrink: 0;
}

.item-title {
    font-weight: 700;
    color: #172b4d;
    font-size: 1.05rem;
    margin-bottom: 0.15rem;
}

.item-subtitle {
    color: #8c98a9;
    font-size: 0.82rem;
    font-weight: 500;
}

.item-type-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
}

.source-pill-admin {
    display: inline-flex;
    align-items: center;
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 0.72rem;
    font-weight: 700;
}

.source-pill-admin.is-submission {
    background: #fbf7ec;
    color: #8a6412;
    border: 1px solid rgba(168, 139, 56, 0.35);
}

.source-pill-admin.is-independent {
    background: #eff6ff;
    color: #1d4ed8;
    border: 1px solid #bfdbfe;
}

.code-inline {
    font-size: 0.74rem;
    color: #64748b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.code-hl {
    font-weight: 800;
    padding: 0 3px;
    border-radius: 3px;
}

.code-hl.is-submission {
    background: #fef3c7;
    color: #92400e;
}

.code-hl.is-independent {
    background: #dbeafe;
    color: #1e40af;
}

.action-buttons {
    display: flex;
    align-items: center;
    flex-shrink: 0;
}

.btn-icon {
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
}

.btn-icon:hover {
    background-color: rgba(0, 0, 0, 0.05);
}

.text-success {
    color: #2e8b57 !important;
    /* using a slightly deeper green */
}

.text-danger {
    color: #dc3545 !important;
}
</style>
