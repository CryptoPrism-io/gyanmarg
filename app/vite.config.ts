import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Hashed build output (JS, CSS, and the ~72MB of module/level webp imported from
// src) is referenced by absolute CloudFront URL. CloudFront is now also the site's
// own origin (Firebase Hosting is retired), so this is effectively same-origin;
// it is kept so asset URLs stay stable. Unset in dev and for local builds.
//
// public/ files keep root-relative URLs: a service worker can only control the
// origin it is served from, and a cross-origin manifest.json breaks PWA install
// prompts in some browsers.
const rawAssetBase = process.env.VITE_ASSET_BASE ?? ''
const ASSET_BASE = rawAssetBase && !rawAssetBase.endsWith('/') ? `${rawAssetBase}/` : rawAssetBase

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    // The app has no sign-in in version 1, so it must not open connections to Google's sign-in hosts at launch.
    ...(mode === 'mobile'
      ? [{ name: 'no-sign-in-hints', transformIndexHtml: (html: string) => html.replace(/^\s*<link rel="(?:preconnect|dns-prefetch)" href="https:\/\/[a-z]+\.googleapis\.com">\n/gm, '') }]
      : []),
  ],
  ...(ASSET_BASE
    ? {
        experimental: {
          renderBuiltUrl(filename: string, { type }: { type: 'asset' | 'public' }) {
            return type === 'public' ? `/${filename}` : `${ASSET_BASE}${filename}`
          },
        },
      }
    : {}),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@/components': path.resolve(__dirname, './src/components'),
      '@/features': path.resolve(__dirname, './src/features'),
      '@/store': path.resolve(__dirname, './src/store'),
      '@/hooks': path.resolve(__dirname, './src/hooks'),
      '@/lib': path.resolve(__dirname, './src/lib'),
      '@/types': path.resolve(__dirname, './src/types'),
      '@/data': path.resolve(__dirname, './src/data'),
      '@/styles': path.resolve(__dirname, './src/styles'),
    },
  },
  build: {
    // Plates are listed by URL in lib/plates.ts and lib/levelPlates.ts; inlining the small ones as data URLs
    // would put them all in the chunk.
    assetsInlineLimit: (file) => (file.includes('/assets/plates/') ? false : undefined),
    // scripts/gen-precache.mjs reads dist/.vite/manifest.json to list the boot set and the quiz chunks.
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Vendor chunks
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/framer-motion')) {
            return 'framer-vendor';
          }
          if (id.includes('node_modules/zustand')) {
            return 'state-vendor';
          }
          // Flashcard data — lazy loaded, separate chunk
          if (id.includes('data/flashcards')) {
            return 'flashcard-data';
          }
          // Titles index: lazy routes import it statically and search imports it dynamically
          // from the entry. Without its own chunk Rollup folds it into the entry bundle.
          if (id.includes('data/pathway-titles.generated')) {
            return 'pathway-titles';
          }
          // No manual chunk for components/visualizations: Rollup pulled lucide-react and
          // lib/animations into it, so the entry imported all 840 KB of it on every screen.
        },
      },
    },
  },
}))
