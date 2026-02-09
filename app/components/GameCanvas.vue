<script setup lang="ts">
import { io, type Socket } from 'socket.io-client';
import { useSfx } from '~/composables/useSfx';
import type { Player, Food, Point } from '~/utils/types';

const props = defineProps<{
  nickname: string;
  color: string;
  headIcon?: string;
  hostKey?: string;
}>();

const emit = defineEmits(['joined', 'dead']);

const canvasRef = ref<HTMLCanvasElement | null>(null);
const socket = ref<Socket | null>(null);
const players = ref<Player[]>([]);
const foods = ref<Food[]>([]);
const arenaSize = ref({ width: 800, height: 600 });
const myId = ref<string | null>(null);
const currentDir = ref<'left' | 'right' | null>(null);
const isBoosting = ref(false);
const isFull = ref(false);
const fullMessage = ref('');
const showControls = ref(false);
const isHost = ref(false);
const hostId = ref<string | null>(null);
const { soundEnabled, toggleSound, playSfx, enableSound, startBgm, stopBgm } = useSfx();

type PlayerTick = Omit<Player, 'trail'> & { trail?: Point[] };
type MeSnapshot = {
  isDead: boolean;
  score: number;
  isImmortal: boolean;
  isControlsSwapped: boolean;
  speedMultiplier: number;
  speedEffectUntil: number;
};
const lastMe = ref<MeSnapshot | null>(null);

// Load head icons
const { getIcon } = useHeadIcons();

// Load meal icons
const { getIcon: getMealIcon, isLoading: mealIconsLoading } = useMealIcons();

// Load immortality icon
const { immortalImg } = useImmortalIcon();

// Load bug icon
const { bugImg } = useBugIcon();

// Load slow/speed icons
const { slowImg } = useSlowIcon();
const { speedImg } = useSpeedIcon();


onMounted(() => {
  // Try autoplay first; if blocked, fall back to user gesture.
  const primeAudio = () => {
    if (soundEnabled.value) {
      startBgm();
    } else {
      enableSound('game');
    }
    window.removeEventListener('pointerdown', primeAudio);
    window.removeEventListener('keydown', primeAudio);
  };
  const addPrimeListeners = () => {
    window.addEventListener('pointerdown', primeAudio, { once: true });
    window.addEventListener('keydown', primeAudio, { once: true });
  };
  const attempt = startBgm();
  if (attempt && typeof (attempt as Promise<boolean>).then === 'function') {
    (attempt as Promise<boolean>).then((ok) => {
      if (!ok) addPrimeListeners();
    });
  } else {
    addPrimeListeners();
  }

  // Connect to the socket server
  socket.value = io({
    path: '/api/socket.io'
  });

  socket.value.on('connect', () => {
    console.log('Connected to server', socket.value?.id);
    myId.value = socket.value?.id || null;
    
    // Join logic
    socket.value?.emit('join', {
      nickname: props.nickname,
      color: props.color,
      headIcon: props.headIcon || 'default',
      hostKey: props.hostKey
    });
  });

  socket.value.on('joined', (data: { id: string, arena: { width: number, height: number }, isHost?: boolean }) => {
      arenaSize.value = data.arena;
      isHost.value = data.isHost || false;
      if (isHost.value) {
        console.log('👑 You are the host!');
      }
      initCanvas();
  });

  socket.value.on('full', (data: { message: string }) => {
      isFull.value = true;
      fullMessage.value = data.message;
  });

  socket.value.on('tick', (data: { players: PlayerTick[], hostId?: string }) => {
    const prevById = new Map(players.value.map(p => [p.id, p]));
    players.value = data.players.map(p => ({
      ...p,
      trail: p.trail ?? prevById.get(p.id)?.trail ?? [],
    }));
    hostId.value = data.hostId || null;
    handleSfx();
    draw();
  });

  socket.value.on('foods:update', (data: { foods: Food[] }) => {
    foods.value = data.foods;
    draw();
  });

  socket.value.on('food:ate', (data: { events: { playerId: string; type: string }[] }) => {
    const mine = data.events.find(e => e.playerId === myId.value);
    if (!mine) return;
    if (mine.type === 'IMMORTALITY') playSfx('power', 0.95);
    else if (mine.type === 'BUG') playSfx('bad', 0.95);
    else if (mine.type === 'SLOW') playSfx('slow', 0.85);
    else if (mine.type === 'SPEED') playSfx('fast', 0.85);
    else playSfx('eat', 0.85);
  });
  
  socket.value.on('update', (data: { players: Player[], foods: Food[], hostId?: string }) => {
      players.value = data.players;
      foods.value = data.foods || [];
      hostId.value = data.hostId || null;
      handleSfx();
      draw();
  });

  socket.value.on('kicked', (data: { reason: string }) => {
    console.log('You were kicked:', data.reason);
    alert(`Kicked: ${data.reason}`);
    navigateTo('/');
  });

  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('keyup', handleKeyup);
  window.addEventListener('resize', handleResize);
  handleResize();
});

