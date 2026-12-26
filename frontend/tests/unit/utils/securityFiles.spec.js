// OWASP audit 2026-12-23, group 3 in the browser: F-08 links, H-02 picture rules, H-05 external links.
import fs from 'fs'
import path from 'path'

const optional = file => { try { return require(`@/${file}`) } catch (error) { return {} } }
jest.doMock('@/store/store', () => ({ __esModule: true, default: { state: { sessionId: 'qa' }, getters: {}, dispatch: jest.fn() } }))

const API = 'https://api.example.test'
const link = (seconds, scope = 'p') => `/api/v1/media/${scope}${Math.floor(Date.now() / 1000 + seconds).toString(36)}.viewer/${'s'.repeat(43)}/account/a.png`
const src = file => fs.readFileSync(path.join(__dirname, '../../../src', file), 'utf8')
const files = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(item => {
  const full = path.join(dir, item.name)
  return item.isDirectory() ? files(full) : /\.(vue|js)$/.test(item.name) ? [full] : []
})
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('requests as the browser sends them', () => {
  let answer, Service
  beforeEach(() => {
    process.env.VUE_APP_API_URL = API
    jest.resetModules()
    Service = require('@/service/api').default
  })
  const send = async call => {
    // The app keeps its own axios instance, so the answer is given at the network layer.
    const xhr = { open: jest.fn(), send: jest.fn(), setRequestHeader: jest.fn(), getAllResponseHeaders: () => 'content-type: application/json', upload: {}, abort: jest.fn() }
    const Native = window.XMLHttpRequest
    window.XMLHttpRequest = jest.fn(() => xhr)
    try {
      const result = call()
      await flush()
      Object.assign(xhr, { readyState: 4, status: 200, statusText: 'OK', responseURL: API, response: JSON.stringify(answer || {}), responseText: JSON.stringify(answer || {}) })
      ;(xhr.onloadend || xhr.onreadystatechange).call(xhr)
      return { response: await result, body: xhr.send.mock.calls[0][0] }
    } finally { window.XMLHttpRequest = Native }
  }
  it('signs out with a body the server can read', async () => {
    const { body } = await send(() => Service.authen('logout', { sessionId: 'qa' }))
    expect(JSON.parse(body)).toEqual({})
  })
  it('gives signed links the address of the API', async () => {
    const own = link(600)
    answer = { data: [{ image: own, images: [own, 'https://drive.google.com/a'], nested: { text: `see ${own}` } }] }
    const { response } = await send(() => Service.artwork('get'))
    expect(response.data.data[0]).toEqual({ image: API + own, images: [API + own, 'https://drive.google.com/a'], nested: { text: `see ${own}` } })
  })
})

