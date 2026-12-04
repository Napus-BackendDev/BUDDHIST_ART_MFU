import { mount, createLocalVue } from '@vue/test-utils'
import Coreui from '@coreui/vue-pro'
import Filter from '@/views/Admin/components/filter/ArtworkFilter.vue'

test.each(['en','th'])('artwork search field has connected localized label and single-row filter omits date inputs (%s)',async locale=>{
 const localVue=createLocalVue();localVue.use(Coreui)
 const value={search:'',cohort:'all',category:'All Categories',status:'All Status'}
 const w=mount(Filter,{localVue,propsData:{value,showCohortFilter:true},mocks:{$i18n:{locale}},stubs:{CIcon:true}})
 const fields=w.findAll('input')
 expect(fields.length).toBe(1)
 for(const field of fields.wrappers)expect(field.element.labels.length).toBeGreaterThan(0)
 expect(w.find('#artwork-filter-start').exists()).toBe(false)
 expect(w.find('#artwork-filter-end').exists()).toBe(false)
 await fields.at(0).setValue('QA match')
 expect(w.emitted('input').pop()[0].search).toBe('QA match')
 w.destroy()
})
