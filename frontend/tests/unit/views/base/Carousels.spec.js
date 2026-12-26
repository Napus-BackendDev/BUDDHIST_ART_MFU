import Vue from 'vue'
import { shallowMount, mount } from '../../mount'
import CoreuiVue from '@/coreui'
import Carousels from '@/views/base/Carousels'

Vue.use(CoreuiVue)

describe('Carousels.vue', () => {
  it('has a name', () => {
    expect(Carousels.name).toBe('Carousels')
  })
  it('is Carousels', () => {
    const wrapper = shallowMount(Carousels)
    expect(wrapper.is(Carousels)).toBe(true)
  })
  test('renders correctly', () => {
    const wrapper = mount(Carousels)
    expect(wrapper.element).toMatchSnapshot()
  })
})
