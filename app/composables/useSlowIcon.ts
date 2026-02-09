import slowIcon from '~/assets/icons/slow.svg'

export function useSlowIcon() {
    const slowImg = ref<HTMLImageElement | null>(null)

    onMounted(() => {
        const img = new Image()
        img.src = slowIcon
        img.onload = () => {
            slowImg.value = img
        }
    })

    return {
        slowImg
    }
}
