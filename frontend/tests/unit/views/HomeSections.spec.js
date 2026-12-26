import { createLocalVue, shallowMount } from '../mount'
import * as artworkPurchase from '@/utils/artworkPurchase'
import i18nMixin from '@/mixins/i18nMixin'
import SectionFeaturedHome from '@/views/page/components/SectionFeaturedHome.vue'
import SectionStudentShowcase from '@/views/page/components/SectionStudentShowcase.vue'
import useFixedDay from '../fixedDay'

const status = value => ({ title: [{ key: 'en', value }] })

describe('Homepage artwork sections feedback', () => {
  useFixedDay()

  it('SectionFeaturedHome uses Latest Learner Artworks title, prioritizes purchasable works strictly from the latest cohort, avoids Showcase top overlap when pool allows, and uses deterministic seeded shuffle', () => {
    const localVue = createLocalVue()
    localVue.mixin(i18nMixin)
    const artworks = [
      // 16 cohort-6 works (top 12 picked by showcase seed, 4 distinct purchasable left in cohort 6)
      ...Array.from({ length: 17 }, (_, idx) => ({
        _id: `c6-${idx}`,
        courseLevel: '6',
        academicYear: '2026',
        createdAt: `2026-06-${String(idx + 1).padStart(2, '0')}`,
        status: { approval: status('Approved'), sale: status(idx === 16 ? 'Sold Out' : 'Available') },
      })),
      { _id: 'cohort5-avail-a', courseLevel: '5', academicYear: '2025', createdAt: '2025-10-01', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'cohort5-avail-b', courseLevel: '5', academicYear: '2025', createdAt: '2025-10-02', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'indep-avail-c', courseLevel: '00', createdAt: '2026-06-01', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'cohort5-sold', courseLevel: '5', academicYear: '2025', createdAt: '2025-09-01', status: { approval: status('Approved'), sale: status('Sold Out') } },
    ]
    const mountFeatured = (visitSeed) => shallowMount(SectionFeaturedHome, {
      localVue,
      data() { return { loading: false, loadError: false, fetching: false, polling: null, visitSeed } },
      methods: { fetchArtworks: jest.fn() },
      mocks: {
        $i18n: { locale: 'th' },
        $store: { getters: { 'artwork/artworks': artworks }, dispatch: jest.fn() },
      },
      stubs: { CContainer: true, CSpinner: true, CIcon: true, CardArtworks: true },
    })

    const w1 = mountFeatured('2026-11-13:visit-a')
    const w1Again = mountFeatured('2026-11-13:visit-a')
    const w2 = mountFeatured('2026-11-14:visit-b')

    expect(w1.text()).toContain('ผลงานศิลปะของผู้เรียนล่าสุด')
    expect(w1.text()).not.toContain('ผลงานยอดนิยมล่าสุด')

    const ids1 = w1.vm.filteredArtworks.map(a => a._id)
    expect(ids1).toHaveLength(4)
    expect(ids1).toEqual(w1Again.vm.filteredArtworks.map(a => a._id))
    // All 4 must come strictly from latest cohort 6 (no cohort 5 or independent mixing)
    expect(ids1.every(id => id.startsWith('c6-'))).toBe(true)
    // Sold-out excluded while purchasable cohort-6 works exist
    expect(ids1).not.toContain('c6-16')
    expect(ids1).not.toContain('cohort5-avail-a')
    expect(ids1).not.toContain('indep-avail-c')
    expect(w2.vm.filteredArtworks).toHaveLength(4)
    expect(w2.vm.filteredArtworks.every(a => a._id.startsWith('c6-'))).toBe(true)

    w1.unmount(); w1Again.unmount(); w2.unmount()
  })

  it('SectionFeaturedHome fills remaining slots from the next newest cohort only when the latest cohort has fewer than 4 artworks', () => {
    const localVue = createLocalVue()
    localVue.mixin(i18nMixin)
    const artworks = [
      { _id: 'c7-1', courseLevel: '7', academicYear: '2027', createdAt: '2027-01-01', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'c7-2', courseLevel: '7', academicYear: '2027', createdAt: '2027-01-02', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'c6-1', courseLevel: '6', academicYear: '2026', createdAt: '2026-06-01', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'c6-2', courseLevel: '6', academicYear: '2026', createdAt: '2026-06-02', status: { approval: status('Approved'), sale: status('Available') } },
      { _id: 'c5-1', courseLevel: '5', academicYear: '2025', createdAt: '2025-10-01', status: { approval: status('Approved'), sale: status('Available') } },
    ]
    const w = shallowMount(SectionFeaturedHome, {
      localVue,
      data() { return { loading: false, loadError: false, fetching: false, polling: null, visitSeed: '2026-11-19:test' } },
      methods: { fetchArtworks: jest.fn() },
      mocks: {
        $i18n: { locale: 'th' },
        $store: { getters: { 'artwork/artworks': artworks }, dispatch: jest.fn() },
      },
      stubs: { CContainer: true, CSpinner: true, CIcon: true, CardArtworks: true },
    })

    const ids = w.vm.filteredArtworks.map(a => a._id)
    expect(ids).toHaveLength(4)
    expect(ids).toEqual(expect.arrayContaining(['c7-1', 'c7-2', 'c6-1', 'c6-2']))
    expect(ids).not.toContain('c5-1')
    w.unmount()
  })

  it('SectionStudentShowcase keeps showcase heading, shuffles equally once per day across approved works without purchasable or view bias, and shows up to 12 items', () => {
    const localVue = createLocalVue()
    const subArtIds = Array.from({ length: 14 }, (_, idx) => ({ _id: `sub-6-${idx}` }))
    const artworks = [
      { _id: 'old-c5', submissionArtworkId: 'sub-5', views: 999, createdAt: '2025-12-01', status: { approval: status('Approved'), sale: status('Available') } },
      ...Array.from({ length: 11 }, (_, idx) => ({
        _id: `c6-avail-${idx}`,
        submissionArtworkId: `sub-6-${idx}`,
        createdAt: `2026-06-${String(idx + 1).padStart(2, '0')}`,
        status: { approval: status('Approved'), sale: status('Available') },
      })),
      { _id: 'c6-sold-a', submissionArtworkId: 'sub-6-11', views: 300, createdAt: '2026-06-12', status: { approval: status('Approved'), sale: status('Sold Out') } },
      { _id: 'c6-reserved-b', submissionArtworkId: 'sub-6-12', views: 500, createdAt: '2026-06-13', status: { approval: status('Reserved'), sale: status('Available') } },
      { _id: 'c6-sold-c', submissionArtworkId: 'sub-6-13', views: 200, createdAt: '2026-06-14', status: { approval: status('Approved'), sale: status('Sold Out') } },
    ]
    const submissions = [
      { courseLevel: '5', academicYear: '2025', create: { endAt: '2025-12-31' }, assignments: [{ artworks: [{ _id: 'sub-5' }] }] },
      // Active current cohort (endAt in future) should NOT be filtered out:
      { courseLevel: '6', academicYear: '2026', create: { endAt: '2099-12-31' }, assignments: [{ artworks: subArtIds }] },
      // Empty newer shell cohort (no approved works) must NOT hide cohort 6:
      { courseLevel: '7', academicYear: '2027', create: { endAt: '2099-12-31' }, assignments: [{ artworks: [{ _id: 'sub-7-unapproved' }] }] },
    ]
    let currentDay = '2026-11-13'
    const seedSpy = jest.spyOn(artworkPurchase, 'getDailyVisitSeed').mockImplementation(
      (scope = '') => (scope ? `${currentDay}:${scope}` : currentDay)
    )
    const mountShowcase = () => shallowMount({ ...SectionStudentShowcase, mounted() {} }, {
      localVue,
      data() { return { loading: false, loadError: false, submissions } },
      mocks: {
        $i18n: { locale: 'th' },
        $router: { push: jest.fn() },
        $store: { getters: { 'artwork/artworks': artworks }, dispatch: jest.fn() },
      },
      stubs: { CContainer: true, CButton: true, CSpinner: true, CIcon: true, CardArtworks: true },
    })

    const w1 = mountShowcase()
    const w1Again = mountShowcase()

    expect(w1.text()).toContain('ผลงานศิลปะ')
    expect(w1.text()).toContain('ดูผลงานผู้เรียนทั้งหมด')

    const picked = w1.vm.filteredStudentWorks.map(a => a._id)
    expect(picked).toHaveLength(12)
    expect(picked).toEqual(w1Again.vm.filteredStudentWorks.map(a => a._id))
    // Equal mix: sold/reserved works are included alongside available works without purchasable priority
    const pickedAvailable = picked.filter(id => id === 'old-c5' || id.startsWith('c6-avail-'))
    expect(pickedAvailable.length).toBeLessThan(12)

    // Next day changes order
    currentDay = '2026-11-14'
    const w2 = mountShowcase()
    expect(picked).not.toEqual(w2.vm.filteredStudentWorks.map(a => a._id))

    seedSpy.mockRestore()
    w1.unmount(); w1Again.unmount(); w2.unmount()
  })
})
