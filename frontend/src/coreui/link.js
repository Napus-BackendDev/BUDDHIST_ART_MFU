import { getCurrentInstance, h, resolveComponent } from 'vue'

export const linkProps = {
  href: String,
  rel: String,
  target: { type: String, default: '_self' },
  disabled: Boolean,
  active: Boolean,
  activeClass: { type: String, default: 'router-link-active' },
  exactActiveClass: { type: String, default: 'router-link-exact-active' },
  exact: Boolean,
  replace: Boolean,
  to: [String, Object]
}

const listeners = value => (Array.isArray(value) ? value : [value]).filter(item => typeof item === 'function')

/** A link of the website (with `to`) or an ordinary link. A disabled link does nothing. */
export const CLink = {
  name: 'CLink',
  inheritAttrs: false,
  props: linkProps,
  setup(props, { attrs, slots }) {
    const hasRouter = Boolean(getCurrentInstance().appContext.config.globalProperties.$router)
    const RouterLink = hasRouter ? resolveComponent('RouterLink') : null

    return () => {
      const { onClick, class: classes, tabindex, ...rest } = attrs
      const internal = Boolean(RouterLink && props.to && !props.disabled)
      const href = props.href || '#'
      const click = event => {
        if (props.disabled) {
          event.stopPropagation()
          event.stopImmediatePropagation()
        } else {
          listeners(onClick).forEach(listener => listener(event))
        }
        if (props.disabled || (!internal && href === '#')) event.preventDefault()
      }
      const common = {
        rel: props.target === '_blank' && !props.rel ? 'noopener' : props.rel,
        target: props.target,
        tabindex: props.disabled ? '-1' : tabindex
      }
      const own = [classes, { disabled: props.disabled, active: props.active }]
      const content = () => (slots.default ? slots.default() : undefined)

      if (!internal) {
        return h('a', { ...common, 'aria-disabled': props.disabled ? 'true' : null, ...rest, href, class: own, onClick: click }, content())
      }
      return h(RouterLink, { to: props.to, replace: props.replace, custom: true }, {
        default: ({ href: address, navigate, isActive, isExactActive }) => h('a', {
          ...common,
          'aria-current': isExactActive ? 'page' : null,
          ...rest,
          href: address,
          class: [own, {
            [props.activeClass]: props.exact ? isExactActive : isActive,
            [props.exactActiveClass]: isExactActive
          }],
          onClick: event => { click(event); return navigate(event) }
        }, content())
      })
    }
  }
}
