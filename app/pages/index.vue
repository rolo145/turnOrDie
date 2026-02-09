<script setup lang="ts">
const nickname = ref('');
const selectedColor = ref('#4ade80'); // Default green
const selectedIcon = ref('default');
const router = useRouter();
const route = useRoute();

const { iconNames, icons, isLoading } = useHeadIcons();
const { soundEnabled, enableSound, startMenuBgm, stopMenuBgm } = useSfx();

const colors = [
  '#A3E635', // 
  '#10B981', // 
  '#3B82F6', // 
  '#EF4444', // 
  '#FACC15', //
  '#00FFFF',
  '#FF00FF', 
  '#FF5F1F',
  '#9D00FF', 
];

function joinGame() {
  if (!nickname.value.trim()) return;

  const query: any = {
    nickname: nickname.value,
    color: selectedColor.value,
    headIcon: selectedIcon.value
  };

  // Preserve host parameter if it exists in current URL
  if (route.query.host) {
    query.host = route.query.host;
  }

  router.push({
    path: '/game',
    query
  });
}

onMounted(() => {
  const primeAudio = () => {
    if (soundEnabled.value) {
      startMenuBgm();
    } else {
      enableSound('menu');
    }
    window.removeEventListener('pointerdown', primeAudio);
    window.removeEventListener('keydown', primeAudio);
  };
  const addPrimeListeners = () => {
    window.addEventListener('pointerdown', primeAudio, { once: true });
    window.addEventListener('keydown', primeAudio, { once: true });
  };
  const attempt = startMenuBgm();
  if (attempt && typeof (attempt as Promise<boolean>).then === 'function') {
    (attempt as Promise<boolean>).then((ok) => {
      if (!ok) addPrimeListeners();
    });
  } else {
    addPrimeListeners();
  }
});

onUnmounted(() => {
  stopMenuBgm();
});
</script>

<template>
  <div class="w-full min-h-screen flex items-start justify-center bg-gray-950 text-white relative py-8 px-4">
    <!-- Background Decor -->
    <div class="absolute inset-0 z-0 opacity-20 pointer-events-none">
        <div class="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary-500 rounded-full blur-[150px]"></div>
        <div class="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-purple-500 rounded-full blur-[150px]"></div>
    </div>

    <UCard class="scroll-panel w-full max-w-4xl bg-gray-900/80 backdrop-blur-xl border border-gray-800 shadow-2xl relative z-10 ring-1 ring-white/10 p-6 max-h-[calc(100vh-4rem)] overflow-y-auto">
      <template #header>
        <div class="flex flex-col items-center gap-4">
            <!-- Simple CSS Logo -->
            <div class="w-40 h-40">
                  <img src="~/assets/icons/logo.png" alt="Logo" class="w-full h-full object-contain" />
            </div>
            <p class="text-center text-gray-400 text-lg font-medium">Join the arena</p>
        </div>
      </template>

      <div class="space-y-8 py-4">
        <UFormField label="Choose your Nickname" class="font-bold text-gray-200 text-xl">
          <UInput 
            v-model="nickname" 
            placeholder="e.g. SnakeMaster99" 
            size="xl"
            autofocus
            class="mt-2"
            autocomplete="off"
            @keyup.enter="joinGame"
          >
            <template #leading>
                <span class="text-gray-500 text-xl">@</span>
            </template>
          </UInput>
        </UFormField>

        <UFormField label="Select Team Color" class="font-bold text-gray-200 text-xl">
          <div class="mt-2 bg-gray-950/50 rounded-xl border border-gray-800 p-6">
            <div class="flex flex-wrap gap-4 justify-center">
              <button
                v-for="color in colors"
                :key="color"
                class="w-16 h-16 rounded-full transition-all duration-200 hover:scale-110 focus:outline-none"
                :class="selectedColor === color ? 'ring-4 ring-offset-0 ring-emerald-400 scale-110 shadow-[0_0_20px_' + color + ']' : 'opacity-80 hover:opacity-100'"
                :style="{ backgroundColor: color }"
                @click="selectedColor = color"
              />
            </div>
          </div>
        </UFormField>

        <UFormField label="Choose your Head Icon" class="font-bold text-gray-200 text-xl">
          <div class="mt-2 bg-gray-950/50 rounded-xl border border-gray-800 p-6">
            <div v-if="isLoading" class="flex justify-center py-8">
              <div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
            </div>
            <div v-else class="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-4 justify-items-center">
              <button
                v-for="name in iconNames"
                :key="name"
                class="w-16 h-16 rounded-full transition-all duration-200 focus:outline-none bg-gray-900 flex items-center justify-center p-2 overflow-hidden"
                :class="selectedIcon === name ? 'opacity-100 ring-4 ring-offset-0 ring-emerald-400 shadow-[0_0_20px_#10b981]' : 'opacity-60 hover:opacity-100'"
                @click="selectedIcon = name"
              >
                <img
                  :src="icons.get(name)?.src"
                  :alt="name"
                  class="w-full h-full object-cover rounded-full"
                />
              </button>
              <div v-if="iconNames.length === 0" class="text-gray-500 italic text-sm col-span-full py-4 text-center">
                  No icons found in assets/icons/head/
              </div>
            </div>
          </div>
        </UFormField>

        <UButton 
            block 
            size="xl" 
            color="primary" 
            variant="solid" 
            @click="joinGame"
            :disabled="!nickname.trim()"
            class="mt-8 font-bold text-2xl h-20 rounded-2xl"
        >
          Enter the Arena
        </UButton>
      </div>
      
      <template #footer>
        <div class="text-center text-sm text-gray-600">
            Roland Botka @ {{ new Date().getFullYear() }} • Use arrow keys to play
        </div>
      </template>
    </UCard>
  </div>
</template>

<style scoped>
/* Custom scrollbar only for the panel */
:global(.scroll-panel::-webkit-scrollbar) {
  width: 8px;
}
:global(.scroll-panel::-webkit-scrollbar-track) {
  background: #030712; /* gray-950 */
}
:global(.scroll-panel::-webkit-scrollbar-thumb) {
  background: #374151; /* gray-700 */
  border-radius: 10px;
}
:global(.scroll-panel::-webkit-scrollbar-thumb:hover) {
  background: #4b5563; /* gray-600 */
}
</style>
