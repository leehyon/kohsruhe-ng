<script setup lang="ts">
import { navigation, type ChannelId } from './site';

defineProps<{ current: ChannelId; desktop?: boolean }>();
const desktopItems = navigation.filter(item => item.id !== 'home');
</script>

<template>
  <RouterLink
    v-for="item in desktop ? desktopItems : navigation" :key="item.id" :to="item.path" custom
    v-slot="{ href, navigate }"
  >
    <a
      :href="href" :data-lock="`Channel ${item.number}`"
      :aria-current="item.id === current ? (item.id === 'about' ? 'location' : 'page') : undefined"
      @click="navigate"
    >{{ item.name }}</a>
  </RouterLink>
</template>
