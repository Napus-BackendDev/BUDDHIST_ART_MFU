// Text fields and selects with their label, addons and messages.
import { h } from 'vue'
import { attr, makeUid, oneOf, slot, splitAttrs } from './helpers'

const classProp = [String, Array, Object]
const groupProps = {
  validFeedback: String,
  invalidFeedback: String,
  tooltipFeedback: Boolean,
  description: String,
  append: String,
  prepend: String
}
const fieldProps = {
  ...groupProps,
  label: String,
  wasValidated: Boolean,
  isValid: { type: [Boolean, Function], default: null },
  addInputClasses: classProp,
  addLabelClasses: classProp,
  horizontal: [Boolean, Object],
  size: oneOf('sm', 'lg'),
  addWrapperClasses: classProp,
  plaintext: Boolean
}
const textProps = {
  ...fieldProps,
  readonly: Boolean,
  value: [String, Number],
  modelValue: [String, Number], // v-model follows every key; v-model:value waits for a pause in typing
  lazy: { type: [Boolean, Number], default: 400 }
}

/** The outer box shared by every field. `control` is the input itself. */
function renderField(field, control) {
  const { $props: props, $slots: slots } = field
  const addon = side => {
    if (!props[side] && !slots[side] && !slots[`${side}-content`]) return null
    return h('div', { class: `input-group-${side}` }, slot(slots, side) || [
      h('span', { class: 'input-group-text' }, slot(slots, `${side}-content`) || props[side])
    ])
  }
  const message = (name, kind) => slot(slots, name) || (props[`${kind}Feedback`]
    ? h('div', { class: props.tooltipFeedback ? `${kind}-tooltip` : `${kind}-feedback` }, props[`${kind}Feedback`]) : null)
  const label = slot(slots, 'label') || (props.label ? h('label', { for: field.safeId, class: field.labelClasses }, props.label) : null)
  const inner = [
    addon('prepend'),
    control,
    slot(slots, 'label-after-input'),
    addon('append'),
    message('valid-feedback', 'valid'),
    message('invalid-feedback', 'invalid'),
    slot(slots, 'description') || (props.description ? h('small', { class: 'form-text text-muted w-100' }, props.description) : null)
  ]
  return h('div', { role: 'group', class: field.groupClasses, style: field.$attrs.style }, field.wrapperClasses
    ? [label, h('div', { class: field.wrapperClasses }, inner)]
    : [label, ...inner])
}

const field = {
  inheritAttrs: false,
  created() {
    this.generatedId = makeUid()
  },
  computed: {
    current() {
      return this.modelValue !== undefined ? this.modelValue : this.value
    },
    safeId() {
      return this.$attrs.id || this.generatedId
    },
    isHorizontal() {
      return Boolean(this.horizontal)
    },
    customSize() {
      return ['sm', 'lg'].includes(this.size)
    },
    groupClasses() {
      return ['form-group', { 'was-validated': this.wasValidated, 'form-row': this.isHorizontal }, this.$attrs.class]
    },
    labelClasses() {
      return [this.addLabelClasses, {
        'col-form-label': this.isHorizontal,
        [(this.horizontal && this.horizontal.label) || 'col-sm-3']: this.isHorizontal,
        [`col-form-label-${this.size}`]: this.customSize
      }]
    }
  },
  methods: {
    // Slots are not reactive data, so these are worked out again on every render.
    readWrapper() {
      const { $slots: slots } = this
      const inputGroup = Boolean(this.tooltipFeedback || this.append || this.prepend || slots.append || slots.prepend ||
        slots['append-content'] || slots['prepend-content'])
      const wrapped = inputGroup || Boolean(this.addWrapperClasses || this.isHorizontal)
      this.wrapperClasses = !wrapped ? null : [this.addWrapperClasses, {
        [(this.horizontal && this.horizontal.input) || 'col-sm-9']: this.isHorizontal,
        'input-group': inputGroup,
        [`input-group-${this.size}`]: this.customSize
      }]
    },
    controlClasses(base, sizeBase = 'form-control') {
      const valid = typeof this.isValid === 'function' ? this.isValid(this.state) : this.isValid
      return [
        base,
        typeof valid === 'boolean' ? (valid ? 'is-valid' : 'is-invalid') : null,
        this.addInputClasses,
        this.customSize && !this.wrapperClasses ? `${sizeBase}-${this.size}` : null
      ]
    }
  }
}

