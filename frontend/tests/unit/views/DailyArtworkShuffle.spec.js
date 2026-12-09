import { createLocalVue, shallowMount } from '@vue/test-utils'
import Coreui from '@coreui/vue-pro'
import Artworks from '@/views/page/Artworks.vue'
import SectionFeaturedHome from '@/views/page/components/SectionFeaturedHome.vue'
import SectionStudentShowcase from '@/views/page/components/SectionStudentShowcase.vue'
import * as artworkPurchase from '@/utils/artworkPurchase'
const {
  getDailyVisitSeed,
  seededShuffle,
  selectFeaturedHomeArtworks
} = artworkPurchase

const localVue = createLocalVue()
localVue.use(Coreui)

const status = (en, th = en) => ({ title: [{ key: 'en', value: en }, { key: 'th', value: th }] })
const getName = (lang, item) => {
  if (!item) return ''
  if (typeof item === 'string') return item
  const field = item.title || item.name
  if (Array.isArray(field)) {
    return (field.find(v => v.key === lang) || field[0] || {}).value || ''
  }
  return ''
}

const makeArt = (id, overrides = {}) => ({
  _id: id,
  title: [{ key: 'th', value: `ผลงาน ${id}` }, { key: 'en', value: `Work ${id}` }],
  price: 12000,
  createdAt: '2026-12-01T10:00:00.000Z',
  status: { approval: status('Approved'), sale: status('Available') },
  category: { title: [{ key: 'en', value: 'Painting' }, { key: 'th', value: 'จิตรกรรม' }] },
  courseLevel: '06',
  academicYear: '2569',
  views: 1,
  ...overrides
})

