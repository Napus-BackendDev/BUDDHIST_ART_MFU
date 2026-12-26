// jsdom has no layout engine and lacks a few browser functions that Vue 3 libraries call.
// Node functions that jsdom hides
if (!global.setImmediate) global.setImmediate = callback => setTimeout(callback, 0)
