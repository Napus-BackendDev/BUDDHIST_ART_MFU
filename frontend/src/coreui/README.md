# CoreUI 3 for Vue 3

The components this website uses, ported to Vue 3 from `@coreui/vue` 3.2.12 (MIT, see `LICENSE.txt`).
Chart components follow `@coreui/vue-chartjs` 1.0.6 and icons `@coreui/icons-vue` 1.3.5 (both MIT).
CoreUI never released version 3 for Vue 3, and version 4 looks different.

- Names, props, slots, events and the resulting HTML are the same as before. Styles come from `@coreui/coreui-pro`.
- Nothing here is copied from `@coreui/vue-pro`.
- `v-model` works on `CInput`, `CTextarea` and `CSelect`. `v-model:show`, `v-model:value` and similar replace `.sync`.
- When it was written, 98 states of these components were compared with the Vue 2 originals: same HTML, events and keyboard use.
