import * as basic from './basic'
import CDataTable from './CDataTable.vue'
import CDropdown from './CDropdown.vue'
import { CDropdownItem } from './CDropdownItem'
import CElementCover from './CElementCover.vue'
import CIcon from './CIcon.vue'
import CModal from './CModal.vue'
import CPagination from './CPagination.vue'
import CProgress from './CProgress.vue'
import CProgressBar from './CProgressBar.vue'
import { CRenderFunction } from './CRenderFunction'
import CScrollbar from './CScrollbar.vue'
import CSidebar from './CSidebar.vue'
import CSwitch from './CSwitch.vue'
import { CInput, CSelect, CTextarea } from './form'
import { CLink } from './link'
import { CSidebarNav, CSidebarNavItem } from './sidebarNav'
import { CTab, CTabs } from './tabs'
import tooltip from './tooltip'

export const components = {
  ...basic,
  CDataTable, CDropdown, CDropdownItem, CElementCover, CIcon, CInput, CLink, CModal, CPagination, CProgress, CProgressBar,
  CRenderFunction, CScrollbar, CSelect, CSidebar, CSidebarNav, CSidebarNavItem, CSwitch, CTab, CTabs, CTextarea
}

export default {
  /** `except` lists components the website registers itself. */
  install(app, { except = [] } = {}) {
    Object.entries(components).forEach(([name, component]) => except.includes(name) || app.component(name, component))
    app.directive('c-tooltip', tooltip)
  }
}
export { CDataTable, CDropdown, CDropdownItem, CModal }
