// Calls the given function when the user clicks outside the element.
const HANDLER = Symbol('clickaway')

const listen = (el, { value }) => {
  if (typeof value !== 'function') return
  el[HANDLER] = event => { if (!el.contains(event.target)) value(event) }
  document.documentElement.addEventListener('click', el[HANDLER])
}
const stop = el => {
  if (el[HANDLER]) document.documentElement.removeEventListener('click', el[HANDLER])
  delete el[HANDLER]
}

export default {
  beforeMount: listen,
  updated(el, binding) {
    if (binding.value === binding.oldValue) return
    stop(el)
    listen(el, binding)
  },
  unmounted: stop
}
