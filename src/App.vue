<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppLayout from '@/layouts/AppLayout.vue'

const route = useRoute()
const isGuestRoute = computed(() => Boolean(route.meta.guestOnly))
</script>

<template>
  <router-view v-if="isGuestRoute" />
  <AppLayout v-else>
    <router-view />
  </AppLayout>
</template>
