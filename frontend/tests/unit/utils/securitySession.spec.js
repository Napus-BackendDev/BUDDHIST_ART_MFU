// OWASP audit 2026-12-23: H-04 (one sign-out, 401/403 handling) and the client side of F-04.
import fs from 'fs'
import path from 'path'

const src = file => fs.readFileSync(path.resolve(__dirname, '../../../src', file), 'utf8')

describe('sign-out and live connection', () => {
  let store, Service, sockets, io
  const signIn = () => {
    localStorage.setItem('objs', JSON.stringify({ sessionId: 'qa-session', accounts: 'qa-user', role: 'Customer' }))
    store.dispatch('auth/supportReload')
  }

  beforeEach(() => {
    jest.resetModules()
    localStorage.clear()
    window.history.replaceState({}, '', '/')
    sockets = []
    io = jest.fn((url, options) => {
      const handlers = {}
      const socket = {
        options, handlers, connected: false,
        on: (name, handler) => { handlers[name] = handler },
        off: jest.fn(), disconnect: jest.fn(), connect: jest.fn()
      }
      sockets.push(socket)
      return socket
    })
    jest.doMock('socket.io-client', () => ({ io }))
    jest.doMock('@/service/api', () => ({ __esModule: true, default: { authen: jest.fn().mockResolvedValue({}) } }))
    jest.doMock('@/router/index.js', () => ({ __esModule: true, default: { currentRoute: { value: { query: {}, path: '/' } }, push: jest.fn().mockResolvedValue() } }))
    Service = require('@/service/api').default
    store = require('@/store/store').default
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    jest.spyOn(console, 'error').mockImplementation(() => {}) // jsdom cannot follow location.href
  })
  afterEach(() => {
    store.dispatch('realtime/stop')
    jest.restoreAllMocks()
    localStorage.clear()
  })

  // F-01: the server refuses the dashboard numbers to accounts without overview:view, so the page must not ask for them.
  test.each([
    ['Reviewer', { submissions: 'view' }, 0],
    ['Staff', { users: 'edit' }, 0],
    ['Staff', { overview: 'view' }, 1],
    ['Admin', {}, 1]
  ])('%s with %j asks for the dashboard numbers %i time(s) after a change', async (role, permissions, times) => {
    localStorage.setItem('objs', JSON.stringify({ sessionId: 'qa-session', accounts: 'qa-user', role, permissions }))
    store.dispatch('auth/supportReload')
    window.history.replaceState({}, '', '/admin/submissions')
    Service.user = jest.fn().mockResolvedValue({ data: { data: [] } })
    Service.dashboard = jest.fn().mockResolvedValue({ data: { data: {} } })
    await store.dispatch('realtime/refresh', { resource: 'user' })
    expect(Service.dashboard).toHaveBeenCalledTimes(times)
  })

  it('opens no connection for visitors and lets the browser add the cookie for signed-in accounts', () => {
    store.dispatch('realtime/start')
    expect(io).not.toHaveBeenCalled()
    signIn()
    store.dispatch('realtime/start')
    expect(sockets[0].options.withCredentials).toBe(true)
    expect(sockets[0].options.auth).toBeUndefined()
  })

  it('a second sign-in replaces the connection of the first', () => {
    signIn()
    store.dispatch('realtime/start')
    store.dispatch('realtime/start')
    expect(sockets).toHaveLength(2)
    expect(sockets[0].disconnect).toHaveBeenCalled()
  })

  it('tries again when the service is unavailable, not when the session was refused', () => {
    jest.useFakeTimers()
    signIn()
    store.dispatch('realtime/start')
    sockets[0].handlers.connect_error(new Error('unauthorized'))
    jest.advanceTimersByTime(11000)
    expect(sockets[0].connect).not.toHaveBeenCalled()
    sockets[0].handlers.connect_error(new Error('unavailable'))
    jest.advanceTimersByTime(11000)
    expect(sockets[0].connect).toHaveBeenCalledTimes(1)
    jest.useRealTimers()
  })

  it.each([[true], [false]])('logout revokes the token and clears everything personal (server answers: %p)', async answers => {
    if (!answers) Service.authen.mockRejectedValue(new Error('offline'))
    signIn()
    store.dispatch('realtime/start')
    store.commit('cart/ADD_TO_CART', { _id: 'qa-art', price: 100 })
    store.commit('cart/SET_LAST_ORDER', { _id: 'qa-order' })
    store.commit('auth/postLoginContext', { redirect: '/payment' })
    localStorage.setItem('pendingCheckout', '{"redirect":"/payment"}')

    const done = store.dispatch('auth/logout')
    expect(localStorage.getItem('objs')).toBe(null) // cleared before the server answers
    await done

    expect(Service.authen).toHaveBeenCalledWith('logout', { sessionId: 'qa-session' })
    expect(store.state.sessionId).toBe(null)
    expect(store.state.auth).toMatchObject({ userId: null, role: null, permissions: null, postLoginContext: null })
    expect(store.state.cart).toMatchObject({ items: [], lastOrder: null, showCart: false })
    expect(localStorage.getItem('cartItems')).toBe(null)
    expect(localStorage.getItem('pendingCheckout')).toBe(null)
    expect(sockets[0].disconnect).toHaveBeenCalled()
  })

  it('removes the token that earlier versions left in the browser', () => {
    localStorage.setItem('objs', JSON.stringify({ xAccessToken: 'old-token', accounts: 'qa-user', role: 'Admin' }))
    store.dispatch('auth/supportReload')
    expect(localStorage.getItem('objs')).toBe(null)
    expect(store.state.auth).toMatchObject({ userId: null, role: null })
    expect(JSON.stringify(store.state)).not.toContain('old-token')
  })

  it('keeps only the account, the rights and the session number after sign-in', async () => {
    Service.authen.mockResolvedValue({ data: { data: { _id: 'qa-user', role: 'Customer', permissions: {}, sessionId: 'qa-session', studentId: 'QA-1' } } })
    await store.dispatch('auth/onGoogleLogin', { token: 'google-id-token' })
    expect(Object.keys(JSON.parse(localStorage.getItem('objs'))).sort()).toEqual(['accounts', 'permissions', 'role', 'sessionId'])
    expect(store.state.sessionId).toBe('qa-session')
    expect(JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })).not.toContain('google-id-token')
  })

  it('a sign-out that did not reach the server is finished on the next visit', async () => {
    Service.authen.mockRejectedValueOnce(new Error('offline'))
    signIn()
    await store.dispatch('auth/logout')
    Service.authen.mockClear()
    store.dispatch('auth/supportReload')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(Service.authen).toHaveBeenCalledWith('logout', { sessionId: 'qa-session' })
    store.dispatch('auth/supportReload')
    expect(Service.authen).toHaveBeenCalledTimes(1)
  })

  it('a sign-out cut off by leaving the page is finished on the next visit', async () => {
    Service.authen.mockReturnValueOnce(new Promise(() => {})) // the page closes before the server answers
    signIn()
    store.dispatch('auth/logout')
    Service.authen.mockClear()
    store.dispatch('auth/supportReload')
    await new Promise(resolve => setTimeout(resolve, 0))
    expect(Service.authen).toHaveBeenCalledWith('logout', { sessionId: 'qa-session' })
    store.dispatch('auth/supportReload')
    expect(Service.authen).toHaveBeenCalledTimes(1)
  })

  it('an expired session keeps the cart so that checkout can continue', () => {
    signIn()
    store.commit('cart/ADD_TO_CART', { _id: 'qa-art', price: 100 })
    store.dispatch('auth/clearSession')
    expect(store.state.sessionId).toBe(null)
    expect(store.state.cart.items).toHaveLength(1)
  })
})