onUnmounted(() => {
  if (socket.value) socket.value.disconnect();
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('keyup', handleKeyup);
  window.removeEventListener('resize', handleResize);
});

function handleResize() {
    if (canvasRef.value) {
        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;

        canvasRef.value.style.width = `${width}px`;
        canvasRef.value.style.height = `${height}px`;
        canvasRef.value.width = Math.floor(width * dpr);
        canvasRef.value.height = Math.floor(height * dpr);

        const ctx = canvasRef.value.getContext('2d');
        if (ctx) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }
}

function emitInput() {
    if (!socket.value) return;
    socket.value.emit('input', {
        dir: currentDir.value,
        boost: isBoosting.value
    });
}

function handleKeydown(e: KeyboardEvent) {
    if (!socket.value) return;
    
    let changed = false;
    if (e.key === 'h' || e.key === 'H') {
        showControls.value = !showControls.value;
    }
    if (e.key === 'ArrowLeft' && currentDir.value !== 'left') {
        currentDir.value = 'left';
        changed = true;
        e.preventDefault();
    }
    if (e.key === 'ArrowRight' && currentDir.value !== 'right') {
        currentDir.value = 'right';
        changed = true;
        e.preventDefault();
    }
    if (e.key === ' ' && !isBoosting.value && !isSlowed.value && !isFast.value) {
        isBoosting.value = true;
        changed = true;
        e.preventDefault(); // Prevent page scroll
    }
    if (e.key === 'Enter' && isDead.value) {
        respawn();
    }

    if (changed) emitInput();
}

function handleKeyup(e: KeyboardEvent) {
    if (!socket.value) return;
    
    let changed = false;
    if (e.key === 'ArrowLeft' && currentDir.value === 'left') {
        currentDir.value = null;
        changed = true;
    }
    if (e.key === 'ArrowRight' && currentDir.value === 'right') {
        currentDir.value = null;
        changed = true;
    }
    if (e.key === ' ') {
        isBoosting.value = false;
        changed = true;
    }

    if (changed) emitInput();
}

function initCanvas() {
    handleResize();
}

function handleSfx() {
    const me = players.value.find(p => p.id === myId.value);
    if (!me) return;

    const snapshot: MeSnapshot = {
        isDead: me.isDead,
        score: me.score,
        isImmortal: me.isImmortal,
        isControlsSwapped: me.isControlsSwapped,
        speedMultiplier: me.speedMultiplier,
        speedEffectUntil: me.speedEffectUntil,
    };

    const prev = lastMe.value;
    if (!prev) {
        lastMe.value = snapshot;
        return;
    }

    if (!prev.isDead && snapshot.isDead) {
        playSfx('die', 1.0);
        stopBgm();
    }
    if (prev.isDead && !snapshot.isDead) {
        playSfx('respawn', 0.95);
        startBgm();
    }
    // eat sound is handled by server event to avoid delay
    if (snapshot.score < prev.score) playSfx('bad', 0.95);
    if (!prev.isImmortal && snapshot.isImmortal) playSfx('power', 0.95);
    if (!prev.isControlsSwapped && snapshot.isControlsSwapped) playSfx('bad', 0.95);
    if (prev.speedMultiplier === 1 && snapshot.speedMultiplier !== 1 && Date.now() < snapshot.speedEffectUntil) {
        playSfx('speed', 0.85);
    }

    lastMe.value = snapshot;
}

