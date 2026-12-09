import { createLocalVue, mount, shallowMount } from '@vue/test-utils'
import Coreui from '@coreui/vue-pro'
import AdminArtworks from '@/views/Admin/Artworks.vue'
import AdminTable from '@/views/Admin/components/table/AdminTable.vue'
import NewsTable from '@/views/Admin/components/table/NewsTable.vue'
import SubmissionTable from '@/views/Admin/components/table/SubmissionTable.vue'
import OrderTable from '@/views/Admin/components/table/OrderTable.vue'
import UsersTable from '@/views/Admin/components/table/UsersTable.vue'
import TablePaginationFooter from '@/views/Admin/components/table/TablePaginationFooter.vue'
import SectionFeaturedHome from '@/views/page/components/SectionFeaturedHome.vue'
import SectionStudentShowcase from '@/views/page/components/SectionStudentShowcase.vue'
import ArtistProfileHeader from '@/views/Artist/components/ArtistProfileHeader.vue'
import ArtistSubmissions from '@/views/Artist/Submissions.vue'
import ArtistSubmissionsDetail from '@/views/Artist/SubmissionsDetail.vue'
import CardArtwork from '@/components/CardArtwork.vue'
import { selectFeaturedHomeArtworks } from '@/utils/artworkPurchase'

const localVue = createLocalVue()
localVue.use(Coreui)

const commonMocks = (locale = 'th') => ({
  $i18n: { locale },
  getName: (lang, item) => {
    if (!item) return ''
    if (typeof item === 'string') return item
    const f = item.title || item.name
    if (Array.isArray(f)) return f.find(n => n.key === lang)?.value || f[0]?.value || ''
    return f || ''
  }
})

describe('Item 3: Admin Artworks Source Tabs + Cohort Filter Dropdown', () => {
  it('separates coursework and independent artworks via source tabs and filters by cohort dropdown', async () => {
    const subArt = { _id: 'sub1', submissionArtworkId: 's1', courseLevel: '06', artworkCode: 'BA-69-06-001-01', title: [{ key: 'th', value: 'Sub Work' }] }
    const subArt5 = { _id: 'sub5', courseLevel: '05', artworkCode: 'BA-68-05-001-01', title: [{ key: 'th', value: 'Cohort 5 Work' }] }
    const indArt = { _id: 'ind1', courseLevel: '00', artworkCode: 'BA-69-00-001-01', title: [{ key: 'th', value: 'Free Work' }] }
    const wrapper = shallowMount(AdminArtworks, {
      localVue,
      created() {},
      mocks: {
        ...commonMocks('th'),
        $route: { query: {} },
        $store: {
          getters: {
            'artwork/artworks': [subArt, subArt5, indArt],
            'auth/role': 'Admin',
            'auth/permissions': null
          },
          dispatch: jest.fn().mockResolvedValue([])
        }
      }
    })
    expect(wrapper.findAll('.source-tab-btn')).toHaveLength(3)
    expect(wrapper.vm.tabFilteredArtworks.map(a => a._id)).toEqual(['sub1', 'sub5', 'ind1'])
    wrapper.vm.filters.cohort = '06'
    expect(wrapper.vm.tabFilteredArtworks.map(a => a._id)).toEqual(['sub1'])
    wrapper.vm.filters.cohort = 'all'
    await wrapper.findAll('.source-tab-btn').at(2).trigger('click')
    expect(wrapper.vm.tabFilteredArtworks.map(a => a._id)).toEqual(['ind1'])
    await wrapper.findAll('.source-tab-btn').at(1).trigger('click')
    expect(wrapper.vm.tabFilteredArtworks.map(a => a._id)).toEqual(['sub1', 'sub5'])
    wrapper.destroy()
  })

  it('classifies 06 without submissionArtworkId as submission, sorts by option, and searches by artworkCode in AdminTable', () => {
    const items = [
      { _id: 'ind1', courseLevel: '00', artworkCode: 'BA-69-00-049-01', title: [{ key: 'th', value: 'อิสระ' }], createdAt: '2026-12-09T09:00:00Z' },
      { _id: 'sub6', courseLevel: '06', artworkCode: 'BA-69-06-049-01', title: [{ key: 'th', value: 'งานเรียนไม่มีid' }], createdAt: '2026-12-09T08:00:00Z' }
    ]
    const wrapper = shallowMount(AdminTable, {
      localVue,
      propsData: {
        items,
        filters: { search: '', sort: 'submission_first', category: 'All Categories', status: 'All Status' }
      },
      mocks: commonMocks('th'),
      stubs: { CDataTable: true, CCard: true, CRow: true, CCol: true, TablePaginationFooter: true }
    })
    expect(wrapper.vm.isSubmission(items[1])).toBe(true)
    expect(wrapper.vm.getSourceLabel(items[1])).toBe('งานส่งรายวิชา รุ่น 06')
    expect(wrapper.vm.getSourceLabel(items[0])).toBe('ผลงานอิสระ (00)')
    expect(wrapper.vm.filteredItems.map(i => i._id)).toEqual(['sub6', 'ind1'])

    wrapper.setProps({ filters: { search: 'BA-69-00-049-01', sort: 'submission_first', category: 'All Categories', status: 'All Status' } })
    expect(wrapper.vm.filteredItems.map(i => i._id)).toEqual(['ind1'])
    wrapper.destroy()
  })
})

