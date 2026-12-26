import Vue from 'vue'
import CoreuiVue from '@/coreui'
import TheHeaderDropdownAccnt from '@/containers/TheHeaderDropdownAccnt'
import { shallowMount } from '../mount';

Vue.use(CoreuiVue)

describe('TheHeaderDropdownAccnt.vue', () => {
  it('has a name', () => {
    expect(TheHeaderDropdownAccnt.name).toBe('TheHeaderDropdownAccnt')
  })
  it('has a created hook', () => {
    expect(typeof TheHeaderDropdownAccnt.data).toMatch('function')
  })
  it('sets the correct default data', () => {
    expect(typeof TheHeaderDropdownAccnt.data).toMatch('function')
    const defaultData = TheHeaderDropdownAccnt.data()
    expect(defaultData.itemsCount).toBe(42)
  })
  test('renders correctly', () => {
    const wrapper = shallowMount(TheHeaderDropdownAccnt)
    expect(wrapper.element).toMatchSnapshot()
  })
})
