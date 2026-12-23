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
    width="32"
    height="32"
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    :class="props.class"
    aria-hidden="true"
  >
    <rect width="36" height="36" rx="9" :fill="props.inverted ? '#FFFFFF' : '#2563EB'" />
    <path
      d="M8.5 14.5L10.3 9.2C10.55 8.48 11.22 8 11.98 8H24.02C24.78 8 25.45 8.48 25.7 9.2L27.5 14.5C27.5 16.05 26.25 17.3 24.7 17.3C23.58 17.3 22.62 16.65 22.15 15.7C21.68 16.65 20.72 17.3 19.6 17.3C18.48 17.3 17.52 16.65 17.05 15.7C16.58 16.65 15.62 17.3 14.5 17.3C13.38 17.3 12.42 16.65 11.95 15.7C11.48 16.65 10.52 17.3 9.4 17.3C8.55 17.3 8.5 16.05 8.5 14.5Z"
      :fill="props.inverted ? '#2563EB' : '#FFFFFF'"
    />
    <path
      d="M10.5 18.8H25.5V26.2C25.5 27.19 24.69 28 23.7 28H12.3C11.31 28 10.5 27.19 10.5 26.2V18.8Z"
      :fill="props.inverted ? '#2563EB' : '#FFFFFF'"
      fill-opacity="0.92"
    />
    <rect x="13" y="21" width="6.5" height="4.2" rx="1.1" :fill="props.inverted ? '#FFFFFF' : '#2563EB'" />
    <rect x="21" y="21" width="2.4" height="7" rx="0.8" :fill="props.inverted ? '#60A5FA' : '#93C5FD'" />
    <circle cx="28.5" cy="8.5" r="2.5" fill="#10B981" />
  </svg>
</template>