describe('API answers', () => {
  let instance, handleError, store, heard
  const listen = name => window.addEventListener(name, () => heard.push(name))
  beforeAll(() => ['session:forbidden', 'session:expired'].forEach(listen))
  beforeEach(() => {
    jest.resetModules()
    jest.dontMock('@/service/api')
    localStorage.clear()
    window.history.replaceState({}, '', '/login')
    heard = []
    instance = { defaults: {}, post: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } }
    store = { state: { sessionId: 'qa-session' }, getters: {}, dispatch: jest.fn() }
    jest.doMock('axios', () => ({ create: () => instance }))
    jest.doMock('@/store/store', () => store)
    require('@/service/api')
    handleError = instance.interceptors.response.use.mock.calls[0][1]
  })

  it('403 asks for current rights, but only when signed in', async () => {
    const error = { config: { headers: {} }, response: { status: 403 } }
    await expect(handleError(error)).rejects.toBe(error)
    expect(heard).toEqual(['session:forbidden'])
    store.state.sessionId = null
    await expect(handleError(error)).rejects.toBe(error)
    expect(heard).toHaveLength(1)
  })

  it('401 on the sign-in page also clears the session in memory', async () => {
    const error = { config: { headers: {} }, response: { status: 401 } }
    await expect(handleError(error)).rejects.toBe(error)
    expect(heard).toEqual(['session:expired'])
  })

  it('a refused logout request does not start another sign-out', async () => {
    const error = { config: { url: '/api/v1/user/logout', headers: {} }, response: { status: 401 } }
    await expect(handleError(error)).rejects.toBe(error)
    expect(heard).toEqual([])
  })
})

describe('requests', () => {
  it('say which sign-in the tab shows and carry no token', () => {
    jest.resetModules()
    const instance = { defaults: {}, interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } }
    jest.doMock('axios', () => ({ create: () => instance }))
    jest.doMock('@/store/store', () => ({ state: { sessionId: 'qa-session' }, getters: {}, dispatch: jest.fn() }))
    require('@/service/api')
    const { headers } = instance.interceptors.request.use.mock.calls[0][0]({ method: 'post', headers: {} })
    expect(headers).toEqual({ 'X-Session-Id': 'qa-session' })
    expect(instance.defaults.withCredentials).toBe(true)
  })
})

describe('source rules', () => {
  const files = (dir = path.resolve(__dirname, '../../../src')) => fs.readdirSync(dir, { withFileTypes: true })
    .flatMap(item => (item.isDirectory() ? files(path.join(dir, item.name)) : [path.join(dir, item.name)]))
    .filter(file => /\.(vue|js)$/.test(file))
  it('no page calls the API with fetch(), which skips the session handling', () => {
    expect(files().filter(file => /\bfetch\(/.test(fs.readFileSync(file, 'utf8')))).toEqual([])
  })
  it('no page reads or writes a session token', () => {
    const allowed = path.join('Authentication', 'index.js') // removes what earlier versions left behind
    expect(files().filter(file => !file.endsWith(allowed) && /xAccessToken|x-access-token|Bearer /i.test(fs.readFileSync(file, 'utf8')))).toEqual([])
  })
  it('every sign-out button uses the same action', () => {
    for (const file of ['containers/admin/TheSidebar.vue', 'containers/TheHeaderDropdownAccnt.vue', 'containers/page/TheHeader.vue']) {
      expect(src(file)).toContain("dispatch('auth/logout')")
      expect(src(file)).not.toContain("removeItem('objs')")
    }
  })
})
