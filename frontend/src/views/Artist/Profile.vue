<template>
  <div v-if="form && !profileLoading && !profileLoadError" class="profile-view-bg min-vh-100 pt-5 pb-4">
    <CContainer class="profile-container-wide">
    <ArtistProfileHeader 
      :user="user" 
      :isPublic="isPublic" 
      :uploading-cover="uploadingCover"
      @edit="isEditing = true" 
      @upload-cover="handleUploadCover"
      @navigate="handleNavigate"
    />

    <PostTermSaleNotice v-if="!isPublic" />
 
      <transition name="fade" mode="out-in">
        
        <div v-if="activeView === 'portfolio'" key="portfolio">
          <!-- Artwork Portfolio Section -->
          <CCard class="profile-portfolio-card mt-4 border-0 shadow-premium rounded-xl overflow-hidden">
            <CCardHeader class="portfolio-header bg-white border-0 pt-5 px-4 px-md-5 d-flex justify-content-between align-items-end flex-wrap">
              <div class="header-title-group mb-3 mb-md-0">
                <h3 class="mb-1 font-weight-bold text-dark portfolio-title">{{ portfolioHeading }}</h3>
                <p class="text-muted mb-0 portfolio-subtitle">{{ portfolioDescription }}</p>
              </div>
              <div v-if="!isPublic" class="header-actions-group">
                <CButton color="primary" shape="pill" class="px-4 py-2 font-weight-bold shadow-sm btn-add-artwork" @click="handleAddNewArtwork">
                  <CIcon name="cil-plus" class="mr-2" /> {{ $i18n.locale === 'en' ? 'Add New Artwork' : 'เพิ่มผลงานศิลปะใหม่' }}
                </CButton>
              </div>
            </CCardHeader>
            
            <CCardBody class="p-4 p-md-5">
              <div class="portfolio-grid-container">
                <ArtworkCard 
                  :artworks="paginatedArtworks" 
                  :isPublic="isPublic"
                  @edit="handleEditArtwork"
                  @delete="handleDeleteArtwork"
                />
              </div>

              <!-- Portfolio Pagination -->
              <div v-if="totalArtworksPages > 1" class="d-flex justify-content-center mt-5 mb-2">
                <CPagination
                  :active-page.sync="activePage"
                  :pages="totalArtworksPages"
                  align="center"
                  class="premium-pagination"
                />
              </div>
            </CCardBody>
          </CCard>
      
        </div>

        <div v-else-if="activeView === 'submissions'" key="submissions" class="mt-4">
          <ArtistSubmissions @view-detail="handleViewDetail" />
        </div>

        <div v-else-if="activeView === 'submission-detail'" key="submission-detail" class="mt-4">
          <ArtistSubmissionsDetail 
            :id="selectedSubmissionId" 
            @back="activeView = 'submissions'" 
          />
        </div>

        <div v-else-if="activeView === 'orders'" key="orders" class="mt-4">
          <CCard class="border-0 shadow-premium rounded-xl overflow-hidden">
            <CCardHeader class="bg-white border-0 pt-5 px-4 px-md-5 d-flex justify-content-between align-items-center flex-wrap">
              <div class="header-title-group mb-3 mb-md-0">
                <h3 class="mb-1 font-weight-bold text-dark portfolio-title">{{ $i18n.locale === 'en' ? 'My Order History' : 'ประวัติคำสั่งซื้อของฉัน' }}</h3>
                <p class="text-muted mb-0 portfolio-subtitle">{{ $i18n.locale === 'en' ? 'Track your past purchases and collection expansion.' : 'ติดตามการสั่งซื้อและการขยายคอลเลกชันของคุณ' }}</p>
              </div>
              <div class="search-box">
                <CInput 
                  v-model="orderSearch"
                  :aria-label="$i18n.locale === 'en' ? 'Search orders' : 'ค้นหาคำสั่งซื้อ'"
                  :placeholder="$i18n.locale === 'en' ? 'Search orders...' : 'ค้นหาคำสั่งซื้อ...'" 
                  class="custom-search-input mb-0"
                >
                  <template #prepend-content><CIcon name="cilMagnifyingGlass"/></template>
                </CInput>
              </div>
            </CCardHeader>

            <CCardBody class="p-0">
              <div class="table-responsive">
              <CDataTable
                :items="filteredOrders"
                :fields="[
                  { key: 'orderIdDisplay', label: $i18n.locale === 'en' ? 'Order ID' : 'รหัสคำสั่งซื้อ' },
                  { key: 'dateDisplay', label: $i18n.locale === 'en' ? 'Date' : 'วันที่' },
                  { key: 'totalAmount', label: $i18n.locale === 'en' ? 'Total' : 'ยอดรวม' },
                  { key: 'statusName', label: $i18n.locale === 'en' ? 'Status' : 'สถานะ' },
                  { key: 'timeLeft', label: $i18n.locale === 'en' ? 'Time Left' : 'เวลาที่เหลือ' },
                  { key: 'action', label: '', _style: 'width:1%', sorter: false, filter: false }
                ]"
                :items-per-page="10"
                :active-page="orderActivePage"
                hover
                class="custom-table mb-0"
              >
                <template #orderIdDisplay="{item}">
                  <td class="align-middle py-3 px-4">
                    <div class="d-flex align-items-center">
                      <div class="artwork-thumb mr-3 shadow-sm rounded overflow-hidden" style="width: 45px; height: 45px; background-color: #f8fafc; min-width: 45px;">
                        <img v-if="item.artwork && item.artwork[0]" :src="item.artwork[0].image" class="w-100 h-100 object-fit-cover" />
                        <CIcon v-else name="cil-image" class="text-muted m-2" />
                      </div>
                      <div>
                        <div class="font-weight-bold text-dark mb-0 line1" style="max-width: 200px;">
                          {{ item.artwork && item.artwork[0] ? getName($i18n.locale, item.artwork[0]) : '#' + item.orderIdDisplay }}
                        </div>
                        <div v-if="item.artwork && item.artwork.length" class="small text-muted">{{ item.orderIdDisplay }}</div>
                        <div class="small text-muted d-flex align-items-center">
                          <span v-if="item.artwork && item.artwork.length > 0">
                            {{ $i18n.locale === 'en' ? 'by' : 'โดย' }} {{ getOrderArtists(item) }}
                          </span>
                        </div>
                        <div v-if="item.artwork && item.artwork.length > 1" class="small text-info font-weight-bold mt-1">
                          +{{ item.artwork.length - 1 }} {{ $i18n.locale === 'en' ? 'more item(s)' : 'รายการเพิ่มเติม' }}
                        </div>
                      </div>
                    </div>
                  </td>
                </template>
                <template #dateDisplay="{item}">
                  <td class="align-middle text-muted px-4">{{ item.dateDisplay }}</td>
                </template>
                <template #totalAmount="{item}">
                  <td class="align-middle font-weight-bold text-primary px-4">฿{{ item.totalAmount.toLocaleString() }}</td>
                </template>
                <template #statusName="{item}">
                  <td class="align-middle px-4">
                    <div :class="['status-badge', getStatusBadge(item.statusName).class]">
                      <CIcon :name="getStatusBadge(item.statusName).icon" class="status-icon mr-1" />
                      {{ item.statusName }}
                    </div>
                  </td>
                </template>
                <template #timeLeft="{item}">
                  <td class="align-middle px-4">
                    <span :class="item.timeLeftDisplay === 'Expired' || item.timeLeftDisplay === 'หมดเวลา' ? 'text-danger font-weight-bold' : 'text-primary font-family-mono'">
                      {{ item.timeLeftDisplay }}
                    </span>
                  </td>
                </template>
                <template #action="{item}">
                  <td class="align-middle text-right px-4 order-action-cell">
                    <!-- If not paid (no slip image) -->
                    <button 
                      type="button"
                      v-if="!item.image && (item.statusName === 'Pending Payment' || item.statusName === 'รอชำระเงิน')"
                      class="btn-quick-pay mr-2" 
                      v-c-tooltip="$i18n.locale === 'en' ? 'Upload Slip to Pay' : 'ชำระเงิน / ส่งหลักฐานการโอนเงิน'"
                      @click="triggerOrderSlipUpload(item)"
                    >
                      <CIcon name="cil-cloud-upload" class="mr-1" />
                      {{ $i18n.locale === 'en' ? 'Pay' : 'ชำระเงิน' }}
                    </button>
                    <button
                      type="button"
                      v-if="!item.image && (item.statusName === 'Pending Payment' || item.statusName === 'รอชำระเงิน')"
                      class="btn btn-sm btn-outline-danger mr-2"
                      :disabled="cancellingOrder"
                      @click="cancelOwnOrder(item, refreshOrdersAfterCancel)"
                    >
                      {{ $i18n.locale === 'en' ? 'Cancel order' : 'ยกเลิกคำสั่งซื้อ' }}
                    </button>

                    <!-- Paid documents -->
                    <template v-else-if="!['Rejected', 'Cancelled', 'ยกเลิก', 'ไม่อนุมัติ'].includes(item.statusName)">
                      <!-- Receipt (Slip) -->
                      <button 
                        type="button"
                        :aria-label="$i18n.locale === 'en' ? 'Receipt (Slip)' : 'ใบเสร็จ (หลักฐานการโอนเงิน)'"
                        class="action-btn-doc icon-receipt mr-1" 
                        v-c-tooltip="$i18n.locale === 'en' ? 'Receipt (Slip)' : 'ใบเสร็จ (หลักฐานการโอนเงิน)'"
                        @click="downloadReceipt(item)"
                      >
                        <CIcon name="cil-file" size="sm" />
                      </button>

                      <!-- Invoice -->
                      <button 
                        type="button"
                        :aria-label="$i18n.locale === 'en' ? 'Download Invoice' : 'ดาวน์โหลดใบยืนยันการจอง'"
                        class="action-btn-doc icon-invoice mr-1" 
                        v-c-tooltip="$i18n.locale === 'en' ? 'Download Invoice' : 'ดาวน์โหลดใบยืนยันการจอง'"
                        @click="downloadInvoice(item)"
                      >
                        <CIcon name="cil-cloud-download" size="sm" />
                      </button>

                      <!-- Certificate (Only if Approved) -->
                      <button 
                        type="button"
                        :aria-label="!isApprovedOrder(item) ? ($i18n.locale === 'en' ? 'Locked: Order not approved yet' : 'ล็อก: ยังไม่อนุมัติคำสั่งซื้อ') : ($i18n.locale === 'en' ? 'Download Certificate' : 'ดาวน์โหลดใบรับรองผลงาน')"
                        class="action-btn-doc icon-cert mr-1" 
                        v-c-tooltip="!isApprovedOrder(item) ? ($i18n.locale === 'en' ? 'Locked: Order not approved yet' : 'ล็อก: ยังไม่อนุมัติคำสั่งซื้อ') : ($i18n.locale === 'en' ? 'Download Certificate' : 'ดาวน์โหลดใบรับรองผลงาน')"
                        @click="downloadCertificate(item)"
                        :disabled="!isApprovedOrder(item)"
                        :class="{ 'disabled-btn': !isApprovedOrder(item) }"
                      >
                        <CIcon name="cil-description" size="sm" />
                      </button>
                    </template>

                    <!-- View Details -->
                    <button 
                        type="button"
                        :aria-label="$i18n.locale === 'en' ? 'View Details' : 'ดูรายละเอียด'"
                        class="action-btn icon-view" 
                        v-c-tooltip="$i18n.locale === 'en' ? 'View Details' : 'ดูรายละเอียด'"
                        @click="viewOrderDetails(item)"
                    >
                        <CIcon name="cilMagnifyingGlass" size="lg" />
                    </button>
                  </td>
                </template>
              </CDataTable>
              </div>
            </CCardBody>
          </CCard>
        </div>
      </transition>
    </CContainer>

    <OrderModal 
      :show.sync="showOrderModal" 
      :order="selectedOrder" 
    />

    <EditProfileModal 
      v-if="form"
      :show.sync="isEditing" 
      :initialData="form"
      :loading="loading"
      @save="onProfileSave"
      @cancel="fetchProfile"
    />
    
    <ArtworkCreateModal 
      v-if="!isPublic"
      :show="showArtworkModal" 
      :initialArtistId="userId"
      :loading="loading"
      @update:show="showArtworkModal = $event"
      @save="handleArtworkSave"
    />

    <ArtworkEditModal
      v-if="!isPublic"
      :show="showEditModal"
      :artwork="selectedArtwork"
      :loading="loading"
      @update:show="showEditModal = $event"
      @save="handleArtworkUpdate"
    />

    <SubmissionEditModal
      v-if="!isPublic"
      :show.sync="showSubmissionEditModal"
      :artwork="selectedSubmissionArtwork"
      :loading="loading"
      @save="handleSubmissionArtworkUpdate"
    />
    
    <input type="file" ref="orderSlipInput" class="d-none" @change="handleOrderSlipUpload" accept="image/*" />
  </div>
  <div v-else class="profile-view-bg min-vh-100 py-5">
    <CContainer class="profile-container-wide">
      <p v-if="profileLoading" role="status">{{ $i18n.locale === 'en' ? 'Loading artist profile...' : 'กำลังโหลดโปรไฟล์ศิลปิน...' }}</p>
      <div v-else-if="profileLoadError" ref="profileLoadNotice" role="alert" tabindex="-1" class="alert alert-danger">
        <p>{{ $i18n.locale === 'en' ? 'Unable to load artist profile. Please try again.' : 'โหลดโปรไฟล์ไม่สำเร็จ กรุณาลองใหม่' }}</p>
        <button type="button" class="btn btn-outline-danger" @click="fetchProfile">{{ $i18n.locale === 'en' ? 'Try again' : 'ลองใหม่' }}</button>
      </div>
      <div v-else-if="profileNotFound" role="status">
        <h2>{{ $i18n.locale === 'en' ? 'Artist profile not found' : 'ไม่พบโปรไฟล์ศิลปิน' }}</h2>
        <router-link to="/artworks">{{ $i18n.locale === 'en' ? 'Back to Artworks' : 'กลับสู่หน้าผลงานศิลปะ' }}</router-link>
      </div>
    </CContainer>
  </div>