describe('Item 5: Homepage Latest Learner Artworks (original 4 items) & unified daily random showcase', () => {
  it('selects up to 4 featured learner artworks on home in original design', () => {
    const items = Array.from({ length: 14 }, (_, i) => ({
      _id: `art-${i}`,
      courseLevel: '06',
      createdAt: new Date(Date.now() - i * 1000).toISOString(),
      status: {
        approval: { title: [{ key: 'en', value: 'Approved' }] },
        sale: { title: [{ key: 'en', value: 'Available' }] }
      }
    }))
    const wrapper = shallowMount(SectionFeaturedHome, {
      localVue,
      mounted() {},
      mocks: {
        ...commonMocks('th'),
        $router: { push: jest.fn() },
        $store: { getters: { 'artwork/artworks': items, 'auth/role': '' } }
      }
    })
    expect(wrapper.vm.filteredArtworks).toHaveLength(4)
    expect(selectFeaturedHomeArtworks(items, commonMocks('th').getName, 'seed', 4)).toHaveLength(4)
    wrapper.destroy()
  })

  it('includes artworks fairly without ranking by top views in SectionStudentShowcase', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      _id: `mix-${i}`,
      views: (i + 1) * 100,
      status: {
        approval: { title: [{ key: 'en', value: 'Approved' }] },
        sale: { title: [{ key: 'en', value: 'Available' }] }
      }
    }))
    const wrapper = shallowMount(SectionStudentShowcase, {
      localVue,
      mounted() {},
      mocks: {
        ...commonMocks('th'),
        $router: { push: jest.fn() },
        $store: { getters: { 'artwork/artworks': items } }
      }
    })
    expect(wrapper.vm.filteredStudentWorks).toHaveLength(6)
    wrapper.destroy()
  })
})

describe('Items 6 & 7: Artist Profile Cover Banner, Cohort Badge, NO Last Active, Owner-only Bio Share + QR Code', () => {
  const user = {
    _id: '507f1f77bcf86cd799439011',
    studentId: '6631501001',
    course: 'รุ่นที่ 06',
    coverImage: 'https://cdn.example/cover.jpg',
    name: [{ key: 'th', value: 'ศิลปินทดสอบ' }],
    bio: 'Buddhist Art creator'
  }

  it('shows cover upload, short bio link, and QR code ONLY for owner (!isPublic) and omits Last Active', () => {
    const ownerWrapper = mount(ArtistProfileHeader, {
      localVue,
      propsData: { user, isPublic: false },
      mocks: commonMocks('th'),
      stubs: { CIcon: true, 'qr-code': true, CModal: { template: '<div><slot /></div>' } }
    })
    expect(ownerWrapper.find('.banner-cover-img').attributes('src')).toBe('https://cdn.example/cover.jpg')
    expect(ownerWrapper.text()).toContain('รุ่นที่ 06')
    expect(ownerWrapper.text()).not.toContain('Last Active')
    expect(ownerWrapper.text()).not.toContain('ใช้งานล่าสุด')
    expect(ownerWrapper.find('.btn-edit-cover').exists()).toBe(true)
    expect(ownerWrapper.find('.bio-share-card').exists()).toBe(true)
    expect(ownerWrapper.vm.shortBioUrl).toContain('/u/6631501001')
    ownerWrapper.destroy()

    const publicWrapper = mount(ArtistProfileHeader, {
      localVue,
      propsData: { user, isPublic: true },
      mocks: commonMocks('th'),
      stubs: { CIcon: true, 'qr-code': true, CModal: true }
    })
    expect(publicWrapper.find('.banner-cover-img').attributes('src')).toBe('https://cdn.example/cover.jpg')
    expect(publicWrapper.find('.btn-edit-cover').exists()).toBe(false)
    expect(publicWrapper.find('.bio-share-card').exists()).toBe(false)
    publicWrapper.destroy()
  })
})

