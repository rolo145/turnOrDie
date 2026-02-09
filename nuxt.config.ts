// https://nuxt.com/docs/api/configuration/nuxt-config
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Turn or Die',
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }
      ]
    }
  },
  vite: {
    plugins: [
      tailwindcss(),
    ],
    server: {
      hmr: {
        clientPort: process.env.HMR_PORT ? parseInt(process.env.HMR_PORT) : undefined,
      },
      allowedHosts: [
        '.ngrok-free.dev',
        '.ngrok.io',
      ],
    },
  },
  future: {
    compatibilityVersion: 4
  }
})
