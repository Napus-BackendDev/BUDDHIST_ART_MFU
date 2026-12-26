import { shallowMount, createLocalVue } from '../mount'
import { createMemoryHistory, createRouter } from 'vue-router'
import CoreuiVue from '@/coreui'
import App from '@/App'

const localVue = createLocalVue()
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] })


localVue.use(CoreuiVue)

describe('App.vue', () => {
  it('has a name', () => {
    expect(App.name).toBe('App')
  })
  it('is Vue instance', () => {
    const wrapper = shallowMount(App, {
      localVue,
      router
    })
    expect(wrapper.vm).toBeTruthy()
  })
  it('is App', () => {
    const wrapper = shallowMount(App, {
      localVue,
      router
    })
    expect(wrapper.vm.$options.name).toBe('App')
  })
})
