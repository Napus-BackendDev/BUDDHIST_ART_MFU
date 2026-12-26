import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_GOOGLE_CLIENT_ID = '225788483142-8pkg8on8nh60ao83ve33ff3lflv2ccvo.apps.googleusercontent.com'

// Ensure public Google OAuth Client ID is always available to the frontend bundle
function setClientId() {
  if (!process.env.VUE_APP_CLIENTID) {
    const candidateEnvPaths = [
      path.resolve(__dirname, '.env.production'),
      path.resolve(__dirname, '.env'),
      path.resolve(__dirname, '../backend/.env'),
      path.resolve(__dirname, '../.env.production'),
      path.resolve(__dirname, '../.env')
    ]

    for (const envPath of candidateEnvPaths) {
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8')
        const match = content.split(/\r?\n/).find(l => l.startsWith('GOOGLE_CLIENT_ID=') || l.startsWith('VUE_APP_CLIENTID='))
        if (match) {
          process.env.VUE_APP_CLIENTID = match.split('=')[1].trim().replace(/^["']|["']$/g, '')
          break
        }
      }
    }

    if (!process.env.VUE_APP_CLIENTID) {
      process.env.VUE_APP_CLIENTID = DEFAULT_GOOGLE_CLIENT_ID
    }
  }

  if (process.env.NODE_ENV === 'production' &&
      !/^[\w-]+\.apps\.googleusercontent\.com$/.test(String(process.env.VUE_APP_CLIENTID || '').trim())) {
    throw new Error('Production build requires a valid VUE_APP_CLIENTID. Set it in frontend/.env.production or the build environment.')
  }
}

// The page reads these names. They are replaced by their values while building.
const PUBLIC_NAMES = ['VUE_APP_API_URL', 'VUE_APP_CLIENTID', 'VUE_APP_QA_LOGIN']

export default defineConfig(({ mode }) => {
  // The same files and names as before: .env, .env.local, .env.<mode> and .env.<mode>.local with VUE_APP_*.
  Object.assign(process.env, loadEnv(mode, __dirname, 'VUE_APP_'))
  if (!process.env.NODE_ENV) process.env.NODE_ENV = mode
  setClientId()
  const isProduction = process.env.NODE_ENV === 'production'

  return {
    envPrefix: 'VUE_APP_',
    plugins: [vue()],
    define: {
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV),
      ...Object.fromEntries(PUBLIC_NAMES.map(name => [`process.env.${name}`, JSON.stringify(process.env[name]) || 'undefined'])),
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
      __VUE_I18N_LEGACY_API__: 'true',
      __VUE_I18N_FULL_INSTALL__: 'true',
      __INTLIFY_PROD_DEVTOOLS__: 'false'
    },
    resolve: {
      alias: [
        { find: /^@\//, replacement: `${path.resolve(__dirname, 'src').replace(/\\/g, '/')}/` },
        { find: /^~(?=@?[a-z])/, replacement: '' }
      ],
      extensions: ['.mjs', '.js', '.json', '.vue']
    },
    server: { port: 8080, watch: { ignored: ['**/node_modules/**', '**/coverage/**'] } },
    preview: { port: 8080 },
    build: {
      outDir: 'dist',
      cssMinify: 'esbuild', // the default minifier drops "backdrop-filter" when "-webkit-backdrop-filter" follows it
      chunkSizeWarningLimit: 1500,
      reportCompressedSize: false,
      rollupOptions: {
        output: {
          // The folder names the web server and earlier releases use.
          entryFileNames: 'js/[name].[hash].js',
          chunkFileNames: 'js/[name].[hash].js',
          assetFileNames: ({ names }) => (/\.css$/.test((names && names[0]) || '') ? 'css/[name].[hash][extname]' : 'img/[name].[hash][extname]')
        }
      }
    },
    css: { preprocessorOptions: { scss: { quietDeps: true, silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div', 'if-function'] } } }
  }
})
