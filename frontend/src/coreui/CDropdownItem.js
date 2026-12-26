import { h } from 'vue'
import { pick } from './helpers'
import { CLink, linkProps } from './link'

export const CDropdownItem = {
  name: 'CDropdownItem',
  props: linkProps,
  emits: ['click'],
  inject: { closeDropdown: { default: null } },
  render() {
    return h(CLink, {
      ...pick(this.$props, Object.keys(linkProps)),
      class: 'dropdown-item',
      role: 'menuitem',
      onClick: event => {
        if (this.closeDropdown) this.closeDropdown()
        this.$emit('click', event)
      }
    }, this.$slots)
  }
}
