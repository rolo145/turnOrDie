/**
 * useHeadIcons - Composable for loading and managing snake head icons
 * 
 * Dynamically loads all icons from assets/icons/head/ directory,
 * caches them as HTMLImageElement objects for canvas rendering,
 * and provides utilities for accessing icons.
 * 
 * @returns Object with icon management utilities
 * 
 * @example
 * const { icons, iconNames, isLoading, getIcon } = useHeadIcons()
 */
export function useHeadIcons() {
    const icons = ref<Map<string, HTMLImageElement>>(new Map())
    const iconNames = ref<string[]>([])
    const isLoading = ref(true)
    const loadingErrors = ref<string[]>([])

    /**
     * Get icon by name
     * @param name - Icon name (without extension)
     * @returns HTMLImageElement or null if not found
     */
    const getIcon = (name: string): HTMLImageElement | null => {
        return icons.value.get(name) || null
    }

    /**
     * Load a single icon
     * @param name - Icon name
     * @param path - Icon path
     */
    const loadIcon = (name: string, path: string): Promise<void> => {
        return new Promise((resolve, reject) => {
            const img = new Image()

            img.onload = () => {
                icons.value.set(name, img)
                resolve()
            }

            img.onerror = () => {
                loadingErrors.value.push(`Failed to load icon: ${name}`)
                console.error(`Failed to load icon: ${name} from ${path}`)
                reject(new Error(`Failed to load icon: ${name}`))
            }

            img.src = path
        })
    }

    /**
     * Load all icons from the assets/icons/head directory
     */
    const loadAllIcons = async () => {
        try {
            // Import all images from the head icons directory
            // Vite's glob import feature
            const iconModules = import.meta.glob('~/assets/icons/head/*.(png|jpg|jpeg|svg|webp)', { eager: true })

            const loadPromises: Promise<void>[] = []

            for (const path in iconModules) {
                // Extract filename without extension
                const filename = path.split('/').pop() || ''
                const name = filename.replace(/\.(png|jpg|jpeg|svg|webp)$/i, '')

                // Get the actual URL from the module
                const module = iconModules[path] as { default: string }
                const iconUrl = module.default

                iconNames.value.push(name)
                loadPromises.push(loadIcon(name, iconUrl))
            }

            // Wait for all icons to load
            await Promise.allSettled(loadPromises)

            // Sort icon names alphabetically
            iconNames.value.sort()

        } catch (error) {
            console.error('Error loading icons:', error)
            loadingErrors.value.push('Failed to load icon directory')
        } finally {
            isLoading.value = false
        }
    }

    // Load icons on mount
    onMounted(() => {
        loadAllIcons()
    })

    return {
        icons: readonly(icons),
        iconNames: readonly(iconNames),
        isLoading: readonly(isLoading),
        loadingErrors: readonly(loadingErrors),
        getIcon,
    }
}
