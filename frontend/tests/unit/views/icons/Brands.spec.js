import Vue from 'vue'
import { shallowMount } from '../../mount'
import CoreuiVue from '@/coreui'
import Brands from '@/views/icons/Brands'

Vue.use(CoreuiVue)

describe('Brands.vue', () => {
  it('has a name', () => {
    expect(Brands.name).toBe('Brands')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(Brands)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  it('is Brands', () => {
    const wrapper = shallowMount(Brands)
    expect(wrapper.is(Brands)).toBe(true)
  })
})
