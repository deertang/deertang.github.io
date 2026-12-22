import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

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
  inject: ['./page-url.js'],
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