describe('Item 8: Admin Table Pagination Dropdown [10, 15, 25, 50, 100]', () => {
  it('supports 10, 15, 25, 50, 100 options and resets page to 1 on change', async () => {
    const wrapper = mount(TablePaginationFooter, {
      localVue,
      propsData: { total: 40, activePage: 3, itemsPerPage: 10 },
      mocks: commonMocks('th')
    })
    const values = wrapper.findAll('select.admin-page-size option').wrappers.map(o => Number(o.element.value))
    expect(values).toEqual([10, 15, 25, 50, 100])
    await wrapper.find('select.admin-page-size').setValue('25')
    expect(wrapper.emitted('update:itemsPerPage')[0]).toEqual([25])
    expect(wrapper.emitted('update:activePage')[0]).toEqual([1])
    wrapper.destroy()
  })

  it('enables TablePaginationFooter page-size selector in AdminTable, NewsTable, SubmissionTable, OrderTable, UsersTable', () => {
    const fs = require('fs')
    const path = require('path')
    for (const file of ['AdminTable.vue', 'NewsTable.vue', 'SubmissionTable.vue', 'OrderTable.vue', 'UsersTable.vue']) {
      const src = fs.readFileSync(path.resolve(__dirname, `../../../src/views/Admin/components/table/${file}`), 'utf8')
      expect(src).toContain('TablePaginationFooter')
      expect(src).not.toContain(':show-page-size="false"')
    }
  })
})

describe('Items 2, 9, 10: Artist submissions cohort filter, direct Pending edit, and visible mobile Edit button', () => {
  it('hides closed rounds in ArtistSubmissions unless the artist really submitted to them (no history toggle)', () => {
    const openSub = { _id: 's6', title: [{ key: 'th', value: 'รุ่นที่ 06' }], create: { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) }, assignments: [] }
    const closedSub = { _id: 's5', title: [{ key: 'th', value: 'รุ่นที่ 05' }], create: { startAt: '2025-01-01', endAt: '2025-02-01' }, assignments: [] }
    const wrapper = shallowMount(ArtistSubmissions, {
      localVue,
      created() {},
      mocks: {
        ...commonMocks('th'),
        $route: { name: 'ArtistSubmissions' },
        $router: { push: jest.fn() },
        $store: {
          getters: { 'submission/submissions': [openSub, closedSub], 'auth/userId': 'u1' },
          dispatch: jest.fn()
        }
      }
    })
    expect(wrapper.vm.displayedSubmissions.map(s => s._id)).toEqual(['s6'])
    expect(wrapper.vm.showClosedHistory).toBeUndefined()
    const closedWithMine = { ...closedSub, _id: 's4', assignments: [{ artworks: [{ owner: 'u1' }] }] }
    wrapper.vm.$store.getters['submission/submissions'].push(closedWithMine)
    expect(wrapper.vm.hasMySubmittedWork(closedWithMine)).toBe(true)
    expect(wrapper.vm.hasMySubmittedWork(closedSub)).toBe(false)
    wrapper.destroy()
  })

  it('allows direct Edit button on open Pending submission as well as Rejected', () => {
    const openDates = { startAt: new Date(Date.now() - 86400000), endAt: new Date(Date.now() + 86400000) }
    const pendingArtwork = { _id: 'w1', owner: 'u1', title: [{ key: 'th', value: 'ชิ้นที่ 1' }], status: { title: [{ key: 'en', value: 'Pending' }] } }
    const submission = {
      _id: 's6',
      artist: ['u1'],
      create: openDates,
      assignments: [{ _id: 'a1', title: [{ key: 'th', value: 'งาน 1' }], isAssigned: true, create: openDates, artworks: [pendingArtwork] }]
    }
    const wrapper = mount(ArtistSubmissionsDetail, {
      localVue,
      created() {},
      propsData: { id: 's6' },
      data: () => ({ expandedAssignmentId: 'a1' }),
      mocks: {
        ...commonMocks('th'),
        $route: { params: { id: 's6' } },
        $store: { getters: { 'submission/submissions': [submission], 'auth/userId': 'u1' } }
      },
      stubs: { CIcon: true, SubmissionModal: true, ArtworkViewModal: true, SubmissionEditModal: true }
    })
    expect(wrapper.find('.btn-edit-submission-work').exists()).toBe(true)
    wrapper.destroy()
  })

  it('exposes always-visible Edit/Delete action buttons on CardArtwork in private artist view without duplicate footer button', () => {
    const wrapper = mount(CardArtwork, {
      localVue,
      propsData: {
        isPublic: false,
        artworks: [{ _id: 'a1', title: [{ key: 'th', value: 'งาน 1' }], status: { approval: { title: [{ key: 'en', value: 'Pending' }] }, sale: { title: [{ key: 'en', value: 'Available' }] } } }]
      },
      mocks: {
        ...commonMocks('th'),
        $router: { push: jest.fn() },
        $store: { getters: { 'cart/isInCart': () => false } }
      },
      stubs: { CIcon: true, CModal: true, 'router-link': true }
    })
    expect(wrapper.find('.mobile-edit-btn').exists()).toBe(false)
    expect(wrapper.find('.action-buttons-group .edit-btn').exists()).toBe(true)
    expect(wrapper.find('.action-buttons-group .delete-btn').exists()).toBe(true)
    wrapper.destroy()
  })
})
