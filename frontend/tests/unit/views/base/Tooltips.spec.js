import Vue from 'vue'
import { shallowMount } from '../../mount';
import CoreuiVue from '@/coreui'
import Tooltips from '@/views/base/Tooltips'

Vue.use(CoreuiVue)

describe('Tooltips.vue', () => {
  it('has a name', () => {
    expect(Tooltips.name).toBe('Tooltips')
  })
  it('has a created hook', () => {
    expect(typeof Tooltips.data).toMatch('function')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(Tooltips)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  it('is Tooltips', () => {
    const wrapper = shallowMount(Tooltips)
    expect(wrapper.is(Tooltips)).toBe(true)
  })
  test('renders correctly', () => {
    const wrapper = shallowMount(Tooltips)
    expect(wrapper.element).toMatchSnapshot()
  })
})
