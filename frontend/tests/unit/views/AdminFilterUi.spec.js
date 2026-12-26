import fs from 'fs'
import path from 'path'
import { createLocalVue, mount } from '../mount'
import CoreuiVue from '@/coreui'
import ArtworkFilter from '@/views/Admin/components/filter/ArtworkFilter.vue'
import AssignmentFilter from '@/views/Admin/components/filter/AssignmentFilter.vue'
import NewsFilter from '@/views/Admin/components/filter/NewsFilter.vue'
import OrderFilter from '@/views/Admin/components/filter/OrderFilter.vue'
import SubmissionFilter from '@/views/Admin/components/filter/SubmissionFilter.vue'
import UserFilter from '@/views/Admin/components/filter/UserFilter.vue'
import SubmissionDetailFilter from '@/views/Admin/components/submission_detail/SubmissionDetailFilter.vue'

const filterCases = [
  {
    name: 'ArtworkFilter',
    component: ArtworkFilter,
    propsData: {
      modelValue: { search: '', source: 'all', sort: 'submission_first', category: 'All Categories', status: 'All Status', startDate: null, endDate: null, quickRange: 'All Time' },
      categories: []
    },
    dropdowns: 4
  },
  {
    name: 'AssignmentFilter',
    component: AssignmentFilter,
    propsData: {
      modelValue: { search: '', status: 'All Statuses', deadline: 'Any Deadline', startDate: null, endDate: null, quickRange: 'All Time' }
    },
    dropdowns: 2
  },
  {
    name: 'NewsFilter',
    component: NewsFilter,
    propsData: {
      modelValue: { search: '', startDate: null, endDate: null, quickRange: 'All Time' }
    },
    dropdowns: 0
  },
  {
    name: 'OrderFilter',
    component: OrderFilter,
    propsData: {
      modelValue: { search: '', status: 'All Status', startDate: null, endDate: null, quickRange: 'All Time' }
    },
    dropdowns: 1
  },
  {
    name: 'SubmissionFilter',
    component: SubmissionFilter,
    propsData: {
      modelValue: { search: '', startDate: null, endDate: null, quickRange: 'All Time' }
    },
    dropdowns: 0
  },
  {
    name: 'UserFilter',
    component: UserFilter,
    propsData: {
      modelValue: { search: '', role: 'All Roles', status: 'All Status', course: 'All Courses' },
      roles: [],
      statuses: []
    },
    dropdowns: 3
  },
  {
    name: 'SubmissionDetailFilter',
    component: SubmissionDetailFilter,
    propsData: {
      modelValue: { search: '', status: 'All Status', startDate: null, endDate: null, quickRange: 'All Time' }
    },
    dropdowns: 1
  }
]

describe('Admin filter search box & single-box dropdown UI', () => {
  test.each(filterCases)('$name keeps full-width search wrapper and flat single-box dropdown menus', async ({ component, propsData, dropdowns }) => {
    const localVue = createLocalVue()
    localVue.use(CoreuiVue)

    const wrapper = mount(component, {
      localVue,
      propsData,
      mocks: { $i18n: { locale: 'th' } },
      stubs: { CIcon: true }
    })

    const searchWrap = wrapper.find('.search-field-wrapper')
    expect(searchWrap.exists()).toBe(true)
    const searchGroup = searchWrap.find('.custom-input-plain')
    expect(searchGroup.exists()).toBe(true)

    const longQuery = 'พุทธศิลป์ล้านนาร่วมสมัย ผลงานขนาดใหญ่เต็มช่องค้นหา'
    const searchInput = searchGroup.find('input')
    await searchInput.setValue(longQuery)
    expect(wrapper.emitted('update:modelValue').slice(-1)[0][0].search).toBe(longQuery)

    const menus = wrapper.findAll('.dropdown-menu')
    expect(menus.length).toBe(dropdowns)
    for (const menu of menus) {
      expect(menu.find('.shadow-sm').exists()).toBe(false)
      expect(menu.find(':scope > div').exists()).toBe(false)
      expect(menu.findAll('.dropdown-item').length).toBeGreaterThan(0)
    }

    if (component === SubmissionDetailFilter) {
      expect(wrapper.find('.custom-add-dropdown.filter-dropdown-small').exists()).toBe(true)
      expect(wrapper.find('.dropdown-trigger-btn-small').exists()).toBe(true)
    }

    wrapper.unmount()
  })

  test('OrderFilter lets the quick range buttons grow on narrow screens, so they do not cover the dates', () => {
    const file = path.resolve(__dirname, '../../../src/views/Admin/components/filter/OrderFilter.vue')
    const css = fs.readFileSync(file, 'utf8').split('<style')[1]
    const narrow = css.match(/@media \(max-width: 991\.98px\) \{([\s\S]*?)\n\}/)[1]
    expect(narrow).toMatch(/\.quick-range-group \{[^}]*height: auto;/)
    // The computer layout keeps one row of 42 px.
    expect(css.split('@media')[0]).toMatch(/\.quick-range-group \{[^}]*height: 42px;/)
  })

  test('global responsive SCSS suppresses inner focus outlines on composite search inputs and forces full-width opaque filter dropdowns', () => {
    const scssPath = path.resolve(__dirname, '../../../src/assets/scss/_responsive.scss')
    const scss = fs.readFileSync(scssPath, 'utf8')

    expect(scss).toContain('.search-field-wrapper')
    expect(scss).toContain('.search-wrapper')
    expect(scss).toContain('.custom-input-plain')
    expect(scss).toContain('flex: 1 1 0% !important;')
    expect(scss).toContain('outline: none !important;')
    expect(scss).toContain('.admin-filter-card .custom-add-dropdown > .dropdown-menu')
    expect(scss).toContain('width: 100% !important;')
    expect(scss).toContain('background-color: #ffffff !important;')
  })
})
