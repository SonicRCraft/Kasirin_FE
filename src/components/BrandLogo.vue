<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    class?: string
    inverted?: boolean
  }>(),
  {
    class: 'h-8 w-8',
    inverted: false,
  },
)
</script>

<template>
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    :class="props.class"
    aria-hidden="true"
  >
    <rect width="36" height="36" rx="9" :fill="props.inverted ? '#FFFFFF' : '#2563EB'" />
    <path
      d="M10 8.5C10 7.67157 10.6716 7 11.5 7H24.5C25.3284 7 26 7.67157 26 8.5V28.5L23.3 26.7L20.65 28.5L18 26.7L15.35 28.5L12.7 26.7L10 28.5V8.5Z"
      :fill="props.inverted ? '#2563EB' : '#FFFFFF'"
    />
    <rect x="13" y="11" width="10" height="2.2" rx="1" :fill="props.inverted ? '#FFFFFF' : '#1E40AF'" />
    <rect
      x="13"
      y="15.5"
      width="6.5"
      height="2"
      rx="1"
      :fill="props.inverted ? '#DBEAFE' : '#64748B'"
      opacity="0.7"
    />
    <rect x="13" y="19.5" width="10" height="2.2" rx="1" :fill="props.inverted ? '#93C5FD' : '#059669'" />
  </svg>
</template>