</template>

<script>
import { orderAmounts } from '@/utils/orderAmounts'
import { buildArtworkUploadFormData } from '@/utils/artworkImage'
import ArtistProfileHeader from './components/ArtistProfileHeader.vue'
import ArtworkCard from '@/components/CardArtwork.vue'
import SubmissionTable from './components/table/SubmissionTable.vue'
import ArtistSubmissions from './Submissions.vue'
import ArtistSubmissionsDetail from './SubmissionsDetail.vue'
import OrderModal from './components/modal/OrderModal.vue'
import ArtworkCreateModal from './components/modal/ArtworkCreateModal.vue'
import ArtworkEditModal from './components/modal/ArtworkEditModal.vue'
import SubmissionEditModal from './components/modal/SubmissionEditModal.vue'
import EditProfileModal from './components/modal/EditProfileModal.vue'
import PostTermSaleNotice from './components/PostTermSaleNotice.vue'
import { mapGetters } from 'vuex';
import { statusBadgeMixin } from '@/mixins/statusBadgeMixin';
import cancelOwnOrder from '@/mixins/cancelOwnOrder';

export default {
  name: 'ArtistProfile',
  mixins: [statusBadgeMixin, cancelOwnOrder],
  components: {
    ArtistProfileHeader,
    ArtworkCard,
    SubmissionTable,
    ArtistSubmissions,
    ArtistSubmissionsDetail,
    OrderModal,
    ArtworkCreateModal,
    ArtworkEditModal,
    SubmissionEditModal,
    EditProfileModal,
    PostTermSaleNotice
  },
  data() {
    return {
      activeView: 'portfolio',
      selectedSubmissionId: null,
      selectedOrder: null,
      showOrderModal: false,
      orderSearch: '',
      orderActivePage: 1,
      form: null,
      profileUser: null,
      profileLoading: false,
      profileLoadError: false,
      profileNotFound: false,
      profileRequest: 0,
      loading: false,
      uploadingCover: false,
      isEditing: false,
      showArtworkModal: false,
      pendingArtworkId: null,
      showEditModal: false,
      selectedArtwork: null,
      showSubmissionEditModal: false,
      selectedSubmissionArtwork: null,
      editingSubmissionId: null,
      editingAssignmentId: null,
      selectedFile: null,
      artworkToDelete: null,
      activePage: 1,
      itemsPerPage: 8,
      now: Date.now(),
      timer: null
    }
  },
  computed: {
    ...mapGetters({
      userId: 'auth/userId',
      sessionRole: 'auth/role',
      users: 'user/user',
      allArtworks: 'artwork/artworks',
      allOrders: 'order/orders',
      allSubmissions: 'submission/submissions',
      dialogCode: 'dialog/isCode'
    }),
    portfolioHeading() {
      if (this.isPublic) return this.$i18n.locale === 'en' ? 'Artist Portfolio' : 'ผลงานของศิลปิน';
      return this.$i18n.locale === 'en' ? 'My Artwork Portfolio' : 'ข้อมูลผลงานของฉัน';
    },
    portfolioDescription() {
      if (this.isPublic) return this.$i18n.locale === 'en' ? 'Explore this artist’s collection of artworks.' : 'ชมคอลเลกชันผลงานของศิลปิน';
      return this.$i18n.locale === 'en' ? 'Explore and manage your collection of digital and physical art pieces.' : 'สำรวจและจัดการคอลเลกชันผลงานศิลปะดิจิทัลและศิลปะบนผืนผ้าใบของคุณ';
    },
    profileUserId() {
      return this.$route.params.id || this.userId;
    },
    resolvedArtistId() {
      return this.user ? this.user._id : this.profileUserId;
    },
    isPublic() {
      if (!this.userId || !['artist', 'admin'].includes(String(this.sessionRole || '').trim().toLowerCase())) return true;
      if (!this.$route.params.id) return false;
      return String(this.resolvedArtistId || '').toLowerCase() !== String(this.userId || '').toLowerCase();
    },
    user() {
      return this.profileUser;
    },
    artistArtworks() {
      if (!this.allArtworks || !Array.isArray(this.allArtworks)) return [];
      
      // 1. Filter by artist ID
      let filtered = this.allArtworks.filter(art => {
        if (!art.artist) return false;
        const id = typeof art.artist === 'object' ? (art.artist._id || art.artist) : art.artist;
        return String(id) === String(this.resolvedArtistId);
      });

      // 2. If public, filter by Approved status
      if (this.isPublic) {
        filtered = filtered.filter(art => {
          if (!art.status || !art.status.approval) return false;
          const status = this.getName('en', art.status.approval);
          return status === 'Approved';
        });
      } else if (Array.isArray(this.allSubmissions) && this.allSubmissions.length > 0) {
        // Merge pending/rejected submission works so the artist sees their status and can edit them here too
        const existingSubArtIds = new Set(filtered.map(a => String(a.submissionArtworkId || '')).filter(Boolean));
        const existingArtIds = new Set(filtered.map(a => String(a._id || '')).filter(Boolean));
        for (const sub of this.allSubmissions) {
          for (const assign of (sub.assignments || [])) {
            for (const subArt of (assign.artworks || [])) {
              const ownerRef = subArt.owner || subArt.artist;
              const artArtistId = typeof ownerRef === 'object' ? (ownerRef._id || ownerRef) : ownerRef;
              if (String(artArtistId || '') !== String(this.resolvedArtistId || '')) continue;
              if (existingSubArtIds.has(String(subArt._id))) continue;
              if (subArt.artworkId && existingArtIds.has(String(subArt.artworkId))) continue;
              filtered.push({
                ...subArt,
                courseLevel: subArt.courseLevel || sub.courseLevel,
                _isSubmissionWork: true,
                _submissionId: sub._id,
                _assignmentId: assign._id,
                _rawSubmissionArtwork: subArt
              });
            }
          }
        }
      }

      // Sort by latest updated
      return [...filtered].sort((a, b) => {
        const dateA = new Date(a.updatedAt || a.createdAt || 0);
        const dateB = new Date(b.updatedAt || b.createdAt || 0);
        return dateB - dateA;
      });
    },
    paginatedArtworks() {
      if (!this.artistArtworks) return [];
      const start = (this.activePage - 1) * this.itemsPerPage;
      const end = start + this.itemsPerPage;
      return this.artistArtworks.slice(start, end);
    },
    totalArtworksPages() {
      if (!this.artistArtworks) return 0;
      return Math.ceil(this.artistArtworks.length / this.itemsPerPage);
    },
    processedOrders() {
      if (!this.allOrders) return [];
      return this.allOrders
        .filter(order => order.user === this.resolvedArtistId || (order.user && order.user._id === this.resolvedArtistId))
        .map(order => ({
          ...order,
          orderIdDisplay: order.orderNumber || order._id.substring(order._id.length - 8).toUpperCase(),
          dateDisplay: new Date(order.createdAt).toLocaleDateString(this.$i18n.locale === 'en' ? 'en-GB' : 'th-TH', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          }),
          totalAmount: orderAmounts(order).total,
          statusName: (() => {
            const statusLabel = this.getName('en', order.status);
            const s = statusLabel ? statusLabel.toLowerCase() : '';
            if (s.includes('delivered') || s.includes('เสร็จสิ้น') || s.includes('approved') || s.includes('success')) {
              return this.$i18n.locale === 'en' ? 'Approved' : 'เสร็จสิ้น';
            }
            if (s.includes('rejected') || s.includes('fail') || s.includes('ไม่อนุมัติ') || s.includes('ปฏิเสธ')) {
              return this.$i18n.locale === 'en' ? 'Rejected' : 'ไม่อนุมัติ';
            }
            if (s.includes('cancelled') || s.includes('ยกเลิก')) {
              return this.$i18n.locale === 'en' ? 'Cancelled' : 'ยกเลิก';
            }
            
            if (!order.image) {
              return this.$i18n.locale === 'en' ? 'Pending Payment' : 'รอชำระเงิน';
            } else {
              return this.$i18n.locale === 'en' ? 'Pending Verification' : 'รอตรวจสอบ';
            }
          })(),
          timeLeftDisplay: this.calculateTimeLeft(order)
        }));
    },
    filteredOrders() {
      let orders = this.processedOrders;
      if (this.orderSearch) {
        const q = this.orderSearch.toLowerCase();
        orders = this.processedOrders.filter(o => 
          o.orderIdDisplay.toLowerCase().includes(q) ||
          String(o._id || "").slice(-8).toLowerCase().includes(q) ||
          o.statusName.toLowerCase().includes(q) ||
          o.dateDisplay.toLowerCase().includes(q)
        );
      }
      return [...orders].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
  },
  async created() {
    this.timer = setInterval(() => {
      this.now = Date.now();
    }, 1000);
  },
  beforeDestroy() {
    this.profileRequest++;
    if (this.timer) clearInterval(this.timer);
  },
  methods: {
    getOrderArtists(item) {
      if (!item.artwork || !Array.isArray(item.artwork)) return 'N/A';
      const names = item.artwork
        .map(art => art.artist ? this.getName(this.$i18n.locale, art.artist) : '')
        .filter(Boolean);
      const uniqueNames = [...new Set(names)];
      return uniqueNames.length > 0 ? uniqueNames.join(', ') : 'N/A';
    },
    calculateTimeLeft(order) {
      // Only show countdown for items without a slip that are not completed/cancelled
      const statusLabel = this.getName('en', order.status);
      const s = statusLabel ? statusLabel.toLowerCase() : '';
      
      const isCompletedOrCancelled = s.includes('delivered') || s.includes('เสร็จสิ้น') || s.includes('approved') || s.includes('success') || s.includes('cancelled') || s.includes('ยกเลิก') || s.includes('rejected') || s.includes('fail');
      const hasSlip = !!order.image;

      if (isCompletedOrCancelled || hasSlip) return '-';

      const createdAt = new Date(order.createdAt).getTime();
      const deadline = createdAt + (24 * 60 * 60 * 1000);
      const diff = deadline - this.now;

      if (diff <= 0) return this.$i18n.locale === 'en' ? 'Expired' : 'หมดเวลา';

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      return `${hours}h ${minutes}m ${seconds}s`;
    },
    downloadReceipt(item) {
      if (item.image) {
        window.open(item.image, '_blank');
      }
    },
    async downloadInvoice(item) {
      try {
        const response = await this.$store.dispatch('order/getInvoice', item._id);
        this.downloadFile(response.data, `Invoice_${item.orderIdDisplay || item._id}.pdf`);
      } catch (error) {
        console.error('Download Invoice Error:', error);
        alert(this.$i18n.locale === 'en' ? 'Failed to download invoice.' : 'ดาวน์โหลดใบยืนยันการจองไม่สำเร็จ');
      }
    },
    async downloadCertificate(item) {
      try {
        const baseUrl = (process.env.VUE_APP_API_URL || '').replace(/\/$/, '');
        const token = this.$store.state.xAccessToken;
        const response = await fetch(`${baseUrl}/api/v1/order/certificate/${item._id}`, {
          method: 'GET',
          cache: 'no-store',
          headers: token ? {
            'X-Access-Token': token,
            Authorization: `Bearer ${token}`
          } : {}
        });

        if (!response.ok) {
          throw new Error(`Certificate download failed with status ${response.status}`);
        }

        const pdfBlob = await response.blob();
        this.downloadFile(pdfBlob, `Certificate_${item.orderIdDisplay || item._id}.pdf`);
      } catch (error) {
        console.error('Download Certificate Error:', error);
        alert(this.$i18n.locale === 'en' ? 'Failed to download certificate.' : 'ดาวน์โหลดใบรับรองผลงานไม่สำเร็จ');
      }
    },
    downloadFile(data, fileName) {
      const url = window.URL.createObjectURL(new Blob([data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    isApprovedOrder(item) {
      if (item?.status?.code) return item.status.code === 'APPROVED';
      const statusLabel = this.getName('en', item.status);
      const s = statusLabel ? statusLabel.toLowerCase() : '';
      return s.includes('delivered') || s.includes('เสร็จสิ้น') || s.includes('approved') || s.includes('success');
    },
    handleViewSubmission(item) {
      if(item && item._id) {
        this.selectedSubmissionId = item._id;
        this.activeView = 'submission-detail';
      }
    },
    handleNavigate(view) {
      this.activeView = view;
    },
    handleViewDetail(id) {
      this.selectedSubmissionId = id;
      this.activeView = 'submission-detail';
    },
    viewOrderDetails(item) {
      this.selectedOrder = item;
      this.showOrderModal = true;
    },
    async refreshOrdersAfterCancel() {
      await this.$store.dispatch('order/get', {});
    },
    triggerOrderSlipUpload(item) {
      this.selectedOrder = item;
      this.$nextTick(() => {
        if (this.$refs.orderSlipInput) {
          this.$refs.orderSlipInput.click();
        }
      });
    },
    async handleOrderSlipUpload(event) {
      const file = event.target.files[0];
      if (!file || !this.selectedOrder) return;

      if (file.size > 10 * 1024 * 1024) {
        alert('File size exceeds 10MB limit.');
        return;
      }

      try {
        this.loading = true;
        this.$store.commit('dialog/showToast', { 
          title: this.$i18n.locale === 'en' ? 'Uploading...' : 'กำลังอัปโหลด...', 
          message: this.$i18n.locale === 'en' ? 'Please wait while we upload your slip.' : 'โปรดรอสักครู่ขณะระบบกำลังอัปโหลดหลักฐานการโอนเงินของคุณ',
          variant: 'info' 
        });
        
        await this.$store.dispatch('order/upload', {
          _id: this.selectedOrder._id,
          image: file
        });

        this.$store.commit('dialog/showToast', { 
          title: this.$i18n.locale === 'en' ? 'Success' : 'สำเร็จ', 
          message: this.$i18n.locale === 'en' ? 'Payment slip uploaded successfully.' : 'อัปโหลดหลักฐานการโอนเงินเรียบร้อยแล้ว',
          variant: 'success' 
        });

        // Refresh orders data
        await this.$store.dispatch('order/get', {});
      } catch (error) {
        console.error('Upload failed:', error);
        alert(this.$i18n.locale === 'en' ? 'Upload failed. Please try again.' : 'เกิดข้อผิดพลาดในการอัปโหลด กรุณาลองใหม่อีกครั้ง');
      } finally {
        if (this.$refs.orderSlipInput) {
          this.$refs.orderSlipInput.value = '';
        }
        this.loading = false;
        this.selectedOrder = null;
      }
    },
    handleEditSubmission(item) {
      this.$store.commit('dialog/showToast', { title: 'Info', message: 'Edit submission in Dashboard', variant: 'info' });
    },
    handleDeleteSubmission(item) {
      if (confirm('Are you sure you want to delete this submission?')) {
        this.$store.dispatch('submission/delete', { _id: item._id })
          .then(() => {
            this.$store.dispatch('submission/get', {});
          });
      }
    },
    handleEditArtwork(art) {
      if (art && art._isSubmissionWork) {
        this.editingSubmissionId = art._submissionId;
        this.editingAssignmentId = art._assignmentId;
        this.selectedSubmissionArtwork = art._rawSubmissionArtwork;
        this.showSubmissionEditModal = true;
        return;
      }
      this.selectedArtwork = art;
      this.showEditModal = true;
    },
    async handleSubmissionArtworkUpdate(artworkData) {
      if (this.loading) return;
      this.loading = true;
      try {
        await this.$store.dispatch('submission/submitWork', {
          submissionId: this.editingSubmissionId,
          assignmentId: this.editingAssignmentId,
          artwork: artworkData
        });
        this.showSubmissionEditModal = false;
        await Promise.all([
          this.$store.dispatch('submission/get', { artist: this.resolvedArtistId }),
          this.$store.dispatch('artwork/get')
        ]);
        this.$store.commit('dialog/showToast', {
          title: this.$i18n.locale === 'en' ? 'Success' : 'สำเร็จ',
          message: this.$i18n.locale === 'en' ? 'Submission artwork updated.' : 'อัปเดตผลงานที่ส่งเรียบร้อยแล้ว',
          variant: 'success'
        });
      } catch (error) {
        console.error('Update submission artwork failed:', error);
        this.$store.commit('dialog/showToast', {
          title: this.$i18n.locale === 'en' ? 'Error' : 'ข้อผิดพลาด',
          message: (error.response && error.response.data && error.response.data.message) || (this.$i18n.locale === 'en' ? 'Could not update artwork.' : 'แก้ไขผลงานไม่สำเร็จ'),
          variant: 'danger'
        });
      } finally {
        this.loading = false;
      }
    },
    handleDeleteArtwork(art) {
      if (confirm(`Are you sure you want to delete "${this.getName('en', art)}"? This action cannot be undone.`)) {
        this.$store.dispatch('artwork/delete', { _id: art._id })
          .then(() => {
            this.$store.commit('dialog/showToast', {
              title: 'Deleted',
              message: 'Artwork has been removed from your portfolio.',
              variant: 'success'
            });
            // Refresh list
            this.$store.dispatch('artwork/get');
          })
          .catch(err => {
            console.error('Delete failed:', err);
            this.$store.commit('dialog/showToast', {
              title: 'Error',
              message: 'Failed to delete artwork.',
              variant: 'danger'
            });
          });
      }
    },
    getName(lang, item) {
      if (!item) return '';
      if (typeof item === 'string') return item;
      const titleField = item.title || item.name || '';
      if (typeof titleField === 'string' && titleField) return titleField;
      if (Array.isArray(titleField)) {
        const obj = titleField.find(n => n.key === lang);
        return obj ? obj.value : (titleField[0] ? titleField[0].value : '');
      }
      return '';
    },
    async fetchProfile() {
      if (!this.profileUserId) return;
      const request = ++this.profileRequest;
      const isOwnerRoute = !this.$route.params.id;
      this.profileLoading = true;
      this.profileLoadError = false;
      this.profileNotFound = false;
      this.form = null;
      this.profileUser = null;
      let profileFound = false;
      try {
        // Fetch specific user profile using explore action (public endpoint)
        const currentUser = await this.$store.dispatch('user/explore', { _id: this.profileUserId });
        if (request !== this.profileRequest) return;
        if (currentUser && currentUser._id) {
          profileFound = true;
          const reads = [this.$store.dispatch('artwork/get')];
          const isSelfVisit = this.userId && String(currentUser._id) === String(this.userId);
          if (isOwnerRoute || isSelfVisit) {
            reads.push(this.$store.dispatch('order/get', {}), this.$store.dispatch('submission/get', { artist: currentUser._id }));
          }
          await Promise.all(reads);
          if (request !== this.profileRequest) return;
          this.profileUser = currentUser;

          const getName = (lang) => {
            if (Array.isArray(currentUser.name)) {
              const obj = currentUser.name.find(n => n.key === lang);
              return obj ? obj.value : '';
            }
            return '';
          };
          
          this.form = {
            _id: currentUser._id,
            studentId: currentUser.studentId,
            image: currentUser.image,
            nameTh: getName('th'),
            nameEn: getName('en'),
            email: currentUser.contact ? currentUser.contact.studentEmail : '',
            personalEmail: currentUser.contact ? currentUser.contact.personalEmail : '',
            telephone: currentUser.contact ? currentUser.contact.telephone : '',
            bio: currentUser.bio || '',
            addressBill: currentUser.address ? currentUser.address.bill : '',
            addressShipping: currentUser.address ? currentUser.address.shipping : ''
          };
        } else {
          this.profileNotFound = true;
        }
      } catch (error) {
        if (request !== this.profileRequest) return;
        this.profileNotFound = !profileFound && !!(error.response && error.response.status === 404);
        this.profileLoadError = !this.profileNotFound;
      } finally {
        if (request === this.profileRequest) {
          this.profileLoading = false;
          if (this.profileLoadError) this.$nextTick(() => {
            if (request === this.profileRequest && this.$refs.profileLoadNotice) this.$refs.profileLoadNotice.focus();
          });
        }
      }
    },
    async handleUploadCover(file) {
      if (!file || this.uploadingCover || !this.userId) return;
      try {
        this.uploadingCover = true;
        const formData = new FormData();
        formData.append('_id', this.userId);
        formData.append('image', file);
        await this.$store.dispatch('user/uploadCover', formData);
        await this.fetchProfile();
        this.$store.commit('dialog/showToast', {
          title: this.$i18n.locale === 'en' ? 'Success' : 'สำเร็จ',
          message: this.$i18n.locale === 'en' ? 'Cover banner updated.' : 'อัปเดตภาพหน้าปกโปรไฟล์เรียบร้อยแล้ว',
          variant: 'success'
        });
      } catch (error) {
        console.error('Error uploading cover banner:', error);
        this.$store.commit('dialog/showToast', {
          title: this.$i18n.locale === 'en' ? 'Error' : 'ข้อผิดพลาด',
          message: this.$i18n.locale === 'en' ? 'Failed to upload cover banner.' : 'อัปโหลดภาพหน้าปกไม่สำเร็จ',
          variant: 'danger'
        });
      } finally {
        this.uploadingCover = false;
      }
    },
    async onProfileSave({ form, file }) {
      try {
        this.loading = true;
        const payload = {
          _id: form._id,
          name: [
            { key: 'th', value: form.nameTh },
            { key: 'en', value: form.nameEn }
          ],
          contact: {
            studentEmail: form.email,
            personalEmail: form.personalEmail,
            telephone: form.telephone
          },
          bio: form.bio,
          address: {
            bill: form.addressBill,
            shipping: form.addressShipping
          }
        };

        if (form.image && !file) {
          payload.image = form.image;
        }

        // 1. Update text data first
        await this.$store.dispatch('user/update', payload);

        // 2. Upload image if a new photo was selected
        if (file) {
          const formData = new FormData();
          formData.append('_id', this.userId);
          formData.append('image', file);

          await this.$store.dispatch('user/upload', formData);
        }
        
        this.$store.commit('dialog/showToast', { title: 'Success', message: 'Profile updated successfully!', variant: 'success' });
        
        await this.fetchProfile();
        this.isEditing = false;
      } catch (error) {
        console.error('Error updating profile:', error);
        this.$store.commit('dialog/showToast', { title: 'Error', message: 'Failed to update profile.', variant: 'danger' });
      } finally {
        this.loading = false;
      }
    },
    handleAddNewArtwork() {
      this.pendingArtworkId = null;
      this.showArtworkModal = true;
    },
    async handleArtworkSave(payload) {
      if (this.loading) return;
      try {
        this.loading = true;
        
        // --- STEP 1: CREATE ARTWORK RECORD (JSON) ---
        // Prepare JSON payload for metadata creation
        const createPayload = {
          title: payload.title,
          description: payload.description,
          technique: payload.technique,
          artist: payload.artist,
          category: payload.category,
          size: payload.size,
          price: payload.price,
          status: payload.status,
          remark: payload.remark
        };

        this.$store.commit('dialog/showToast', {
          title: 'Processing',
          message: 'Creating artwork record...',
          variant: 'info'
        });

        // A retry after a failed image upload reuses the record already created (no duplicates).
        if (!this.pendingArtworkId) {
          const createResponse = await this.$store.dispatch('artwork/create', createPayload);

          // Extract the created ID (assuming backend returns { data: { data: { _id: ... } } })
          this.pendingArtworkId = createResponse.data.data._id;
        }
        const artworkId = this.pendingArtworkId;

        if (!artworkId) throw new Error('Failed to retrieve artwork ID');

        // --- STEP 2: UPLOAD ARTWORK IMAGE(S) (MULTIPART) ---
        const uploadItems = Array.isArray(payload._imageItems) && payload._imageItems.length
          ? payload._imageItems
          : (payload._image ? [{ file: payload._image }] : []);
        const { formData, hasFiles } = buildArtworkUploadFormData(artworkId, uploadItems, false);
        if (hasFiles) {
          this.$store.commit('dialog/showToast', {
            title: 'Processing',
            message: 'Uploading artwork image...',
            variant: 'info'
          });
          await this.$store.dispatch('artwork/upload', formData);
        }
        
        this.$store.commit('dialog/showToast', {
          title: 'Success',
          message: 'Artwork added to your portfolio successfully!',
          variant: 'success'
        });
        
        this.pendingArtworkId = null;
        this.showArtworkModal = false;
        
        // Refresh artwork list (a failed refresh must not read as a failed save)
        await this.$store.dispatch('artwork/get').catch(refreshError => console.error('Artwork list refresh failed:', refreshError));
        
      } catch (error) {
        console.error('Error in artwork creation flow:', error);
        
        // Attempt to show more specific error if available from backend
        const errorMessage = this.pendingArtworkId
          ? 'The artwork record is saved, but the image upload failed. Press Save again to retry the upload.'
          : (error.response && error.response.data && error.response.data.message
            ? error.response.data.message
            : 'Failed to add artwork. Please check your connection and try again.');

        this.$store.commit('dialog/showToast', {
          title: 'Error',
          message: errorMessage,
          variant: 'danger'
        });
      } finally {
        this.loading = false;
      }
    },
    async handleArtworkUpdate(payload) {
      try {
        this.loading = true;
        
        // --- STEP 1: UPDATE ARTWORK RECORD (JSON) ---
        this.$store.commit('dialog/showToast', {
          title: 'Processing',
          message: 'Updating artwork details...',
          variant: 'info'
        });

        const updatePayload = {
          _id: payload._id,
          title: payload.title,
          description: payload.description,
          technique: payload.technique,
          artist: payload.artist,
          category: payload.category,
          size: payload.size,
          price: payload.price,
          status: payload.status,
          remark: payload.remark
        };

        await this.$store.dispatch('artwork/update', updatePayload);
        
        // --- STEP 2: UPLOAD NEW / CURATED IMAGES IF PRESENT ---
        const editItems = Array.isArray(payload._imageItems)
          ? payload._imageItems
          : (payload._image instanceof File ? [{ file: payload._image }] : []);
        const { formData, hasFiles } = buildArtworkUploadFormData(payload._id, editItems, Array.isArray(payload._imageItems));
        if (hasFiles || Array.isArray(payload._imageItems)) {
          this.$store.commit('dialog/showToast', {
            title: 'Processing',
            message: 'Uploading new artwork image...',
            variant: 'info'
          });
          await this.$store.dispatch('artwork/upload', formData);
        }
        
        this.$store.commit('dialog/showToast', {
          title: 'Success',
          message: 'Artwork updated successfully!',
          variant: 'success'
        });
        
        this.showEditModal = false;
        this.selectedArtwork = null;
        
        // Refresh artwork list
        await this.$store.dispatch('artwork/get');
        
      } catch (error) {
        console.error('Error in artwork update flow:', error);
        
        const errorMessage = error.response && error.response.data && error.response.data.message
          ? error.response.data.message
          : 'Failed to update artwork. Please try again.';

        this.$store.commit('dialog/showToast', {
          title: 'Error',
          message: errorMessage,
          variant: 'danger'
        });
      } finally {
        this.loading = false;
      }
    }
  },
  watch: {
    profileUserId: {
      handler: 'fetchProfile',
      immediate: true
    }
  }
}
</script>

<style scoped>
.btn-quick-pay {
    background-color: #e55b5b;
    color: white;
    border: none;
    border-radius: 30px;
    padding: 6px 16px;
    font-weight: 700;
    font-size: 0.85rem;
    transition: all 0.2s ease;
    box-shadow: 0 4px 6px rgba(229, 91, 91, 0.2);
    display: inline-flex;
    align-items: center;
}
.btn-quick-pay:hover {
    background-color: #d32f2f;
    transform: translateY(-1px);
    box-shadow: 0 6px 12px rgba(229, 91, 91, 0.3);
}

.action-btn-doc {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 1px solid #e2e8f0;
    background-color: #ffffff;
    color: #475569;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
    cursor: pointer;
}
.action-btn-doc:hover {
    background-color: #8c1515;
    color: white;
    border-color: #8c1515;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(140, 21, 21, 0.15);
}
.action-btn-doc.disabled-btn {
    background-color: #f1f5f9;
    color: #94a3b8;
    border-color: #e2e8f0;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
}

.profile-view-bg {
  background-color: #f8fafc;
}
.profile-container-wide {
  max-width: 1440px !important;
}

.btn-back-subtle {
  color: #64748b;
  padding: 8px 16px;
  border-radius: 12px;
  transition: all 0.3s ease;
}

.btn-back-subtle:hover {
  background-color: #ffffff;
  color: #8c1515;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
  transform: translateX(-4px);
}

.shadow-premium {
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 10px 10px -5px rgba(0, 0, 0, 0.02) !important;
}

.rounded-xl {
  border-radius: 1.5rem !important;
}

/* Avatar Upload Style */
.avatar-upload-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* Portfolio Section Styling */
.profile-portfolio-card {
  z-index: 2;
  position: relative;
  background-color: #ffffff;
  border: 1px solid #f1f5f9 !important;
}

.portfolio-header {
  border-bottom: none !important;
}

.portfolio-title {
  font-size: 1.75rem;
  letter-spacing: -0.02em;
  color: #1e293b;
}

.portfolio-subtitle {
  font-size: 0.95rem;
  font-weight: 500;
  max-width: 600px;
}

.btn-add-artwork {
  font-size: 0.9rem;
  min-height: 44px;
  background-color: #8c1515 !important;
  border: none !important;
  transition: all 0.3s ease;
}

.btn-add-artwork:hover {
  background-color: #701111;
  transform: translateY(-2px);
  box-shadow: 0 8px 15px rgba(140, 21, 21, 0.2) !important;
}

.portfolio-grid-container {
  min-height: 400px;
}

/* Override ArtworkCard default margins if needed */
::v-deep .artwork-card {
  margin-bottom: 2rem;
}

/* Pagination Styling */
.premium-pagination ::v-deep .page-link {
  border: none;
  background-color: #f8fafc;
  color: #64748b;
  margin: 0 4px;
  border-radius: 8px !important;
  font-weight: 600;
  transition: all 0.3s ease;
  padding: 0.6rem 1rem;
}

.premium-pagination ::v-deep .page-item.active .page-link {
  background-color: #8c1515 !important;
  color: white !important;
  box-shadow: 0 4px 12px rgba(140, 21, 21, 0.2);
}

.premium-pagination ::v-deep .page-link:hover {
  background-color: #f1f5f9;
  color: #1e293b;
  transform: translateY(-2px);
}

.premium-pagination ::v-deep .page-item.disabled .page-link {
  background-color: transparent;
  opacity: 0.5;
}
.search-box {
  width: 100%;
  max-width: 320px;
  min-width: 0;
}

.order-action-cell {
  white-space: nowrap;
}

@media (max-width: 767.98px) {
  .portfolio-header {
    padding-top: 1.5rem !important;
    gap: 1rem;
  }

  .search-box {
    max-width: 100%;
  }

  .btn-add-artwork {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .btn-quick-pay {
    min-height: 40px;
    padding: 8px 14px;
  }

  .action-btn-doc {
    width: 42px;
    height: 42px;
  }
}

@media (max-width: 575.98px) {
  .btn-add-artwork {
    width: 100%;
  }
}
</style>
