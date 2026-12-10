<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { X } from 'lucide-vue-next'
import { cn } from '@/lib/utils'

const props = defineProps<{
  open: boolean
  title?: string
  description?: string
  class?: HTMLAttributes['class']
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

function close() {
  emit('update:open', false)
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="props.open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      @click.self="close"
    >
      <div
        :class="cn('relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-6 text-card-foreground shadow-lg', props.class)"
      >
        <div v-if="props.title || props.description" class="mb-4 pr-8">
          <h3 v-if="props.title" class="text-lg font-semibold leading-none tracking-tight">
            {{ props.title }}
          </h3>
          <p v-if="props.description" class="mt-1.5 text-sm text-muted-foreground">
            {{ props.description }}
          </p>
        </div>
        <button
          type="button"
          class="absolute right-4 top-4 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          @click="close"
          aria-label="Tutup"
        >
          <X class="h-4 w-4" />
        </button>
        <slot />
      </div>
    </div>
  </Teleport>
</template>
