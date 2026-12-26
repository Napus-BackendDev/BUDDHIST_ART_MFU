import Vue from 'vue'
import { shallowMount, mount } from '../../mount'
import CoreuiVue from '@/coreui'
import Badges from '@/views/notifications/Badges'

Vue.use(CoreuiVue)

describe('Badges.vue', () => {
  it('has a name', () => {
    expect(Badges.name).toBe('Badges')
  })
  it('is Badges', () => {
    const wrapper = shallowMount(Badges)
    expect(wrapper.is(Badges)).toBe(true)
  })
  test('renders correctly', () => {
    const wrapper = mount(Badges)
    expect(wrapper.element).toMatchSnapshot()
  })
})