function draw() {
  const ctx = canvasRef.value?.getContext('2d');
  if (!ctx) return;

  const width = canvasRef.value?.clientWidth || 0;
  const height = canvasRef.value?.clientHeight || 0;

  // Find my player for camera
  const me = players.value.find(p => p.id === myId.value);
  const cameraX = me ? me.pos.x : arenaSize.value.width / 2;
  const cameraY = me ? me.pos.y : arenaSize.value.height / 2;

  // Clear background
  ctx.fillStyle = '#0f172a'; // slightly lighter than before
  ctx.fillRect(0, 0, width, height);
  
  ctx.save();
  // Center camera on player
  ctx.translate(width / 2 - cameraX, height / 2 - cameraY);

  // Draw Arena Boundary
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.strokeRect(0, 0, arenaSize.value.width, arenaSize.value.height);

  // Draw Grid
  drawGrid(ctx);
  // Draw Food
  foods.value.forEach((f: Food) => {
      let icon = getMealIcon(f.type.toLowerCase());
      
      if (f.type === 'IMMORTALITY' && immortalImg.value) {
          icon = immortalImg.value;
      }
      
      if (f.type === 'BUG' && bugImg.value) {
          icon = bugImg.value;
      }
      
      if (f.type === 'SLOW' && slowImg.value) {
          icon = slowImg.value;
      }
      
      if (f.type === 'SPEED' && speedImg.value) {
          icon = speedImg.value;
      }

      if (icon) {
          // Draw with a subtle glow
          ctx.shadowBlur = 10;
          if (f.type === 'IMMORTALITY') ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
          else if (f.type === 'BUG') ctx.shadowColor = 'rgba(239, 68, 68, 0.8)'; // Red for bug
          else ctx.shadowColor = 'rgba(74, 222, 128, 0.5)';
          
          // Draw the icon centered on the food position
          const size = 50;
          ctx.drawImage(
              icon, 
              f.pos.x - size / 2, 
              f.pos.y - size / 2, 
              size, 
              size
          );
          
          // Reset shadow for next drawings
          ctx.shadowBlur = 0;
      } else {
          // Fallback to simple circle if icon not loaded
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(f.pos.x, f.pos.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f0'; // inner green
          ctx.beginPath();
          ctx.arc(f.pos.x, f.pos.y, 4, 0, Math.PI * 2);
          ctx.fill();
      }
  });

    // Draw players
  players.value.forEach((p: Player) => {
    if (p.isDead) ctx.globalAlpha = 0.3;
    
    // Immortality flickering effect
    if (p.isImmortal && !p.isDead) {
        // Flicker every 100ms
        const flicker = Math.floor(Date.now() / 100) % 2 === 0;
        ctx.globalAlpha = flicker ? 0.3 : 1.0;
        
        // Add a strong golden glow for immortal snakes
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#FFD700'; // Gold
        
        // Make the line thicker for immortal snakes
        ctx.lineWidth = 12;
    }

    if (p.isControlsSwapped && !p.isDead) {
        // Red flickering or tint for swapped controls?
        // Let's add a red shadow
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#EF4444';
    }

    ctx.strokeStyle = p.color;
    // Default lineWidth is 8, set above to 12 if immortal
    if (!(p.isImmortal && !p.isDead)) {
        ctx.lineWidth = 8;
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Draw trail
    if (p.trail.length > 1 && p.trail[0]) {
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i++) {
             const prev = p.trail[i-1];
             const curr = p.trail[i];
             if (!prev || !curr) continue;

             const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
             const maxGap = 32;
             if (dist > maxGap) {
                 ctx.stroke(); // finish prev segment
                 ctx.beginPath();
                 ctx.moveTo(curr.x, curr.y);
             } else {
                 ctx.lineTo(curr.x, curr.y);
             }
        }
        ctx.stroke();
    }
    
    // Draw Head
    const icon = getIcon(p.headIcon || 'default');
    const iconSize = 64; // Enlarged size
    
    if (icon && icon.complete && icon.naturalWidth > 0) {
      ctx.save();
      ctx.translate(p.pos.x, p.pos.y);
      ctx.rotate(p.angle + Math.PI / 2);
      
      ctx.beginPath();
      ctx.arc(0, -iconSize / 2, iconSize / 2, 0, Math.PI * 2);
      ctx.clip();
      
      ctx.drawImage(icon, -iconSize / 2, -iconSize, iconSize, iconSize);
      ctx.restore();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Add "IMMORTAL" text above the head if immortal
    if (p.isImmortal && !p.isDead) {
        ctx.fillStyle = '#FFD700';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#000';
        ctx.fillText('IMMORTAL', p.pos.x, p.pos.y - 40);
    }

    if (p.isControlsSwapped && !p.isDead) {
        ctx.fillStyle = '#EF4444';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#000';
        ctx.fillText('BUGGED!', p.pos.x, p.pos.y - 60);
    }

    // Speed indicators
    if (Date.now() < p.speedEffectUntil && !p.isDead) {
        const isFast = p.speedMultiplier > 1;
        ctx.fillStyle = isFast ? '#22C55E' : '#3B82F6';
        ctx.font = 'bold 16px sans-serif';
        ctx.textAlign = 'center';
        ctx.shadowBlur = 4;
        ctx.shadowColor = '#000';
        ctx.fillText(isFast ? 'TURBO!' : 'SLOWED', p.pos.x, p.pos.y - (p.isControlsSwapped ? 80 : 60));
    }
    
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
  });
  
  ctx.restore();

  // Draw Minimap (after restore to use screen space)
  drawMinimap(ctx, width, height, cameraX, cameraY);
}

function drawGrid(ctx: CanvasRenderingContext2D) {
    const gridSize = 100;
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.3)';
    ctx.lineWidth = 1;

    for (let x = 0; x <= arenaSize.value.width; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, arenaSize.value.height);
    }
    for (let y = 0; y <= arenaSize.value.height; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(arenaSize.value.width, y);
    }
    ctx.stroke();
}

