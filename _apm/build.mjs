import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { pages } from './site-config.mjs'

// The static host serves this file directly, without an npm install at deploy time.
const licenses = ['dayjs/LICENSE', 'prop-types/LICENSE', 'uuid/LICENSE.md', 'web-vitals/LICENSE']
  .map(file => file.split('/')[0] + '\n' + readFileSync('node_modules/' + file, 'utf8').trim())
  .join('\n\n')

await build({
  entryPoints: ['site.js'],
  outfile: '../assets/apm.js',
  bundle: true,
  minify: true,
  target: 'es2018',
  banner: { js: '/*! Built from _apm/site.js with npm run build */' },
  footer: { js: '/*!\n' + licenses + '\n*/' },
  drop: ['console'],
  pure: ['window.bridgeConsole.log'],
  resolveExtensions: ['.web.ts', '.web.js', '.ts', '.js', '.json'],
  // Use the same ESM bridge as the SDK's main import, including its required extension.
  alias: { '@xhs/ozone-schema/src/lib/invoke': '@xhs/ozone-schema/esm/lib/invoke.js' },
  define: {
    'process.browser': 'true',
    'process.env.BROWSER': 'true',
    'process.env.BUILD_ENV': '"production"',
    'process.env.NODE_ENV': '"production"',
    'process.env.APP_NAME': 'undefined',
    'process.env.APP_VERSION': 'undefined',
  },
  inject: ['./page-url.js', './storage.js'],
  plugins: [{
    name: 'sdk-version-only',
    setup(build) {
      // Avoid publishing the internal registry, authors and build scripts with the SDK.
      build.onLoad({ filter: /\/apm-insight\/package\.json$/ }, ({ path }) => {
        const { version } = JSON.parse(readFileSync(path, 'utf8'))
        return { contents: JSON.stringify({ version }), loader: 'json' }
      })
    },
  }],
})

// Inline the observer before the async SDK without blocking first paint on another download.
const fmp = await build({
  entryPoints: ['fmp.js'],
  bundle: true,
  minify: true,
  target: 'es2018',
  write: false,
})
const prelude = `<script data-apm-fmp-pre-module>${fmp.outputFiles[0].text.trim()}</script>`
const sdkLine = /^([ \t]*)<script async src="\/assets\/apm\.js"><\/script>$/m
for (const path of Object.keys(pages)) {
  const file = '..' + path + (path.endsWith('/') ? 'index.html' : '')
  const html = readFileSync(file, 'utf8')
  const clean = html.replace(/^[ \t]*<script data-apm-fmp-pre-module>.*?<\/script>\r?\n/m, '')
  const next = clean.replace(sdkLine, (line, indent) => `${indent}${prelude}\n${line}`)
  if (next === clean) throw new Error(`Missing APM script in ${file}`)
  if (next !== html) writeFileSync(file, next)
}
