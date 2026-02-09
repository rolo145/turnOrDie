import immortalIcon from '~/assets/icons/immortal.svg'

export function useImmortalIcon() {
  const immortalImg = ref<HTMLImageElement | null>(null)

  onMounted(() => {
    const img = new Image()
    img.src = immortalIcon
    img.onload = () => {
      immortalImg.value = img
    }
  })

  return {
    immortalImg
  }
}