function drawMinimap(ctx: CanvasRenderingContext2D, screenWidth: number, screenHeight: number, cameraX: number, cameraY: number) {
    const miniMapSize = 150;
    const padding = 20;
    const scale = miniMapSize / Math.max(arenaSize.value.width, arenaSize.value.height);
    
    const x = screenWidth - miniMapSize - padding;
    const y = padding;

    ctx.save();
    ctx.translate(x, y);

    // Background
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(0, 0, arenaSize.value.width * scale, arenaSize.value.height * scale);
    
    // Boundary
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, arenaSize.value.width * scale, arenaSize.value.height * scale);

    // Food
    ctx.fillStyle = 'rgba(74, 222, 128, 0.4)';
    foods.value.forEach(f => {
        ctx.fillRect(f.pos.x * scale - 1, f.pos.y * scale - 1, 2, 2);
    });

    // Players
    players.value.forEach(p => {
        if (p.isDead) return;
        ctx.fillStyle = p.color;
        const size = p.id === myId.value ? 4 : 3;
        ctx.beginPath();
        ctx.arc(p.pos.x * scale, p.pos.y * scale, size, 0, Math.PI * 2);
        ctx.fill();
        
        if (p.id === myId.value) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 1;
            ctx.stroke();
        }
    });

    // Viewport indicator
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1;
    const viewW = screenWidth * scale;
    const viewH = screenHeight * scale;
    const viewX = (cameraX - screenWidth / 2) * scale;
    const viewY = (cameraY - screenHeight / 2) * scale;
    ctx.strokeRect(viewX, viewY, viewW, viewH);

    ctx.restore();
}



const sortedPlayers = computed(() => {
    return [...players.value].sort((a, b) => b.score - a.score);
});

const isDead = computed(() => {
    const me = players.value.find((p: Player) => p.id === myId.value);
    return me?.isDead || false;
});

const isSlowed = computed(() => {
    const me = players.value.find((p: Player) => p.id === myId.value);
    if (!me) return false;
    return Date.now() < me.speedEffectUntil && me.speedMultiplier < 1;
});

const isFast = computed(() => {
    const me = players.value.find((p: Player) => p.id === myId.value);
    if (!me) return false;
    return Date.now() < me.speedEffectUntil && me.speedMultiplier > 1;
});

const myScore = computed(() => {
    const me = players.value.find((p: Player) => p.id === myId.value);
    return me?.score || 0;
});

function respawn() {
    if (socket.value) {
        socket.value.emit('respawn', {
          nickname: props.nickname,
          color: props.color,
          headIcon: props.headIcon || 'default'
        });
    }
}

function kickAllPlayers() {
    if (!isHost.value || !socket.value) {
        console.warn('Only host can kick players');
        return;
    }

    const confirm = window.confirm('Kick all players from the arena?');
    if (!confirm) return;

    socket.value.emit('host:kickAll');
}
</script>

