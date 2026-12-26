<template>
  <div class="user-orders-view min-vh-100 py-4 bg-light-premium">
    <CContainer class="profile-container-wide">
      <!-- Header Section -->
      <div class="d-flex justify-content-between align-items-end mb-4 flex-wrap">
        <div>
          <h2 class="font-weight-bold text-dark section-title">{{ $i18n.locale === 'en' ? 'My Orders' : 'คำสั่งซื้อของฉัน' }}</h2>
          <div class="title-separator-sm mb-3"></div>
          <p class="text-muted mb-0">{{ $i18n.locale === 'en' ? 'Track your past purchases and delivery status.' : 'ติดตามประวัติการสั่งซื้อและสถานะการจัดส่ง' }}</p>
        </div>
        <CButton color="dark" variant="outline" shape="pill" class="btn-sm font-weight-bold shadow-sm hover-lift mt-3 mt-md-0 back-dashboard-btn" @click="$router.push('/user')">
          <CIcon name="cil-arrow-left" class="mr-2" /> {{ $i18n.locale === 'en' ? 'Back to Dashboard' : 'กลับไปที่แดชบอร์ด' }}
        </CButton>
      </div>

      <!-- Orders List Card -->
      <CCard class="border-0 shadow-premium rounded-xl overflow-hidden mt-4">
        <CCardHeader class="bg-white border-bottom-0 pt-4 pb-3 px-4 d-flex justify-content-between align-items-center flex-wrap">
          <h5 class="font-weight-bold text-dark mb-0">{{ $i18n.locale === 'en' ? 'Order History' : 'ประวัติการสั่งซื้อ' }}</h5>
          
          <div class="d-flex align-items-center mt-3 mt-sm-0 search-box-wrap">
             <div class="search-box">
               <CInput 
                 v-model="search"
                 :placeholder="$i18n.locale === 'en' ? 'Search orders...' : 'ค้นหาคำสั่งซื้อ...'" 
                 :aria-label="$i18n.locale === 'en' ? 'Search orders' : 'ค้นหาคำสั่งซื้อ'"
                 class="custom-search-input mb-0"
               >
                 <template #prepend-content><CIcon name="cilMagnifyingGlass"/></template>
               </CInput>
             </div>
          </div>
        </CCardHeader>

        <CCardBody class="p-0">
          <div v-if="loadError" role="alert" class="alert alert-warning m-3">
            <p>{{ loadErrorMessage }}</p>
            <button type="button" class="btn btn-outline-dark" :disabled="loadingOrders || now < retryAt" @click="fetchOrders">{{ $i18n.locale === 'en' ? 'Try again' : 'ลองใหม่' }}</button>
          </div>
          <p v-if="documentError" role="alert" class="text-danger px-4 pt-3 mb-0">{{ documentErrorMessage }}</p>
          <p v-if="slipError" role="alert" class="text-danger px-4 pt-3 mb-0">{{ slipErrorMessage }}</p>
          <div class="table-responsive">
          <CDataTable
            :loading="loadingOrders"
            :key="tableKey"
            :items="filteredOrders"
            :fields="fields"
            :items-per-page="itemsPerPage"
            :active-page="activePage"
            :no-items-view="{ noItems: $i18n.locale === 'en' ? 'No orders found' : 'ไม่พบคำสั่งซื้อ', noResults: $i18n.locale === 'en' ? 'No matching orders' : 'ไม่พบคำสั่งซื้อที่ตรงกับการค้นหา' }"
            hover
            class="custom-table mb-0"
          >
            <template #orderId="{item}">
              <td class="align-middle py-3">
                <div class="d-flex align-items-center">
                  <div class="artwork-thumb mr-3 shadow-sm rounded overflow-hidden" style="width: 50px; height: 50px; min-width: 50px; background-color: #f0f0f0;">
                    <img v-if="item.artwork && item.artwork[0] && item.artwork[0].image" 
                         :src="item.artwork[0].image"
                         :alt="getName($i18n.locale, item.artwork[0])"
                         class="w-100 h-100" 
                         style="object-fit: cover;" />
                    <div v-else class="w-100 h-100 d-flex align-items-center justify-content-center text-muted">
                      <CIcon name="cil-image" />
                    </div>
                  </div>
                  <div>
                    <div class="font-weight-bold text-dark text-truncate" style="max-width: 200px;">
                      {{ item.artwork && item.artwork[0] ? getName($i18n.locale, item.artwork[0]) : ($i18n.locale === 'en' ? 'No Artwork' : 'ไม่มีผลงาน') }}
                    </div>
                    <div class="small text-muted mb-1">
                      {{ $i18n.locale === 'en' ? 'by' : 'โดย' }} {{ item.artwork && item.artwork[0] && item.artwork[0].artist ? getName($i18n.locale, item.artwork[0].artist) : ($i18n.locale === 'en' ? 'Artist' : 'ศิลปิน') }}
                    </div>
                    <div class="smallest text-muted font-family-mono">
                      ID: {{ item.orderNumber || item._id.substring(item._id.length - 8).toUpperCase() }}
                    </div>
                  </div>
                </div>
              </td>
            </template>
            
            <template #date="{item}">
              <td class="align-middle text-muted">
                {{ item.date }}
              </td>
            </template>

            <template #total="{item}">
              <td class="align-middle font-weight-bold text-success">
                ฿{{ item.total.toLocaleString() }}
              </td>
            </template>

            <template #status="{item}">
              <td class="align-middle">
                <div :class="['status-badge', getStatusBadge(item.statusName).class]">
                  <CIcon :name="getStatusBadge(item.statusName).icon" size="sm" class="status-icon" /> 
                  {{ getStatusBadge(item.statusName).label }}
                </div>
              </td>
            </template>

            <template #timeLeft="{item}">
              <td class="align-middle">
                <span :class="item.timeLeftDisplay === 'Expired' || item.timeLeftDisplay === 'หมดเวลา' ? 'text-danger font-weight-bold' : 'text-primary font-family-mono'">
                  {{ item.timeLeftDisplay }}
                </span>
              </td>
            </template>

            <template #action="{item}">
              <td class="align-middle text-right px-4 order-action-cell">
                <!-- If not paid (no slip image) -->
                <button type="button"
                  v-if="canUploadSlip(item)"
                  class="btn-quick-pay mr-2" 
                  :disabled="slipUploading"
                  v-c-tooltip="$i18n.locale === 'en' ? 'Upload Slip to Pay' : 'ชำระเงิน / ส่งหลักฐานการโอนเงิน'"
                  @click="triggerOrderSlipUpload(item)"
                >
                  <CIcon name="cil-cloud-upload" class="mr-1" />
                  {{ $i18n.locale === 'en' ? 'Pay' : 'ชำระเงิน' }}
                </button>
                <button type="button"
                  v-if="canUploadSlip(item)"
                  class="btn btn-sm btn-outline-danger mr-2"
                  :disabled="cancellingOrder || slipUploading"
                  @click="cancelOwnOrder(item, refreshAfterCancel)"
                >
                  {{ $i18n.locale === 'en' ? 'Cancel order' : 'ยกเลิกคำสั่งซื้อ' }}
                </button>

                <!-- Paid documents -->
                <template v-else-if="(item.image || isApprovedOrder(item)) && !['Rejected', 'Cancelled', 'ยกเลิก', 'ปฏิเสธ'].includes(item.statusName)">
                  <!-- Receipt (Slip) -->
                  <button type="button"
                    class="action-btn-doc icon-receipt mr-1" 
                    :aria-label="$i18n.locale === 'en' ? 'Receipt (Slip)' : 'ใบเสร็จ (หลักฐานการโอนเงิน)'"
                    v-c-tooltip="$i18n.locale === 'en' ? 'Receipt (Slip)' : 'ใบเสร็จ (หลักฐานการโอนเงิน)'"
                    @click="downloadReceipt(item)"
                  >
                    <CIcon name="cil-file" size="sm" />
                  </button>

                  <!-- Invoice -->
                  <button type="button"
                    class="action-btn-doc icon-invoice mr-1" 
                    :aria-label="$i18n.locale === 'en' ? 'Download Invoice' : 'ดาวน์โหลดใบยืนยันการจอง'"
                    v-c-tooltip="$i18n.locale === 'en' ? 'Download Invoice' : 'ดาวน์โหลดใบยืนยันการจอง'"
                    @click="downloadInvoice(item)"
                    :disabled="!!downloading"
                  >
                    <CIcon name="cil-cloud-download" size="sm" />
                  </button>

                  <!-- Certificate (Only if Approved) -->
                  <button type="button"
                    class="action-btn-doc icon-cert mr-1" 
                    :aria-label="$i18n.locale === 'en' ? 'Download Certificate' : 'ดาวน์โหลดใบรับรองผลงาน'"
                    v-c-tooltip="!isApprovedOrder(item) ? ($i18n.locale === 'en' ? 'Locked: Order not approved yet' : 'ล็อก: ยังไม่อนุมัติคำสั่งซื้อ') : ($i18n.locale === 'en' ? 'Download Certificate' : 'ดาวน์โหลดใบรับรองผลงาน')"
                    @click="downloadCertificate(item)"
                    :disabled="!isApprovedOrder(item) || !!downloading"
                    :class="{ 'disabled-btn': !isApprovedOrder(item) }"
                  >
                    <CIcon name="cil-description" size="sm" />
                  </button>
                </template>

                <!-- View Details -->
                <button type="button"
                    class="action-btn icon-view" 
                    :aria-label="$i18n.locale === 'en' ? 'View Details' : 'ดูรายละเอียด'"
                    v-c-tooltip="$i18n.locale === 'en' ? 'View Details' : 'ดูรายละเอียด'"
                    @click="viewDetails(item)"
                >
                    <CIcon name="cilMagnifyingGlass" size="lg" />
                </button>
              </td>
            </template>
          </CDataTable>
          </div>
        </CCardBody>
        
        <CCardFooter
            class="d-flex justify-content-between align-items-center flex-wrap bg-white border-0 rounded-bottom pagination-footer">
            <div class="text-muted text-sm" v-if="filteredOrders.length > 0">
                {{ $i18n.locale === 'en' ? 'Showing' : 'แสดง' }} {{ (activePage - 1) * itemsPerPage + 1 }} {{ $i18n.locale === 'en' ? 'to' : 'ถึง' }} {{ Math.min(activePage * itemsPerPage, filteredOrders.length) }} {{ $i18n.locale === 'en' ? 'of' : 'จาก' }} {{ filteredOrders.length }} {{ $i18n.locale === 'en' ? 'orders' : 'รายการ' }}
            </div>
            <div class="text-muted text-sm" v-else>
                {{ $i18n.locale === 'en' ? 'Showing 0 orders' : 'ไม่พบรายการ' }}
            </div>
            <CPagination
                v-model:active-page="activePage"
                :pages="Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage))"
                size="sm"
                align="end"
                class="mb-0 pill-pagination"
            />
        </CCardFooter>
      </CCard>
    </CContainer>

    <OrderModal 
      v-model:show="showModal" 
      :order="selectedOrder" 
    />
    
    <input type="file" ref="orderSlipInput" class="d-none" @change="handleOrderSlipUpload" accept="image/jpeg,image/png,image/gif,image/webp,.jfif" />
  </div>
