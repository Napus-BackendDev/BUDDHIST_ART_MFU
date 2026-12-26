import Vue from 'vue'
import { shallowMount } from '../../mount'
import CoreuiVue from '@/coreui'
import Forms from '@/views/forms/Forms'

Vue.use(CoreuiVue)

describe('Forms.vue', () => {
  it('has a name', () => {
    expect(Forms.name).toBe('Forms')
  })
  it('is Forms', () => {
    const wrapper = shallowMount(Forms)
    expect(wrapper.is(Forms)).toBe(true)
  })
})