<template>
  <div class="fixed inset-0 bg-gray-950 flex items-center justify-center overflow-hidden">
    <!-- Scoreboard Overlay -->
    <div class="absolute top-4 left-4 z-10 bg-gray-900/80 p-4 rounded-xl border border-gray-700 backdrop-blur pointer-events-none">
        <h3 class="text-xs font-bold text-gray-400 uppercase mb-2">Leaderboard</h3>
        <div class="flex flex-col gap-1">
            <div v-for="p in sortedPlayers" :key="p.id" class="flex items-center gap-2 text-sm">
                <span class="w-3 h-3 rounded-full shadow-[0_0_8px]" :style="{ backgroundColor: p.color, boxShadow: `0 0 8px ${p.color}` }"></span>
                <span :class="{ 'line-through text-gray-600': p.isDead, 'text-white font-bold': !p.isDead }">
                  {{ p.id === hostId ? '👑 ' : '' }}{{ p.nickname }}
                </span>
                <span class="text-gray-400 ml-auto">{{ p.score }}</span>
            </div>
            <div v-if="players.length === 0" class="text-gray-500 italic text-xs">Waiting for players...</div>
        </div>
    </div>

    <!-- Host Controls Panel -->
    <div
      v-if="isHost && !isDead"
      class="absolute top-[200px] left-4 z-10 bg-gray-900/80 p-4 rounded-xl border border-amber-500 backdrop-blur pointer-events-auto"
    >
      <div class="flex items-center gap-2 mb-3">
        <span class="text-xl">👑</span>
        <h3 class="text-xs font-bold text-amber-400 uppercase">Host Controls</h3>
      </div>
      <UButton
        size="sm"
        color="error"
        variant="solid"
        block
        @click="kickAllPlayers"
        class="font-bold"
      >
        🚫 Kick All Players
      </UButton>
    </div>

    <!-- Sound Toggle -->
    <div class="absolute bottom-4 left-4 z-10">
        <button
            type="button"
            class="bg-gray-900/80 border border-gray-700 text-gray-200 text-xs px-3 py-2 rounded-lg backdrop-blur hover:border-gray-500 transition"
            @click="toggleSound"
        >
            Sound: <span class="font-bold">{{ soundEnabled ? 'On' : 'Off' }}</span>
        </button>
    </div>

    <!-- Controls Hint -->
    <div class="absolute bottom-16 left-4 z-10 text-gray-500 text-xs bg-gray-900/70 px-3 py-2 rounded-lg border border-gray-800 backdrop-blur">
        Press <span class="font-bold text-gray-300">H</span> for controls
    </div>

    <!-- Controls Overlay -->
    <div 
        v-if="showControls" 
        class="absolute bottom-4 right-4 z-20 bg-gray-900/90 p-4 rounded-xl border border-gray-700 backdrop-blur max-w-xs"
    >
        <div class="text-xs font-bold text-gray-400 uppercase mb-2">Controls</div>
        <div class="text-sm text-gray-200">Arrow Left / Right: Turn</div>
        <div class="text-sm text-gray-200">Space: Boost</div>
        <div class="text-sm text-gray-200">Enter: Respawn</div>
        <div class="text-sm text-gray-200">H: Toggle this panel</div>
    </div>

    <!-- Death Overlay -->
    <div 
        v-if="isDead" 
        class="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
    >
        <div class="bg-gray-900/95 border-4 border-red-500 rounded-3xl p-12 text-center shadow-2xl max-w-md w-full mx-4">
            <div class="mb-6">
                <h2 class="text-6xl font-extrabold text-red-500 mb-2 animate-pulse">💀</h2>
                <h3 class="text-4xl font-bold text-white mb-4">You Died!</h3>
                <p class="text-gray-400 text-lg mb-2">Better luck next time</p>
                <div class="text-2xl font-bold text-white mt-4">
                    Final Score: <span class="text-primary-400">{{ myScore }}</span>
                </div>
                <div class="text-gray-400 text-lg mt-4">
                    Press Enter or click to respawn
                </div>
            </div>
            <div class="flex flex-col gap-4">
                <UButton 
                    size="xl" 
                    color="primary" 
                    variant="solid"
                    block
                    @click="respawn"
                    class="font-bold text-xl h-16 rounded-2xl"
                >
                    🔄 Respawn
                </UButton>
                <UButton
                    size="xl"
                    color="neutral"
                    variant="ghost"
                    block
                    @click="navigateTo('/')"
                    class="font-bold text-xl h-16 rounded-2xl"
                >
                    ⬅️ Change Nickname
                </UButton>
            </div>
        </div>
    </div>

    <!-- Server Full Overlay -->
    <div 
        v-if="isFull" 
        class="absolute inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md"
    >
        <div class="bg-gray-900/95 border-4 border-amber-500 rounded-3xl p-12 text-center shadow-2xl max-w-md w-full mx-4">
            <div class="mb-6">
                <h2 class="text-6xl font-extrabold text-amber-500 mb-2">🚫</h2>
                <h3 class="text-4xl font-bold text-white mb-4">Arena Full</h3>
                <p class="text-gray-400 text-lg mb-6">{{ fullMessage }}</p>
            </div>
            <UButton
                size="xl"
                color="primary"
                variant="solid"
                block
                @click="navigateTo('/')"
                class="font-bold text-xl h-16 rounded-2xl"
            >
                ⬅️ Back to Home
            </UButton>
        </div>
    </div>

    <!-- Canvas Container -->
    <div class="relative w-full h-full">
        <canvas 
            ref="canvasRef" 
            class="bg-gray-900 block"
        ></canvas>
    </div>
  </div>
</template>