</template>

<script>
import { openSafeExternalUrl } from '@/utils/externalUrl';
import { orderAmounts } from '@/utils/orderAmounts'
import { retryAtFromHeaders } from '@/utils/rateLimit'
import { mapGetters } from 'vuex';
import { statusBadgeMixin } from '@/mixins/statusBadgeMixin';
import OrderModal from './components/modal/OrderModal.vue';
import Service from '@/service/api';
import { canUploadPaymentSlip, paymentSlipIssue, paymentSlipMessage } from '@/utils/paymentSlip';
import cancelOwnOrder from '@/mixins/cancelOwnOrder';

export default {
  name: 'UserOrders',
  components: {
    OrderModal
  },
  mixins: [statusBadgeMixin, cancelOwnOrder],
  data() {
    return {
      showModal: false,
      selectedOrder: null,
      slipUploading: false,
      slipError: '',
      loadingOrders: false,
      loadError: '',
      retryAt: 0,
      downloading: '',
      documentError: '',
      search: '',
      activePage: 1,
      itemsPerPage: 5,
      now: Date.now(),
      timer: null,
      tableKey: 0
    }
  },
  computed: {
    loadErrorMessage() {
      if (this.loadError === 'rate') return this.$i18n.locale === 'en' ? 'Too many requests. Please wait before retrying.' : 'มีคำขอถี่เกินกำหนด กรุณารอก่อนลองใหม่';
      return this.$i18n.locale === 'en' ? 'Unable to load orders. The list may be out of date. Please try again.' : 'โหลดคำสั่งซื้อไม่สำเร็จ รายการอาจไม่ใช่ข้อมูลล่าสุด กรุณาลองใหม่';
    },
    documentErrorMessage() {
      return this.$i18n.locale === 'en' ? 'Unable to download the document. Please try again.' : 'ดาวน์โหลดเอกสารไม่สำเร็จ กรุณาลองใหม่';
    },
    slipErrorMessage() { return paymentSlipMessage(this.slipError, this.$i18n.locale); },
    ...mapGetters({
      allOrders: 'order/orders',
      userId: 'auth/userId'
    }),
    fields() {
      return [
        { key: 'orderId', label: this.$i18n.locale === 'en' ? 'ARTWORK' : 'ผลงานศิลปะ', _classes: 'font-weight-bold' },
        { key: 'date', label: this.$i18n.locale === 'en' ? 'Date Purchased' : 'วันที่สั่งซื้อ' },
        { key: 'total', label: this.$i18n.locale === 'en' ? 'Total Amount' : 'ยอดสุทธิ' },
        { key: 'status', label: this.$i18n.locale === 'en' ? 'Status' : 'สถานะ' },
        { key: 'timeLeft', label: this.$i18n.locale === 'en' ? 'Time Left' : 'เวลาที่เหลือ' },
        { key: 'action', label: this.$i18n.locale === 'en' ? 'Actions' : 'สถานะดำเนินการ', sorter: false, filter: false, _classes: 'text-right' }
      ]
    },
    processedOrders() {
      if (!this.allOrders) return [];
      // Filter orders belonging to the current user
      return this.allOrders
        .filter(order => order.user === this.userId || (order.user && order.user._id === this.userId))
        .map(order => ({
          ...order,
          orderId: order.orderNumber || order._id.substring(order._id.length - 8).toUpperCase(),
          date: new Date(order.createdAt).toLocaleDateString(this.$i18n.locale === 'en' ? 'en-GB' : 'th-TH', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
          }),
          total: orderAmounts(order).total,
          statusName: (() => {
            const statusLabel = order.status?.code || this.getName('en', order.status);
            const s = statusLabel ? statusLabel.toLowerCase() : '';
            if (s.includes('delivered') || s.includes('เสร็จสิ้น') || s.includes('approved') || s.includes('success')) return this.$i18n.locale === 'en' ? 'Approved' : 'อนุมัติ';
            if (s.includes('cancelled') || s.includes('ยกเลิก')) return this.$i18n.locale === 'en' ? 'Cancelled' : 'ยกเลิก';
            if (s.includes('rejected') || s.includes('fail') || s.includes('ปฏิเสธ') || s.includes('ไม่อนุมัติ')) return this.$i18n.locale === 'en' ? 'Rejected' : 'ปฏิเสธ';
            
            if (!order.image) {
                return this.$i18n.locale === 'en' ? 'Pending Payment' : 'รอชำระเงิน';
            } else {
                return this.$i18n.locale === 'en' ? 'Pending Verification' : 'รอดำเนินการ';
            }
          })(),
          timeLeftDisplay: this.calculateTimeLeft(order)
        }));
    },
    filteredOrders() {
      let orders = this.processedOrders;
      if (this.search) {
        const q = this.search.toLowerCase();
        orders = this.processedOrders.filter(o => 
          o.orderId.toLowerCase().includes(q) ||
          o.statusName.toLowerCase().includes(q) ||
          o.date.toLowerCase().includes(q)
        );
      }
      return [...orders].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    }
  },
  watch: {
    search() { this.activePage = 1; },
    filteredOrders(orders) {
      this.activePage = Math.min(this.activePage, Math.max(1, Math.ceil(orders.length / this.itemsPerPage)));
    }
  },
  async created() {
    this.timer = setInterval(() => {
      this.now = Date.now();
    }, 1000);
    await this.fetchOrders();
  },
  beforeUnmount() {
    if (this.timer) clearInterval(this.timer);
  },
  methods: {
    async fetchOrders() {
      if (this.loadingOrders || Date.now() < this.retryAt) return;
      this.loadingOrders = true;
      try {
        await this.$store.dispatch('order/get', {});
        this.loadError = '';
      } catch (error) {
        this.loadError = error.response?.status === 429 ? 'rate' : 'load';
        if (this.loadError === 'rate') this.retryAt = retryAtFromHeaders(error.response.headers);
      } finally { this.loadingOrders = false; }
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
    viewDetails(item) {
      this.selectedOrder = item;
      this.showModal = true;
    },
    async refreshAfterCancel() {
      await this.fetchOrders();
      this.tableKey += 1;
    },
    canUploadSlip(order) {
      return canUploadPaymentSlip(order, this.getName);
    },
    triggerOrderSlipUpload(item) {
      if (this.slipUploading || !this.canUploadSlip(item)) return;
      this.slipError = '';
      this.selectedOrder = item;
      this.$nextTick(() => {
        if (this.$refs.orderSlipInput) {
          this.$refs.orderSlipInput.click();
        }
      });
    },
    async handleOrderSlipUpload(event) {
      if (this.slipUploading) return;
      const file = event.target.files[0];
      if (!file || !this.selectedOrder) return;
      this.slipError = '';
      if (!this.canUploadSlip(this.selectedOrder)) {
        this.slipError = 'expired';
        this.$store.commit('dialog/showToast', {
          title: this.$i18n.locale === 'en' ? 'Reservation ended' : 'การจองสิ้นสุดแล้ว',
          message: this.$i18n.locale === 'en' ? 'Check your order status before uploading a payment slip.' : 'โปรดตรวจสอบสถานะคำสั่งซื้อก่อนอัปโหลดหลักฐานการโอนเงิน',
          variant: 'warning'
        });
        event.target.value = '';
        this.selectedOrder = null;
        return;
      }

      this.slipError = paymentSlipIssue(file);
      if (this.slipError) {
        event.target.value = '';
        this.selectedOrder = null;
        return;
      }

      try {
        this.slipUploading = true;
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
        await this.fetchOrders();
        this.tableKey += 1;
      } catch (error) {
        console.error('Upload failed:', error);
        this.slipError = 'upload';
      } finally {
        this.slipUploading = false;
        if (this.$refs.orderSlipInput) {
          this.$refs.orderSlipInput.value = '';
        }
        this.selectedOrder = null;
      }
    },
    downloadInvoice(item) {
      return this.downloadDocument(item, 'invoice');
    },
    async downloadDocument(item, kind) {
      if (this.downloading) return;
      this.downloading = `${item._id}:${kind}`;
      this.documentError = '';
      let url;
      try {
        const response = kind === 'invoice'
          ? await this.$store.dispatch('order/getInvoice', item._id)
          : await Service.order('certificate', item._id);
        url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${kind === 'invoice' ? 'Invoice' : 'Certificate'}_${item.orderId || item._id}.pdf`);
        document.body.appendChild(link);
        try { link.click(); } finally { document.body.removeChild(link); }
      } catch (error) {
        this.documentError = kind;
      } finally {
        if (url) window.URL.revokeObjectURL(url);
        this.downloading = '';
      }
    },
    downloadReceipt(item) {
      if (item.image) {
        openSafeExternalUrl(item.image);
      }
    },
    downloadCertificate(item) {
      return this.downloadDocument(item, 'certificate');
    },
    isApprovedOrder(item) {
      if (item?.status?.code) return item.status.code === 'APPROVED';
      const statusLabel = this.getName('en', item.status);
      const s = statusLabel ? statusLabel.toLowerCase() : '';
      return s.includes('delivered') || s.includes('เสร็จสิ้น') || s.includes('approved') || s.includes('success');
    }
  }
}
</script>

<style scoped>
/* ... existing styles ... */
.badge-info, .status-badge.badge-info {
    background-color: rgba(52, 152, 219, 0.1) !important;
    color: #2980b9 !important;
    border: 1px solid #2980b9 !important;
}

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
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    cursor: pointer;
}

.action-btn-doc.icon-receipt {
    background-color: #fff9db;
    color: #f59f00;
    border-color: rgba(245, 159, 0, 0.35);
}
.action-btn-doc.icon-receipt:hover {
    background-color: #f59f00;
    color: white;
    border-color: #f59f00;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(245, 159, 0, 0.2);
}

.action-btn-doc.icon-invoice {
    background-color: #f1f5f9;
    color: #475569;
    border-color: #cbd5e1;
}
.action-btn-doc.icon-invoice:hover {
    background-color: #8c1515;
    color: white;
    border-color: #8c1515;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(140, 21, 21, 0.15);
}

.action-btn-doc.icon-cert {
    background-color: #ebfbee;
    color: #40c057;
    border-color: rgba(64, 192, 87, 0.35);
}
.action-btn-doc.icon-cert:not(.disabled-btn):hover {
    background-color: #40c057;
    color: white;
    border-color: #40c057;
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(64, 192, 87, 0.2);
}

.action-btn.icon-view {
    background-color: #f0f7ff;
    color: #007bff;
    border: 1px solid #d6eaff;
}
.action-btn.icon-view:hover {
    background-color: #007bff;
    color: white;
    border-color: #007bff;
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
.action-btn-doc.disabled-btn:hover {
    background-color: #f1f5f9;
    color: #94a3b8;
    border-color: #e2e8f0;
    transform: none;
    box-shadow: none;
}

.action-btn-doc:focus-visible,
.action-btn.icon-view:focus-visible,
.btn-quick-pay:focus-visible {
    outline: 3px solid rgba(0, 123, 255, 0.25);
    outline-offset: 2px;
}

.action-btn.icon-download {
    background-color: #f1f5f9;
    color: #475569;
}

.action-btn.icon-download:hover {
    background-color: #8c1515;
    color: white;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(140, 21, 21, 0.2);
}

.bg-light-premium {
    background-color: #f8f9fa;
}

.section-title {
    font-family: var(--app-font-family);
    font-size: 2.2rem;
    color: #2c3e50;
    letter-spacing: 1px;
}

.title-separator-sm {
    width: 50px;
    height: 4px;
    background: linear-gradient(90deg, #d4af37, #f3e5ab);
    border-radius: 2px;
}

.shadow-premium {
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05) !important;
}

.rounded-xl {
    border-radius: 20px !important;
}

.hover-lift {
    transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.hover-lift:hover {
    transform: translateY(-3px);
}

.bg-light-empty {
    background-color: #f8f9fa;
}

/* Custom Search Input */
.custom-search-input :deep(.form-control) {
    border-radius: 20px;
    border: 1px solid #e2e8f0;
    padding-left: 10px;
    background-color: #f8fafc;
    transition: all 0.3s ease;
}

.custom-search-input :deep(.form-control:focus) {
    background-color: #ffffff;
    border-color: #d4af37;
    box-shadow: 0 0 0 3px rgba(212, 175, 55, 0.15);
}

/* Premium Table Styles */
.premium-table :deep(table) {
    margin-bottom: 0;
}

.premium-table :deep(thead th) {
    border-top: none;
    border-bottom: 2px solid #f1f5f9;
    color: #64748b;
    font-weight: 600;
    text-transform: uppercase;
    font-size: 0.85rem;
    letter-spacing: 0.5px;
    padding: 1rem 1.5rem;
    background-color: #ffffff;
}

.premium-table :deep(tbody td) {
    padding: 1rem 1.5rem;
    vertical-align: middle;
    border-bottom: 1px solid #f1f5f9;
    color: #334155;
}

.btn-premium {
    background: linear-gradient(135deg, #612721 0%, #8a3a31 100%);
    color: white !important;
    border: none;
    transition: all 0.3s ease;
    text-transform: uppercase;
    letter-spacing: 1px;
}

.btn-premium:hover {
    background: linear-gradient(135deg, #8a3a31 0%, #612721 100%);
    box-shadow: 0 8px 20px rgba(97, 39, 33, 0.25) !important;
    transform: translateY(-2px);
}
.search-box-wrap {
    max-width: 100%;
}

.search-box {
    width: 100%;
    max-width: 320px;
    min-width: 0;
}

.order-action-cell {
    white-space: nowrap;
}

.pagination-footer {
    gap: 0.75rem;
}

@media (max-width: 767.98px) {
    .section-title {
        font-size: 1.6rem;
    }

    .back-dashboard-btn {
        min-height: 44px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }

    .search-box-wrap,
    .search-box {
        width: 100%;
        max-width: 100%;
    }

    .btn-quick-pay {
        min-height: 40px;
        padding: 8px 14px;
    }

    .action-btn-doc {
        width: 42px;
        height: 42px;
    }

    .pagination-footer {
        justify-content: center !important;
        text-align: center;
    }
}
</style>
