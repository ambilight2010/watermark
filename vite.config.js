import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { createHtmlPlugin } from 'vite-plugin-html'

export default defineConfig({
  plugins: [
    viteSingleFile(),

    // 👇 HTML 压缩
    createHtmlPlugin({
      minify: true
    })
  ],

  build: {
    target: 'esnext',
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,

    // 👇 JS 压缩 + 混淆（关键）
    minify: 'terser',

    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 2
      },
      mangle: {
        toplevel: true // 👈 更强混淆（可选但推荐）
      },
      format: {
        comments: false
      }
    }
  }
})