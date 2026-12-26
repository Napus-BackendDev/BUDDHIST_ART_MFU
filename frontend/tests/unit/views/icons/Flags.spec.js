import Vue from 'vue'
import { shallowMount } from '../../mount'
import CoreuiVue from '@/coreui'
import Flags from '@/views/icons/Flags'

Vue.use(CoreuiVue)

describe('Flags.vue', () => {
  it('has a name', () => {
    expect(Flags.name).toBe('Flags')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(Flags)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  it('is Flags', () => {
    const wrapper = shallowMount(Flags)
    expect(wrapper.is(Flags)).toBe(true)
  })
})
