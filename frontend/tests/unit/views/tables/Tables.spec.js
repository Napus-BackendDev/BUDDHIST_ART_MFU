import Vue from 'vue'
// import { mount, shallowMount } from '../../mount';
import { mount } from '../../mount';
import CoreuiVue from '@/coreui'
import Tables from '@/views/tables/Tables'

Vue.use(CoreuiVue)

describe('Tables.vue', () => {
  it('has a name', () => {
    expect(Tables.name).toMatch('Tables')
  })
  it('is Vue instance', () => {
    const wrapper = mount(Tables)
    expect(wrapper.isVueInstance()).toBe(true)
  })
  it('is Tables', () => {
    const wrapper = mount(Tables)
    expect(wrapper.is(Tables)).toBe(true)
  })
})