describe('Daily Artwork Shuffle (1 shuffle per Bangkok day, equal mix)', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
    window.sessionStorage.clear()
  })

  test('V1: getDailyVisitSeed returns YYYY-MM-DD in Asia/Bangkok (UTC+7) regardless of sessionStorage', () => {
    const beforeMidnightBkk = new Date('2026-12-09T16:59:59.000Z') // 2026-12-09 23:59:59 BKK
    const afterMidnightBkk = new Date('2026-12-09T17:00:00.000Z')  // 2026-12-10 00:00:00 BKK

    window.sessionStorage.setItem('ba_home_visit_seed', '2026-12-09:oldnonce')
    expect(getDailyVisitSeed('', beforeMidnightBkk)).toBe('2026-12-09')
    window.sessionStorage.clear()
    expect(getDailyVisitSeed('', beforeMidnightBkk)).toBe('2026-12-09')
    expect(getDailyVisitSeed('artworks', beforeMidnightBkk)).toBe('2026-12-09:artworks')
    expect(getDailyVisitSeed('artworks', afterMidnightBkk)).toBe('2026-12-10:artworks')
  })

  test('V2: seededShuffle is deterministic for the same day/input order and mixes purchasable & non-purchasable equally', () => {
    const items = Array.from({ length: 16 }, (_, i) => makeArt(`art-${String(i).padStart(2, '0')}`, {
      status: {
        approval: status('Approved'),
        sale: status(i < 8 ? 'Sold Out' : 'Available')
      },
      views: i * 50
    }))

    const day1A = seededShuffle(items, '2026-12-09:artworks').map(a => a._id)
    const day1B = seededShuffle([...items].reverse(), '2026-12-09:artworks').map(a => a._id)
    const day2 = seededShuffle(items, '2026-12-10:artworks').map(a => a._id)

    expect(day1A).toEqual(day1B)
    expect(day1A).not.toEqual(day2)
    // Not grouped all Sold Out before or after all Available
    const firstEightSoldCount = day1A.slice(0, 8).filter(id => parseInt(id.split('-')[1], 10) < 8).length
    expect(firstEightSoldCount).toBeGreaterThan(0)
    expect(firstEightSoldCount).toBeLessThan(8)
  })

  test('V2: selectFeaturedHomeArtworks and SectionStudentShowcase do not prioritize purchasable or high-view artworks', () => {
    const items = Array.from({ length: 20 }, (_, i) => makeArt(`home-${String(i).padStart(2, '0')}`, {
      status: {
        approval: status('Approved'),
        sale: status(i < 10 ? 'Exhibition' : 'Available')
      },
      views: i === 19 ? 9999 : i
    }))

    const featured = selectFeaturedHomeArtworks(items, getName, '2026-12-09', 4)
    expect(featured).toHaveLength(4)
    // At least one non-purchasable or varied mix across seeds
    const hasExhibitionAcrossSeeds = ['2026-12-09', '2026-12-10', '2026-12-11'].some(seed =>
      selectFeaturedHomeArtworks(items, getName, seed, 4).some(a => getName('en', a.status.sale) === 'Exhibition')
    )
    expect(hasExhibitionAcrossSeeds).toBe(true)

    const wrapper = shallowMount(SectionStudentShowcase, {
      localVue,
      mounted() {},
      mocks: {
        $i18n: { locale: 'th' },
        getName,
        $router: { push: jest.fn() },
        $store: { getters: { 'artwork/artworks': items } }
      }
    })
    const showcaseIds = wrapper.vm.filteredStudentWorks.map(a => a._id)
    expect(showcaseIds).toHaveLength(12)
    const exhibitionInShowcase = wrapper.vm.filteredStudentWorks.filter(
      a => getName('en', a.status.sale) === 'Exhibition'
    )
    expect(exhibitionInShowcase.length).toBeGreaterThan(0)
    wrapper.destroy()

    const featuredWrapper = shallowMount(SectionFeaturedHome, {
      localVue,
      mounted() {},
      mocks: {
        $i18n: { locale: 'th' },
        getName,
        $router: { push: jest.fn() },
        $store: { getters: { 'artwork/artworks': items, 'auth/role': '' } }
      }
    })
    expect(featuredWrapper.vm.filteredArtworks).toHaveLength(4)
    featuredWrapper.destroy()
  })

  test('V3: Artworks.vue defaults to daily shuffle in both /artworks and /archive, stays stable on repeat, changes on next day, and keeps newest/oldest sort', () => {
    const items = Array.from({ length: 12 }, (_, i) => makeArt(`gal-${String(i).padStart(2, '0')}`, {
      createdAt: new Date(Date.UTC(2026, 11, 1 + i)).toISOString(),
      postTermSale: i >= 6
        ? { applicable: true, mode: 'display_only', decision: 'display_only', initialSaleEndsAt: '2025-01-01T00:00:00.000Z' }
        : { applicable: false }
    }))

    const mountGallery = (archiveMode = false) => shallowMount(Artworks, {
      localVue,
      propsData: { archiveMode },
      created() {},
      mounted() {},
      mocks: {
        $i18n: { locale: 'th' },
        getName,
        $route: { path: archiveMode ? '/archive' : '/artworks', query: {} },
        $router: { replace: jest.fn().mockResolvedValue() },
        $store: { getters: { 'artwork/artworks': items } }
      }
    })

    let currentDay = '2026-12-09'
    jest.spyOn(artworkPurchase, 'getDailyVisitSeed').mockImplementation(
      (scope = '') => (scope ? `${currentDay}:${scope}` : currentDay)
    )

    const artworksWrapper = mountGallery(false)
    expect(artworksWrapper.vm.filters.sort).toBe('daily')
    const day1OrderA = artworksWrapper.vm.filteredArtworks.map(a => a._id)
    const day1OrderB = artworksWrapper.vm.filteredArtworks.map(a => a._id)
    expect(day1OrderA).toEqual(day1OrderB)
    expect(day1OrderA).toHaveLength(6)

    // Next day changes order
    currentDay = '2026-12-10'
    const day2Wrapper = mountGallery(false)
    const day2Order = day2Wrapper.vm.filteredArtworks.map(a => a._id)
    expect(day2Order).not.toEqual(day1OrderA)

    // Manual newest / oldest sort still works
    day2Wrapper.vm.filters.sort = 'newest'
    expect(day2Wrapper.vm.filteredArtworks.map(a => a._id)).toEqual([
      'gal-05', 'gal-04', 'gal-03', 'gal-02', 'gal-01', 'gal-00'
    ])
    day2Wrapper.vm.filters.sort = 'oldest'
    expect(day2Wrapper.vm.filteredArtworks.map(a => a._id)).toEqual([
      'gal-00', 'gal-01', 'gal-02', 'gal-03', 'gal-04', 'gal-05'
    ])

    // Archive mode also defaults to daily
    const archiveWrapper = mountGallery(true)
    expect(archiveWrapper.vm.filters.sort).toBe('daily')
    expect(archiveWrapper.vm.filteredArtworks).toHaveLength(6)

    artworksWrapper.destroy()
    day2Wrapper.destroy()
    archiveWrapper.destroy()
  })
})
