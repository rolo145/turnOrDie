<script setup lang="ts">
const route = useRoute();
const router = useRouter();

const nickname = route.query.nickname as string;
const color = route.query.color as string;
const headIcon = route.query.headIcon as string || 'default';
const hostKey = route.query.host as string || '';

onMounted(() => {
    if (!nickname || !color) {
        // If missing essentials, we can't play.
        router.replace('/');
    }
});
</script>

<template>
  <div class="min-h-screen bg-gray-950 flex flex-col items-center justify-center">
    <ClientOnly>
       <GameCanvas
        v-if="nickname && color"
        :nickname="nickname"
        :color="color"
        :head-icon="headIcon"
        :host-key="hostKey"
       />
       <template #fallback>
         <div class="text-white">Loading Arena...</div>
       </template>
    </ClientOnly>
    
    <div class="absolute top-4 left-4 text-gray-500 text-xs">
        Playing as <span :style="{ color: color }" class="font-bold">{{ nickname }}</span>
    </div>
  </div>
</template>
