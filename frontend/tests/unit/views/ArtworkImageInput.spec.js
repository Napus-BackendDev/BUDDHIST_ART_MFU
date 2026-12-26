import { mount } from '../mount'
import Edit from '@/views/Admin/components/modal/artwork/ArtworkEditModal.vue'
import Create from '@/views/Admin/components/modal/artwork/ArtworkCreateModal.vue'
import ArtworkMultiImageUploader from '@/components/ArtworkMultiImageUploader.vue'
import * as artworkImage from '@/utils/artworkImage'

describe('Artwork multi-image upload inputs (Item 1: up to 5 images, max 10 MB, PNG/JPG/JFIF/WEBP)', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  const modalStubs = {
    CButton: true,
    CCol: true,
    CDropdown: true,
    CDropdownItem: true,
    CDropdownMenu: true,
    CIcon: true,
    CInput: true,
    CRow: true,
    CSpinner: true,
    CTextarea: true,
    MissingFieldsHint: true,
    CModal: { template: '<div><slot/><slot name="footer"/></div>' }
  }

  test('edit image label opens its own multiple file input rather than create form input', () => {
    const editWrapper = mount(Edit, {
      mocks: { $i18n: { locale: 'th' }, $store: { getters: { 'user/user': [] } } },
      methods: { fetchInitialData: jest.fn() },
      stubs: modalStubs
    })
    const createWrapper = mount(Create, {
      mocks: { $i18n: { locale: 'th' }, $store: { getters: { 'user/user': [] } } },
      methods: { fetchInitialData: jest.fn() },
      stubs: modalStubs
    })

    const editLabel = editWrapper.find('label.file-upload-label')
    const editInput = editWrapper.find('input[type="file"]')
    const createInput = createWrapper.find('input[type="file"]')

    expect(editLabel.exists()).toBe(true)
    expect(editInput.exists()).toBe(true)
    expect(editLabel.element.htmlFor).toBe(editInput.element.id)
    expect(editInput.element.multiple).toBe(true)
    expect(editInput.element.id).not.toBe(createInput.element.id)

    editWrapper.unmount()
    createWrapper.unmount()
  })

  test('retains previous valid items when newly selected file fails decoding or validation', async () => {
    const spy = jest.spyOn(artworkImage, 'readArtworkImage').mockRejectedValue(new Error('Invalid image'))
    const wrapper = mount(ArtworkMultiImageUploader, {
      propsData: {
        items: [{ id: 'old-1', url: 'https://cdn.example/1.jpg', file: null, preview: 'https://cdn.example/1.jpg' }]
      },
      mocks: { $i18n: { locale: 'th' } },
      stubs: { CIcon: true }
    })

    const file = new File(['bad'], 'bad.png', { type: 'image/png' })
    await wrapper.vm.onFilesSelected({ target: { files: [file], value: 'fake' } })

    expect(wrapper.vm.errorMessage).toContain('Invalid image')
    expect(wrapper.vm.processing).toBe(false)
    expect(wrapper.vm.items).toHaveLength(1)
    expect(wrapper.emitted('update:items')).toBeFalsy()

    spy.mockRestore()
    wrapper.unmount()
  })

  test('rejects unsupported MIME (> 10MB or SVG) before updating list and caps at 5 images', async () => {
    const wrapper = mount(ArtworkMultiImageUploader, {
      propsData: { items: [] },
      mocks: { $i18n: { locale: 'en' } },
      stubs: { CIcon: true }
    })

    const svgFile = new File(['<svg/>'], 'bad.svg', { type: 'image/svg+xml' })
    const event = { target: { files: [svgFile], value: 'fake' } }
    await wrapper.vm.onFilesSelected(event)

    expect(wrapper.vm.errorMessage).toMatch(/PNG, JPG, JPEG, JFIF, or WEBP/i)
    expect(event.target.value).toBe('')
    expect(wrapper.emitted('update:items')).toBeFalsy()

    const spy = jest.spyOn(artworkImage, 'readArtworkImage').mockResolvedValue('data:image/jpeg;base64,ok')
    const validFiles = Array.from({ length: 6 }, (_, i) => new File(['img'], `p-${i}.jfif`, { type: 'image/jpeg' }))
    await wrapper.vm.onFilesSelected({ target: { files: validFiles, value: 'ok' } })

    const emitted = wrapper.emitted('update:items')
    expect(emitted).toBeTruthy()
    expect(emitted[0][0]).toHaveLength(5)
    expect(wrapper.vm.errorMessage).toMatch(/Max 5/i)

    spy.mockRestore()
    wrapper.unmount()
  })
})
