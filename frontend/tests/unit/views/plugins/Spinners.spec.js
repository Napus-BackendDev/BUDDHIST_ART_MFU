import Vue from 'vue'
import { shallowMount } from '../../mount'
import CoreuiVue from '@/coreui'
import Spinners from '@/views/plugins/Spinners'

Vue.use(CoreuiVue)

describe('Spinners.vue', () => {
  it('has a name', () => {
    expect(Spinners.name).toMatch('spinners')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(Spinners)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  it('is Spinners', () => {
    const wrapper = shallowMount(Spinners)
    expect(wrapper.is(Spinners)).toBe(true)
  })
})
