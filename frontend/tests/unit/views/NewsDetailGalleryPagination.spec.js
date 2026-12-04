import { createLocalVue, shallowMount } from '@vue/test-utils'
import NewsDetail from '@/views/page/NewsDetail.vue'
import i18nMixin from '@/mixins/i18nMixin'

const mountDetail = (images, locale = 'th') => {
  const localVue = createLocalVue()
  localVue.mixin(i18nMixin)
  return shallowMount({ ...NewsDetail, created() {}, watch: {} }, {
    localVue,
    data: () => ({
      loading: false,
      currentNews: {
        title: [{ key: 'th', value: 'ข่าวทดสอบแกลเลอรี' }, { key: 'en', value: 'QA Gallery News' }],
        description: [],
        images
      }
    }),
    mocks: { $i18n: { locale }, $store: { getters: {} }, $router: { push: jest.fn() } },
    stubs: {
      CContainer: { template: '<main><slot /></main>' },
      CRow: { template: '<div class="row"><slot /></div>' },
      CCol: { template: '<div class="col"><slot /></div>' },
      CIcon: true,
      CButton: true
    }
  })
}

test('splits 12 news gallery images into 6-6 pages with working pagination and global lightbox index', async () => {
  const images = Array.from({ length: 12 }, (_, idx) => `https://example.com/news-${idx + 1}.jpg`)
  const wrapper = mountDetail(images, 'th')

  // Page 1 shows first 6 images
  let galleryButtons = wrapper.findAll('button.gallery-open')
  expect(galleryButtons.length).toBe(6)
  expect(galleryButtons.at(0).find('img').attributes('src')).toBe('https://example.com/news-1.jpg')
  expect(galleryButtons.at(5).find('img').attributes('src')).toBe('https://example.com/news-6.jpg')

  // Pagination controls show 2 pages
  const pagination = wrapper.find('.gallery-pagination')
  expect(pagination.exists()).toBe(true)
  expect(pagination.text()).toContain('1 / 2')
  expect(pagination.text()).toContain('12')

  const pageButtons = pagination.findAll('.pagination-num-btn')
  expect(pageButtons.length).toBe(2)

  // Click page 2 -> shows remaining 6 images (7..12)
  await pageButtons.at(1).trigger('click')
  galleryButtons = wrapper.findAll('button.gallery-open')
  expect(galleryButtons.length).toBe(6)
  expect(galleryButtons.at(0).find('img').attributes('src')).toBe('https://example.com/news-7.jpg')
  expect(galleryButtons.at(5).find('img').attributes('src')).toBe('https://example.com/news-12.jpg')
  expect(galleryButtons.at(0).attributes('aria-label')).toContain('ดูภาพที่ 7')

  // Clicking first image on page 2 opens lightbox at global index 6 (7 / 12)
  await galleryButtons.at(0).trigger('click')
  expect(wrapper.vm.showZoom).toBe(true)
  expect(wrapper.vm.selectedIndex).toBe(6)
  expect(wrapper.find('.lightbox-counter').text()).toBe('7 / 12')

  wrapper.destroy()
})

test('hides gallery pagination when news has 6 or fewer images', () => {
  const images = Array.from({ length: 6 }, (_, idx) => `https://example.com/news-${idx + 1}.jpg`)
  const wrapper = mountDetail(images, 'en')

  expect(wrapper.findAll('button.gallery-open').length).toBe(6)
  expect(wrapper.find('.gallery-pagination').exists()).toBe(false)

  wrapper.destroy()
})
