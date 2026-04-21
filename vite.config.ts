import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteDevPort } from './devPort'

const apiPort = process.env.VITE_API_PORT
const clientPort = viteDevPort()

if (!apiPort && process.env.npm_lifecycle_event === 'dev:client') {
  // eslint-disable-next-line no-console
  console.warn(
    '\n[vite] 当前为 dev:client：未设置 VITE_API_PORT，/api 不会转发到 Node，左侧 ~/.claude 文件树会报 404。\n' +
      '    请改用：pnpm dev（同时启动配置 API + Vite）。\n',
  )
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: clientPort,
    /** 端口被占用时顺延到下一个可用端口，避免开发机冲突 */
    strictPort: false,
    proxy: apiPort
      ? {
          '/api': {
            target: `http://127.0.0.1:${apiPort}`,
            changeOrigin: true,
          },
        }
      : {},
  },
})
