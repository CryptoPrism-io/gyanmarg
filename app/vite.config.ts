import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import type { Plugin } from 'vite'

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

// The demo app (npm run build:demo) carries one module per shelf, cut to its first levels: about a tenth of the
// library. This plugin swaps the lesson files, and every index built from them, for the cut-down set that
// scripts/gen-demo-content.mjs wrote, so the rest of the library is not inside the app at all.
function demoContent(): Plugin {
  const dir = path.resolve(__dirname, 'src/data/demo')
  const keepFile = path.join(dir, 'keep.json')
  if (!existsSync(keepFile)) throw new Error('Demo build: run node scripts/gen-demo-content.mjs first')
  const keep: Record<string, string[]> = JSON.parse(readFileSync(keepFile, 'utf8'))
  const kept = (moduleId: string) => new Set(keep[moduleId] ?? [])
  const pick = (moduleId: string, byLesson: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(byLesson).filter(([lessonId]) => kept(moduleId).has(lessonId)))
  return {
    name: 'demo-content',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0]
      if (file.endsWith('/src/data/pathway-loader.ts')) {
        const start = code.indexOf('const registry')
        const end = code.indexOf('\n};', start) + 3
        const entries = Object.keys(keep)
          .map((m) => `  ${JSON.stringify(m)}: () => import('./demo/${m}.json').then((x) => x.default as unknown as PathwayLevel[]),`)
          .join('\n')
        return `${code.slice(0, start)}const registry: Record<string, PathwayImporter> = {\n${entries}\n};${code.slice(end)}`
      }
      if (file.endsWith('/src/data/pathway-titles.generated.ts')) {
        const literal = code.match(/JSON\.parse\(("(?:[^"\\]|\\.)*")\)/s)
        if (!literal) throw new Error('Demo build: the titles index changed shape')
        const all: Record<string, [string, string, string, [string, string, number][]][]> = JSON.parse(JSON.parse(literal[1]))
        const cut = Object.fromEntries(
          Object.keys(keep).map((m) => [
            m,
            all[m].map(([levelId, title, text, lessons]) => [levelId, title, text, lessons.filter(([lessonId]) => kept(m).has(lessonId))]).filter((level) => (level[3] as unknown[]).length > 0),
          ]),
        )
        return code.replace(literal[0], () => `JSON.parse(${JSON.stringify(JSON.stringify(cut))})`)
      }
      // Hooks and quiz checks are written from the lesson text, one file per module, keyed by lesson.
      const perModule = file.match(/\/src\/data\/(?:hooks|quizzes)\/([^/]+)\.json$/)
      if (perModule) return JSON.stringify(pick(perModule[1], JSON.parse(code)))
      if (file.endsWith('/src/data/loader-facts.generated.json')) {
        return JSON.stringify((JSON.parse(code) as { moduleId?: string }[]).filter((fact) => !fact.moduleId || fact.moduleId in keep))
      }
      return null
    },
    // Website-only files: the full-text file for crawlers, the sitemap and the share pages.
    closeBundle() {
      for (const name of ['llms-full.txt', 'llms.txt', 'sitemap.xml', 'robots.txt', 's', 'sw.js']) {
        rmSync(path.resolve(__dirname, 'dist', name), { recursive: true, force: true })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    ...(process.env.POLYMIND_DEMO === '1' ? [demoContent()] : []),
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
