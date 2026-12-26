import Vue from 'vue'
import { shallowMount, mount } from '../../mount'
import CoreuiVue from '@/coreui'
import Collapses from '@/views/base/Collapses'

Vue.use(CoreuiVue)

describe('Collapses.vue', () => {
  it('has a name', () => {
    expect(Collapses.name).toBe('Collapses')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(Collapses)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  test('renders correctly', () => {
    const wrapper = mount(Collapses)
    expect(wrapper.element).toMatchSnapshot()
  })
})
