import { mount, createLocalVue } from '../mount'
import CoreUI from '@/coreui'
import LoadingButton from '@/components/LoadingButton.vue'

const localVue = createLocalVue()
localVue.use(CoreUI)

const page = loading => ({
  components: { LoadingButton },
  data: () => ({ loading, saves: 0 }),
  template: '<div><LoadingButton class="save" color="primary" :loading="loading" loading-text="Saving" @click="saves++">Save</LoadingButton></div>'
})

test('a click on the button reaches the page once, and the page classes stay on it', async () => {
  const wrapper = mount(page(false), { localVue })
  const button = wrapper.find('button.save.loading-button.btn-primary')
  await button.trigger('click')
  expect(wrapper.vm.saves).toBe(1)
  expect(button.text()).toBe('Save')
})

test('a click while saving does nothing', async () => {
  const wrapper = mount(page(true), { localVue })
  const button = wrapper.find('button.save')
  expect(button.attributes('disabled')).toBeDefined()
  expect(button.text()).toBe('Saving')
  await button.trigger('click')
  expect(wrapper.vm.saves).toBe(0)
})
