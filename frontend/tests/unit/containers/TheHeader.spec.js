import CoreuiVue from '@/coreui'
import TheHeader from '@/containers/TheHeader'
import { createStore } from 'vuex'
import { shallowMount, createLocalVue } from '../mount';

const localVue = createLocalVue()
localVue.use(CoreuiVue)


const store = createStore({
  state: {
    sidebarShow: 'responsive',
    sidebarMinimize: false,
    asideShow: false,
    darkMode: false
  }
})

describe('TheHeader.vue', () => {
  test('renders correctly', () => {
    const wrapper = shallowMount(TheHeader, { localVue, store })
    expect(wrapper.element).toMatchSnapshot()
  })
})