const textField = (name, tag, extraProps = {}) => ({
  name,
  mixins: [field],
  props: { ...textProps, ...extraProps, modelModifiers: Object }, // Vue itself applies .trim and .number
  emits: ['input', 'change', 'update:value', 'update:modelValue'],
  data() {
    return { state: this.modelValue !== undefined ? this.modelValue : this.value }
  },
  watch: {
    current(value) {
      this.state = value
    }
  },
  methods: {
    onInput(event) {
      this.state = event.target.value
      this.$emit('update:modelValue', this.state)
      this.$emit('input', this.state, event)
      if (this.lazy === true) return
      clearTimeout(this.syncTimeout)
      this.syncTimeout = setTimeout(() => this.$emit('update:value', this.state, event), this.lazy !== false ? this.lazy : 0)
    },
    onChange(event) {
      this.state = event.target.value
      this.$emit('update:modelValue', this.state)
      this.$emit('change', this.state, event)
      this.$emit('update:value', this.state, event)
    }
  },
  render() {
    this.readWrapper()
    const { control } = splitAttrs(this.$attrs)
    return renderField(this, h(tag, {
      ...control,
      id: this.safeId,
      ...(extraProps.type ? { type: this.type } : {}),
      class: this.controlClasses(`form-control${this.plaintext ? '-plaintext' : ''}`),
      readonly: attr(this.readonly || this.plaintext),
      value: this.state,
      onInput: this.onInput,
      onChange: this.onChange
    }))
  }
})

export const CInput = textField('CInput', 'input', { type: { type: String, default: 'text' } })
export const CTextarea = textField('CTextarea', 'textarea')

const anyValue = { type: [String, Number, Boolean, Array, Object], default: undefined }
export const CSelect = {
  name: 'CSelect',
  mixins: [field],
  props: { ...fieldProps, options: Array, value: anyValue, modelValue: anyValue, placeholder: String, custom: Boolean, modelModifiers: Object },
  emits: ['input', 'update:value', 'update:modelValue'],
  data() {
    return { state: this.modelValue !== undefined ? this.modelValue : this.value }
  },
  watch: {
    current(value) {
      this.state = value
    }
  },
  methods: {
    onSelect(event) {
      if (this.$attrs.multiple !== undefined) return
      const option = this.options[event.target.selectedOptions[0].dataset.key]
      const value = option.value !== undefined ? option.value : option
      this.state = value
      this.$emit('update:modelValue', value)
      this.$emit('update:value', value, event)
      this.$emit('input', value, event)
    }
  },
  render() {
    this.readWrapper()
    const { onChange, ...control } = splitAttrs(this.$attrs).control
    const base = this.custom ? 'custom-select' : 'form-control'
    const options = (this.options || []).map((option, key) => {
      const isObject = option !== null && typeof option === 'object'
      const value = isObject ? option.value : option
      return h('option', {
        key,
        value,
        ...(isObject ? option.attrs : {}),
        disabled: isObject ? option.disabled : undefined,
        selected: value === this.current,
        'data-key': key
      }, String(isObject ? option.label || option.value : option))
    })
    return renderField(this, h('select', {
      ...control,
      id: this.safeId,
      class: this.controlClasses(this.custom ? base : `form-control${this.plaintext ? '-plaintext' : ''}`, base),
      onChange: [this.onSelect].concat(onChange || [])
    }, [
      this.placeholder ? h('option', { value: '', selected: true, hidden: true }, this.placeholder) : null,
      ...options
    ]))
  }
}
