import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

import { insertUiCatalogBundle } from './uiCatalogPlugin.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const catalogPath = path.join(root, 'docs/ui-elements.html')

const withoutAppLoaders = {
  name: 'ui-catalog-without-app-loaders',
  transform(code, id) {
    if (!id.replaceAll('\\', '/').endsWith('/src/apps/registry.ts')) return null
    return code.replace(/\bimport\((['"])[^'"]+\1\)/g, 'Promise.reject(new Error("Apps laufen nicht im UI-Katalog"))')
  },
}

const withDocumentBase = {
  name: 'ui-catalog-document-base',
  enforce: 'post',
  transform(code) {
    return code.includes('import.meta.url') ? code.replaceAll('import.meta.url', 'document.baseURI') : null
  },
}

async function buildBundle() {
  const output = await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    root,
    logLevel: 'warn',
    plugins: [react(), tailwindcss(), withoutAppLoaders, withDocumentBase],
    resolve: { alias: { '@': path.join(root, 'src') } },
    build: {
      write: false,
      cssCodeSplit: false,
      modulePreload: false,
      assetsInlineLimit: Number.POSITIVE_INFINITY,
      rolldownOptions: {
        input: path.join(root, 'src/uiElements.tsx'),
        output: { format: 'iife', codeSplitting: false },
        onLog: (level, log, handler) => log.code !== 'EMPTY_IMPORT_META' && handler(level, log),
      },
    },
  })
  const files = (Array.isArray(output) ? output : [output]).flatMap((result) => result.output)
  const inlineImages = await publicImageDataUris()
  return {
    script: inlineImages(files.filter((file) => file.type === 'chunk').map((file) => file.code).join('\n')),
    style: files
      .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
      .map((file) => String(file.source))
      .join('\n')
      .replace(/@font-face\{[^}]*\/fonts\/manrope\/[^}]*\}/g, '')
      .replace(/\b(?:ok)?(?:lab|lch)\([^)]*\)/g, roundColorDigits),
  }
}

// Der CSS-Minifier rechnet Farben je Plattform in der letzten Stelle verschieden um
// (Windows -.00332358, Linux -.00332373). Gerundet ist das Bundle überall gleich.
function roundColorDigits(color) {
  return color.replace(/(-?)(\d*)\.(\d{5,})/g, (_, sign, whole, fraction) => {
    const rounded = Number(`${whole || 0}.${fraction}`).toFixed(4).replace(/\.?0+$/, '').replace(/^0(?=\.)/, '')
    return rounded === '0' || rounded === '' ? '0' : `${sign}${rounded}`
  })
}

async function publicImageDataUris() {
  const publicDir = path.join(root, 'public')
  const types = { '.png': 'image/png', '.svg': 'image/svg+xml' }
  const images = new Map()
  for (const name of await readdir(publicDir)) {
    const type = types[path.extname(name)]
    if (type) images.set(name, `data:${type};base64,${(await readFile(path.join(publicDir, name))).toString('base64')}`)
  }
  return (code) => code.replace(/(?<=["'`(])\/([\w.-]+\.(?:png|svg))(?=["'`)])/g, (match, name) => images.get(name) ?? match)
}

const html = await readFile(catalogPath, 'utf8')
const updated = insertUiCatalogBundle(html, await buildBundle())

if (process.argv.includes('--check')) {
  if (updated !== html) {
    console.error('docs/ui-elements.html enthält veraltete Live-Demos; npm run docs:ui-catalog ausführen.')
    process.exit(1)
  }
  console.log('UI catalog bundle is current.')
} else {
  await writeFile(catalogPath, updated)
  console.log(`docs/ui-elements.html: ${Math.round(Buffer.byteLength(updated) / 1024)} KB`)
}