describe('expired picture links', () => {
  let Service, media, stop
  beforeEach(() => {
    jest.resetModules()
    Service = require('@/service/api').default
    media = optional('utils/mediaLinks')
    Service.media = jest.fn().mockResolvedValue({ data: { data: { url: `${API}${link(900)}` } } })
    stop = media.installMediaRenewal && media.installMediaRenewal()
    document.body.innerHTML = '<img>'
  })
  afterEach(() => stop && stop())
  const image = () => document.querySelector('img')
  it('are renewed once when a picture fails to load', async () => {
    const own = jest.fn(); image().addEventListener('error', own)
    const old = API + link(-60)
    image().setAttribute('src', old)
    image().dispatchEvent(new Event('error'))
    await flush()
    expect(Service.media).toHaveBeenCalledWith('renew', { url: old })
    expect(image().getAttribute('src')).toContain('/api/v1/media/p')
    expect(image().getAttribute('src')).not.toBe(old)
    expect(own).not.toHaveBeenCalled()
    image().dispatchEvent(new Event('error'))
    await flush()
    expect(Service.media).toHaveBeenCalledTimes(1)
    expect(own).toHaveBeenCalledTimes(1)
  })
  it('let the page show its fallback when they cannot be renewed', async () => {
    Service.media.mockRejectedValue(new Error('403'))
    const own = jest.fn(); image().addEventListener('error', own)
    image().setAttribute('src', API + link(-60))
    image().dispatchEvent(new Event('error'))
    await flush()
    expect(own).toHaveBeenCalledTimes(1)
  })
  it('leaves other pictures alone', async () => {
    const own = jest.fn(); image().addEventListener('error', own)
    for (const source of ['https://cdn.example/1.jpg', API + link(-60, 'd')]) {
      image().setAttribute('src', source)
      image().dispatchEvent(new Event('error'))
    }
    await flush()
    expect(own).toHaveBeenCalledTimes(2)
    expect(Service.media).not.toHaveBeenCalled()
  })
  it('renews a background picture before it is shown', async () => {
    const el = document.createElement('div')
    media.renewBackground.beforeMount(el, { value: API + link(600) })
    await flush()
    expect(Service.media).not.toHaveBeenCalled()
    media.renewBackground.updated(el, { value: API + link(-60), oldValue: '' })
    await flush()
    expect(el.style.backgroundImage).toContain('/api/v1/media/p')
  })
  it('are renewed before they open in a new tab', async () => {
    const open = jest.spyOn(window, 'open').mockImplementation(() => null)
    await require('@/utils/externalUrl').openSafeExternalUrl(API + link(-60))
    expect(Service.media).toHaveBeenCalledTimes(1)
    expect(open).toHaveBeenCalledWith(expect.stringContaining('/api/v1/media/p'), '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })
})

describe('H-05 links to other pages', () => {
  it('open http(s) only and cut the way back', () => {
    const { openSafeExternalUrl } = require('@/utils/externalUrl')
    const open = jest.spyOn(window, 'open').mockImplementation(() => null)
    for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'file:///c:/a', '', null]) expect(openSafeExternalUrl(bad)).toBe(false)
    expect(open).not.toHaveBeenCalled()
    expect(openSafeExternalUrl('https://example.test/a.png')).toBe(true)
    expect(open).toHaveBeenCalledWith('https://example.test/a.png', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })
  it('go through the helper everywhere', () => {
    const root = path.join(__dirname, '../../../src')
    for (const file of files(root)) {
      const text = fs.readFileSync(file, 'utf8')
      const name = path.relative(root, file).replace(/\\/g, '/')
      if (name !== 'utils/externalUrl.js') expect([name, /window\.open\(/.test(text)]).toEqual([name, false])
      for (const tag of text.match(/<a\s[^>]*target="_blank"[^>]*>/g) || []) expect([name, tag, /rel="noopener noreferrer"/.test(tag)]).toEqual([name, tag, true])
    }
  })
})

describe('H-02 pictures', () => {
  const file = (name, type, size = 10) => ({ name, type, size })
  it('follow the rule of the server', () => {
    const { imageFileIssue } = require('@/utils/imageFile')
    for (const [name, type] of [['a.jpg', 'image/jpeg'], ['a.JFIF', 'image/jpeg'], ['a.jfif', 'image/jfif'], ['a.png', 'image/png'], ['a.gif', 'image/gif'], ['a.webp', 'image/webp']]) {
      expect(imageFileIssue(file(name, type))).toBe('')
    }
    for (const [name, type] of [['a.svg', 'image/svg+xml'], ['a.png', 'image/svg+xml'], ['a.svg', 'image/png'], ['a.bmp', 'image/bmp'], ['a.png', '']]) {
      expect(imageFileIssue(file(name, type))).toBe('type')
    }
    expect(imageFileIssue(file('a.png', 'image/png', 10 * 1024 * 1024))).toBe('')
    expect(imageFileIssue(file('a.png', 'image/png', 10 * 1024 * 1024 + 1))).toBe('size')
  })
  it('are checked the same way by every form', () => {
    const { orderImageError } = require('@/utils/orderImage')
    const { paymentSlipIssue } = require('@/utils/paymentSlip')
    const { isNewsImageFile, takeAllowedNewsFiles } = require('@/utils/newsImages')
    const { readArtworkImage } = require('@/utils/artworkImage')
    const svg = file('a.svg', 'image/svg+xml'); const big = file('a.png', 'image/png', 11 * 1024 * 1024); const five = file('a.png', 'image/png', 5 * 1024 * 1024)
    expect([orderImageError(svg, 'en') !== '', orderImageError(big, 'en') !== '', orderImageError(five, 'en')]).toEqual([true, true, ''])
    expect([paymentSlipIssue(svg), paymentSlipIssue(big), paymentSlipIssue(five)]).toEqual(['type', 'size', ''])
    expect([isNewsImageFile(svg), isNewsImageFile(big), isNewsImageFile(five)]).toEqual([false, false, true])
    expect(takeAllowedNewsFiles([svg, big, five]).invalidCount).toBe(2)
    return Promise.all([svg, big].map(item => expect(readArtworkImage(item, 'en')).rejects.toThrow()))
  })
  it('refuses a wrong profile picture and offers only picture types', () => {
    const Modal = require('@/views/Artist/components/modal/EditProfileModal.vue').default
    const vm = { $i18n: { locale: 'en' }, validationError: '', localForm: { image: 'old' }, selectedFile: null, $refs: { fileInput: { value: 'x' } } }
    Modal.methods.onFileChange.call(vm, { target: { files: [file('a.svg', 'image/svg+xml')] } })
    expect([vm.validationError !== '', vm.selectedFile, vm.localForm.image]).toEqual([true, null, 'old'])
    for (const name of files(path.join(__dirname, '../../../src/views'))) expect([name, /accept="[^"]*image\/\*/.test(fs.readFileSync(name, 'utf8'))]).toEqual([name, false])
  })
  it('come only from services the server accepts', () => {
    const { imageLink } = require('@/utils/submissionArtworkImport')
    expect(imageLink('https://evil.example/a.png')).toBe('')
    expect(imageLink('http://169.254.169.254/latest')).toBe('')
    expect(imageLink('https://mfudrive.mfu.ac.th/s/abc')).toBe('https://mfudrive.mfu.ac.th/s/abc/download')
  })
})
