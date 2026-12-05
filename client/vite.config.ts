import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
// import { VitePWA } from 'vite-plugin-pwa'
// import icons from './pwa/icons.json'

// https://vite.dev/config/
export default defineConfig({
    server: {
        port: 3000,
        proxy: {
            '/api': {
                target: 'http://localhost:3001/',
                changeOrigin: false,
                secure: false,
            },
        }
    },
    test: {
        globals: true,
        environment: "jsdom",
        setupFiles: "./tests/setupTests.ts",
    },
    plugins: [
        react(),
        // Does not work wiht the oauth flow, since the service worker will intercept the request to the backend and block the redirection to gamma's login page.
        // VitePWA({
        //     registerType: 'autoUpdate',
        //     manifest: {
        //         name: 'vevIT v4',
        //         short_name: 'vevIT',
        //         description: ' The third (and hopfully final) version of the booking applicaiton to book vev in the Sandlådan ',
        //         theme_color: '#17421c',
        //         background_color: '#232323',
        //         icons: icons,
        //         start_url: '.',
        //         display: 'fullscreen',
        //     },
        //     workbox: {
        //         runtimeCaching: [
        //         {
        //             // Match all /api requests
        //             urlPattern: /^\/api\/.*$/,
        //             handler: 'NetworkOnly',  // always go to backend
        //             method: 'GET',           // can add POST/PUT if needed
        //         },
        //         ],
        //     },
        // })
    ],
})
