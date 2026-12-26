import CoreuiVue from '@/coreui'
import { shallowMount, createLocalVue } from '../mount';
import VueRouter from 'vue-router'
import { createStore } from 'vuex'
import TheContainer from '@/containers/TheContainer'

const localVue = createLocalVue()
localVue.use(VueRouter)
localVue.use(CoreuiVue)

const store = createStore({
  state: {
    sidebarShow: 'responsive',
    sidebarMinimize: false,
    asideShow: false,
    darkMode: false
  }
})

const router = new VueRouter()

describe('TheContainer.vue', () => {
  it('has a name', () => {
    expect(TheContainer.name).toBe('TheContainer')
  })
  test('renders correctly', () => {
    const wrapper = shallowMount(TheContainer, {
      store,
      localVue,
      router
    })
    expect(wrapper.element).toMatchSnapshot()
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(TheContainer, {
      store,
      localVue,
      router
    })
    expect(wrapper.isVueInstance()).toBe(true)
  })
})
