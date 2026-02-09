import bugIcon from '~/assets/icons/bug.png'

export function useBugIcon() {
  const bugImg = ref<HTMLImageElement | null>(null)

  onMounted(() => {
    const img = new Image()
    img.src = bugIcon
    img.onload = () => {
      bugImg.value = img
    }
  })

  return {
    bugImg
  }
}
