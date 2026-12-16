import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import { STATUS_CODES } from 'node:http'
import { fileURLToPath } from 'url'
import vueDevTools from 'vite-plugin-vue-devtools'
import viteCompression from 'vite-plugin-compression'
import Components from 'unplugin-vue-components/vite'
import AutoImport from 'unplugin-auto-import/vite'
import ElementPlus from 'unplugin-element-plus/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import tailwindcss from '@tailwindcss/vite'
// import { visualizer } from 'rollup-plugin-visualizer'

export default ({ mode }: { mode: string }) => {
  const root = process.cwd()
  const env = loadEnv(mode, root)
  const {
    VITE_VERSION,
    VITE_PORT,
    VITE_BASE_URL,
    VITE_API_URL,
    VITE_API_PROXY_URL,
    VITE_AUTH_API_PROXY_URL
  } = env

  console.log(`🚀 API_URL = ${VITE_API_URL}`)
  console.log(`🚀 VERSION = ${VITE_VERSION}`)

  return defineConfig({
    define: {
      __APP_VERSION__: JSON.stringify(VITE_VERSION)
    },
    base: VITE_BASE_URL,
    server: {
      port: Number(VITE_PORT || 3636),
      strictPort: true,
      proxy: {
        '/device-events': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true,
          ws: true
        },
        '/device-tags': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/device-identities': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/devices': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/schools': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/school-admins': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/content-vectors': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/admin-data': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/ai-models': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/ai-debug/live-asr': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: false,
          ws: true,
          configure(proxy) {
            // The proxy forwards 101 upgrades itself, but leaves rejected handshakes open.
            proxy.on('proxyReqWs', (upstream, _request, socket) => {
              upstream.once('response', (response) => {
                response.resume()
                const status = response.statusCode || 502
                if (!socket.destroyed)
                  socket.end(
                    `HTTP/1.1 ${status} ${STATUS_CODES[status] || 'Error'}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`
                  )
              })
            })
          }
        },
        '/ai-debug': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/dialogue-policy': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/guide-runtime': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: false },
        '/conversation-records': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/collections': { target: VITE_AUTH_API_PROXY_URL, changeOrigin: true },
        '/api': {
          target: VITE_API_PROXY_URL,
          changeOrigin: true
        },
        '/login': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/operation-logs': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/login-logs': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/currentUser': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/users': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/roles': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/menus': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        },
        '/ota': {
          target: VITE_AUTH_API_PROXY_URL,
          changeOrigin: true
        }
      },
      host: true
    },
    // 路径别名
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@views': resolvePath('src/views'),
        '@imgs': resolvePath('src/assets/images'),
        '@icons': resolvePath('src/assets/icons'),
        '@utils': resolvePath('src/utils'),
        '@stores': resolvePath('src/store'),
        '@styles': resolvePath('src/assets/styles')
      }
    },
    build: {
      target: 'es2015',
      outDir: 'dist',
      rollupOptions: {
        input: {
          admin: resolvePath('index.html'),
          kioskPreview: resolvePath('client-preview/index.html')
        }
      },
      chunkSizeWarningLimit: 2000,
      minify: 'terser',
      terserOptions: {
        compress: {
          // 生产环境去除 console
          drop_console: true,
          // 生产环境去除 debugger
          drop_debugger: true
        }
      },
      dynamicImportVarsOptions: {
        warnOnError: true,
        exclude: [],
        include: ['src/views/**/*.vue']
      }
    },
    plugins: [
      vue(),
      tailwindcss(),
      // 自动按需导入 API
      AutoImport({
        imports: ['vue', 'vue-router', 'pinia', '@vueuse/core'],
        dts: 'src/types/import/auto-imports.d.ts',
        resolvers: [ElementPlusResolver()],
        eslintrc: {
          enabled: true,
          filepath: './.auto-import.json',
          globalsPropValue: true
        }
      }),
      // 自动按需导入组件
      Components({
        dts: 'src/types/import/components.d.ts',
        resolvers: [ElementPlusResolver()]
      }),
      // 按需定制主题配置
      ElementPlus({
        useSource: true
      }),
      // 压缩
      viteCompression({
        verbose: false, // 是否在控制台输出压缩结果
        disable: false, // 是否禁用
        algorithm: 'gzip', // 压缩算法
        ext: '.gz', // 压缩后的文件名后缀
        threshold: 10240, // 只有大小大于该值的资源会被处理 10240B = 10KB
        deleteOriginFile: false // 压缩后是否删除原文件
      }),
      vueDevTools({ appendTo: '/src/main.ts' })
      // 打包分析
      // visualizer({
      //   open: true,
      //   gzipSize: true,
      //   brotliSize: true,
      //   filename: 'dist/stats.html' // 分析图生成的文件名及路径
      // }),
    ],
    // 依赖预构建：避免运行时重复请求与转换，提升首次加载速度
    optimizeDeps: {
      include: [
        'echarts/core',
        'echarts/charts',
        'echarts/components',
        'echarts/renderers',
        'xlsx',
        'xgplayer',
        'crypto-js',
        'file-saver',
        'vue-img-cutter',
        'element-plus/es',
        'element-plus/es/components/*/style/css',
        'element-plus/es/components/*/style/index'
      ]
    },
    css: {
      preprocessorOptions: {
        // sass variable and mixin
        scss: {
          additionalData: `
            @use "@styles/core/el-light.scss" as *; 
            @use "@styles/core/mixin.scss" as *;
          `
        }
      },
      postcss: {
        plugins: [
          {
            postcssPlugin: 'internal:charset-removal',
            AtRule: {
              charset: (atRule) => {
                if (atRule.name === 'charset') {
                  atRule.remove()
                }
              }
            }
          }
        ]
      }
    }
  })
}

function resolvePath(paths: string) {
  return path.resolve(__dirname, paths)
}
