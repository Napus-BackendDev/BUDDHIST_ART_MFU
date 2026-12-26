import { h } from 'vue'
import { shallowMount } from '../mount'
import {
  MAX_NEWS_IMAGES,
  NEWS_GALLERY_PAGE_SIZE,
  NEWS_UPLOAD_BATCH_MAX_BYTES,
  takeAllowedNewsFiles,
  buildNewsUploadBatches
} from '@/utils/newsImages'

jest.doMock('@/service/api', () => ({ __esModule: true, default: {} }))
jest.doMock('@/components/RichTextEditor.vue', () => ({ __esModule: true, default: { render: () => h('div') } }))
jest.doMock('quill/dist/quill.snow.css', () => ({}))

const NewsCreateModal = require('@/views/Admin/components/modal/news/NewsCreateModal.vue').default
const NewsEditModal = require('@/views/Admin/components/modal/news/NewsEditModal.vue').default
const NewsView = require('@/views/Admin/News.vue').default

const makeSizedFile = (name, sizeBytes, type = 'image/jpeg') => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: sizeBytes })
  return f
}

test('news image constants use 12 max images (including cover) and 6 per gallery page', () => {
  expect(MAX_NEWS_IMAGES).toBe(12)
  expect(NEWS_GALLERY_PAGE_SIZE).toBe(6)
})

test('takeAllowedNewsFiles enforces 12-image cap including existing cover/gallery and supports .jfif', () => {
  const files = [
    ...Array.from({ length: 10 }, (_, idx) => makeSizedFile(`photo-${idx + 1}.jpg`, 1024)),
    makeSizedFile('photo-11.jfif', 1024, ''),
    makeSizedFile('photo-12.png', 1024, 'image/png'),
    makeSizedFile('photo-13.jpg', 1024)
  ]

  // When 2 existing images already exist, only 10 new images are accepted (total = 12)
  const editRes = takeAllowedNewsFiles(files, 2, 0)
  expect(editRes.accepted).toHaveLength(10)
  expect(editRes.rejectedCount).toBe(3)

  // Fresh news accepts 12 including .jfif with blank MIME
  const createRes = takeAllowedNewsFiles(files, 0, 0)
  expect(createRes.accepted).toHaveLength(12)
  expect(createRes.accepted[10].name).toBe('photo-11.jfif')
  expect(createRes.rejectedCount).toBe(1)
})

test('buildNewsUploadBatches splits large 12-image sets (> 24 MB combined) without any combined total ceiling while preserving cover order', () => {
  // 12 images x 6 MiB each = 72 MiB total combined size
  const images = Array.from({ length: 12 }, (_, idx) => makeSizedFile(`big-${idx + 1}.jpg`, 6 * 1024 * 1024))
  const batches = buildNewsUploadBatches(images, 2, NEWS_UPLOAD_BATCH_MAX_BYTES)

  // Every batch stays <= 12 MiB and all 12 images are preserved with big-3 (index 2) moved first as cover
  expect(batches.length).toBe(6)
  expect(batches[0].files[0].name).toBe('big-3.jpg')
  expect(batches[0].newCoverIndex).toBe(0)
  for (let i = 1; i < batches.length; i++) {
    expect(batches[i].newCoverIndex).toBeNull()
  }
  const uploadedNames = batches.flatMap(b => b.files.map(f => f.name))
  expect(uploadedNames).toHaveLength(12)
  expect(new Set(uploadedNames).size).toBe(12)
})

test('NewsCreateModal and NewsEditModal clamp uploads at 12 and warn on overflow', () => {
  const origFileReader = global.FileReader
  global.FileReader = class {
    readAsDataURL() {
      if (this.onload) this.onload({ target: { result: 'data:image/png;base64,ok' } })
    }
  }
  try {
    const createW = shallowMount(NewsCreateModal, {
      propsData: { show: true },
      mocks: { $i18n: { locale: 'th' } },
      stubs: { CModal: true, CRow: true, CCol: true, CInput: true, CIcon: true, LoadingButton: true }
    })
    expect(createW.text()).toContain('สูงสุด 12 รูป รวมภาพหน้าปก')
    const fourteenFiles = Array.from({ length: 14 }, (_, i) => makeSizedFile(`img-${i + 1}.jpg`, 1024))
    createW.vm.handleMultipleFileUpload({ target: { files: fourteenFiles, value: 'x' } })
    expect(createW.vm.form.images).toHaveLength(12)
    expect(createW.vm.imageLimitWarning).toContain('12')
    createW.unmount()

    const editW = shallowMount(NewsEditModal, {
      propsData: { show: true, news: { _id: 'n1', title: [], description: [], images: ['e1.jpg', 'e2.jpg', 'e3.jpg'] } },
      mocks: { $i18n: { locale: 'en' } },
      stubs: { CModal: true, CRow: true, CCol: true, CInput: true, CIcon: true, LoadingButton: true }
    })
    editW.vm.handleMultipleFileUpload({ target: { files: fourteenFiles, value: 'x' } })
    expect(editW.vm.form.images).toHaveLength(9)
    expect(editW.vm.totalImagesCount).toBe(12)
    expect(editW.vm.imageLimitWarning).toContain('12')
    editW.unmount()
  } finally {
    global.FileReader = origFileReader
  }
})

test('Admin News.vue uploads > 24 MB across batches preserving cover without dropping files', async () => {
  const images = Array.from({ length: 12 }, (_, idx) => makeSizedFile(`batch-${idx + 1}.jpg`, 5 * 1024 * 1024)) // 60 MiB combined
  const uploadedCounts = []
  const dispatch = jest.fn(async (action, arg) => {
    if (action === 'news/create') return { data: { data: { _id: 'n-60mb', images: [] } } }
    if (action === 'news/upload') {
      const count = arg.getAll('images').length
      uploadedCounts.push({ count, cover: arg.get('newCoverIndex') })
      return { data: { data: { _id: 'n-60mb', images: Array(count).fill('x') } } }
    }
    return {}
  })
  const vm = {
    saving: false,
    showCreateModal: true,
    showEditModal: false,
    selectedNews: null,
    $i18n: { locale: 'th' },
    $store: { dispatch, commit: jest.fn() },
    fetchNews: jest.fn()
  }

  await NewsView.methods.handleSaveNews.call(vm, {
    title: [{ key: 'th', value: 'ทดสอบ 60MB' }],
    description: [{ key: 'th', value: '<p>content</p>' }],
    _images: images,
    newCoverIndex: 0
  })

  expect(uploadedCounts.reduce((sum, b) => sum + b.count, 0)).toBe(12)
  expect(uploadedCounts[0].cover).toBe('0')
  expect(uploadedCounts.slice(1).every(b => b.cover === null)).toBe(true)
  expect(vm.showCreateModal).toBe(false)
})
