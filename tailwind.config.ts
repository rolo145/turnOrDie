import type { Config } from 'tailwindcss'

export default <Config>{
    content: [
        './app/components/**/*.{vue,js,ts}',
        './app/layouts/**/*.{vue,js,ts}',
        './app/pages/**/*.{vue,js,ts}',
        './app/composables/**/*.{vue,js,ts}',
        './app/plugins/**/*.{vue,js,ts}',
        './app/utils/**/*.{vue,js,ts}',
        './app/app.vue',
        './app/error.vue'
    ],
    theme: {
        extend: {},
    },
    plugins: [],
}
