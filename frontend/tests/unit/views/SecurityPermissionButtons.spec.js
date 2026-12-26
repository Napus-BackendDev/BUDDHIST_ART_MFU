// OWASP audit 2026-12-23, H-01: buttons follow the permissions the backend enforces.
import { createLocalVue, shallowMount } from '../mount'
import { createStore } from 'vuex'
import CoreuiVue from '@/coreui'
import Overview from '@/views/Admin/Overview.vue'
import PendingApproval from '@/views/Admin/components/PendingApproval.vue'
import AdminTable from '@/views/Admin/components/table/AdminTable.vue'
import UsersTable from '@/views/Admin/components/table/UsersTable.vue'
import UserCreateModal from '@/views/Admin/components/modal/user/UserCreateModal.vue'
import UserEditModal from '@/views/Admin/components/modal/user/UserEditModal.vue'

const localVue = createLocalVue()
localVue.use(CoreuiVue)
const directives = { 'c-tooltip': () => {} }
const mocks = { $i18n: { locale: 'en' }, $router: { push: jest.fn() } }

describe('Overview passes the real permissions to its tables', () => {
  const mount = permissions => shallowMount(Overview, {
    localVue, mocks, directives,
    store: createStore({ modules: { auth: { namespaced: true, state: { role: 'Staff', permissions } }, order: { namespaced: true, getters: { orders: () => [] }, actions: { get: () => [] } } } }),
    stubs: { PendingApproval: true, OrderTable: true, CModal: true, WidgetsDashboard: true, LineCharts: true, HeaderHero: true }
  })
  test.each([
    [{ overview: 'view' }, true, true],
    [{ overview: 'view', orders: 'edit' }, false, true],
    [{ overview: 'view', artworks: 'edit' }, true, false]
  ])('%j', (permissions, ordersReadOnly, artworksReadOnly) => {
    const { vm } = mount(permissions)
    expect(vm.canEditOrders).toBe(!ordersReadOnly)
    expect(vm.canEditArtworks).toBe(!artworksReadOnly)
  })
})

test.each([[true, 1], [false, 3]])('pending approval with readOnly=%s shows %i button(s)', (readOnly, buttons) => {
  const store = createStore({ modules: { dashboard: { namespaced: true, state: { stats: { pendingArtworks: [{ _id: 'a', title: [{ key: 'en', value: 'Art' }] }] } } } } })
  const slot = tag => ({ template: `<${tag}><slot/></${tag}>` })
  const wrapper = shallowMount(PendingApproval, {
    localVue, store, mocks, directives, propsData: { readOnly },
    stubs: { CCard: slot('section'), CCardBody: slot('div'), CCardHeader: slot('div'), CButton: slot('button'), 'router-link': true }
  })
  expect(wrapper.findAll('.action-buttons button')).toHaveLength(buttons)
  wrapper.unmount()
})

test.each([[true, 0], [false, 1]])('artwork table with readOnly=%s shows %i storage edit button(s)', (readOnly, buttons) => {
  const item = { _id: 'a', title: [{ key: 'en', value: 'Art' }], storage: { title: [{ key: 'en', value: 'University' }, { key: 'th', value: 'มหาวิทยาลัย' }] } }
  const wrapper = shallowMount(AdminTable, {
    localVue, mocks, directives, propsData: { items: [item], readOnly },
    methods: { isUniversityStorage: () => true },
    stubs: {
      CRow: { template: '<div><slot/></div>' }, CCol: { template: '<div><slot/></div>' }, CCard: { template: '<div><slot/></div>' },
      CDataTable: { props: ['items'], template: '<div><slot name="storage" v-for="item in items" :item="item"/></div>' }
    }
  })
  expect(wrapper.findAll('.storage-edit-btn')).toHaveLength(buttons)
  wrapper.unmount()
})

describe('only administrators get controls for administrator accounts (F-10 on screen)', () => {
  const role = value => ({ _id: `role-${value}`, title: [{ key: 'en', value }, { key: 'th', value }] })
  const storeFor = caller => createStore({ modules: {
    auth: { namespaced: true, state: { role: caller, permissions: { users: 'edit' } } },
    setting: { namespaced: true, getters: { roles: () => [], status: () => [] } }
  } })
  test.each([['Staff', 1], ['Admin', 2]])('%s can edit and delete %i of two accounts', (caller, rows) => {
    const slot = { template: '<div><slot/></div>' }
    const wrapper = shallowMount(UsersTable, {
      localVue, mocks, directives, store: storeFor(caller),
      propsData: { items: [{ _id: 'a', role: role('Admin') }, { _id: 'b', role: role('Artist') }] },
      stubs: {
        CRow: slot, CCol: slot, CCard: slot,
        CDataTable: { props: ['items'], template: '<div><slot name="actions" v-for="item in [{ _id: \'a\', role: items0 }, { _id: \'b\', role: items1 }]" :item="item"/></div>', data: () => ({ items0: role('Admin'), items1: role('Artist') }) }
      }
    })
    expect(wrapper.findAll('.icon-view')).toHaveLength(2)
    expect(wrapper.findAll('.icon-edit')).toHaveLength(rows)
    expect(wrapper.findAll('.icon-danger')).toHaveLength(rows)
    wrapper.unmount()
  })
  test.each([[UserCreateModal, 'Staff', false], [UserEditModal, 'Staff', false], [UserCreateModal, 'Admin', true], [UserEditModal, 'Admin', true]])(
    'the role list offers Admin only to an administrator (%#)', (modal, caller, offered) => {
      const names = modal.computed.roleOptions.call({ roles: [role('Admin'), role('Artist'), role('Customer')], $store: storeFor(caller) })
        .map(item => item.title.find(entry => entry.key === 'en').value)
      expect(names.includes('Admin')).toBe(offered)
      expect(names).toEqual(expect.arrayContaining(['Artist', 'Customer']))
    })
})
