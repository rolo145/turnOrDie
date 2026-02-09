const SFX_SOURCES: Record<string, string> = {
  eat: '/sfx/eat.mp3',
  power: '/sfx/power.mp3',
  bad: '/sfx/bad.mp3',
  slow: '/sfx/slow.mp3',
  fast: '/sfx/fast.mp3',
  die: '/sfx/die.mp3',
  respawn: '/sfx/respawn.mp3',
};

export function useSfx() {
  const soundEnabled = useState<boolean>('sound-enabled', () => true);
  const audioMap = useState<Map<string, HTMLAudioElement>>('sound-audios', () => new Map());
  const bgmAudio = useState<HTMLAudioElement | null>('bgm-audio', () => null);
  const menuBgmAudio = useState<HTMLAudioElement | null>('menu-bgm-audio', () => null);

  function playAudio(audio: HTMLAudioElement) {
    try {
      const result = audio.play();
      if (result && typeof result.then === 'function') {
        return result.then(() => true).catch(() => false);
      }
      return Promise.resolve(true);
    } catch {
      return Promise.resolve(false);
    }
  }

  function getAudio(name: string) {
    const existing = audioMap.value.get(name);
    if (existing) return existing;

    const src = SFX_SOURCES[name];
    if (!src) return null;

    const audio = new Audio(src);
    audio.preload = 'auto';
    audioMap.value.set(name, audio);
    return audio;
  }

  function preload() {
    Object.keys(SFX_SOURCES).forEach((key) => {
      getAudio(key);
    });
  }

  function ensureBgm() {
    if (bgmAudio.value) return bgmAudio.value;
    const audio = new Audio('/sfx/bgm.mp3');
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0.1;
    bgmAudio.value = audio;
    return audio;
  }

  function ensureMenuBgm() {
    if (menuBgmAudio.value) return menuBgmAudio.value;
    const audio = new Audio('/sfx/menu.mp3');
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0.12;
    menuBgmAudio.value = audio;
    return audio;
  }

  function startBgm() {
    if (!soundEnabled.value) return;
    stopMenuBgm();
    const audio = ensureBgm();
    return playAudio(audio);
  }

  function stopBgm() {
    const audio = bgmAudio.value;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }

  function startMenuBgm() {
    if (!soundEnabled.value) return;
    stopBgm();
    const audio = ensureMenuBgm();
    return playAudio(audio);
  }

  function stopMenuBgm() {
    const audio = menuBgmAudio.value;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
  }

  function playSfx(name: string, volume = 0.85) {
    if (!soundEnabled.value) return;
    const audio = getAudio(name);
    if (!audio) return;

    audio.volume = volume;
    try {
      audio.currentTime = 0;
    } catch {
      // Some browsers throw if not yet ready; ignore.
    }
    audio.play().catch(() => {
      // Autoplay restrictions or not ready; ignore.
    });
  }

  function enableSound(kind: 'game' | 'menu' | 'none' = 'game') {
    soundEnabled.value = true;
    preload();
    // no UI click sound
    if (kind === 'game') startBgm();
    if (kind === 'menu') startMenuBgm();
  }

  function disableSound() {
    soundEnabled.value = false;
    stopBgm();
  }

  function toggleSound() {
    if (soundEnabled.value) {
      disableSound();
    } else {
      enableSound();
    }
  }

  return {
    soundEnabled,
    enableSound,
    disableSound,
    toggleSound,
    playSfx,
    startBgm,
    stopBgm,
    startMenuBgm,
    stopMenuBgm,
  };
}
