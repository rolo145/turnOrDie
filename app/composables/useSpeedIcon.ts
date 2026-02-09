import speedIcon from '~/assets/icons/speed.svg'

export function useSpeedIcon() {
  const speedImg = ref<HTMLImageElement | null>(null)

  onMounted(() => {
    const img = new Image()
    img.src = speedIcon
    img.onload = () => {
      speedImg.value = img
    }
  })

  return {
    speedImg
  }
}
