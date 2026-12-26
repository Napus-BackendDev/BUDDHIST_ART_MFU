import Vue from 'vue'
import CoreuiVue from '@/coreui'
import TheFooter from '@/containers/TheFooter'
import { shallowMount } from '../mount';

Vue.use(CoreuiVue)

describe('TheFooter.vue', () => {

  test('renders correctly', () => {
    const wrapper = shallowMount(TheFooter)
    expect(wrapper.element).toMatchSnapshot()
  })
})