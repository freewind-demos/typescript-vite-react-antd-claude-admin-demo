import { spawn } from 'node:child_process'
import process from 'node:process'
import { startConfigApi } from '../server/index.js'

const host = process.env.HOST ?? '127.0.0.1'

const { server, port } = await startConfigApi({ host })
console.log(`[config-api] http://${host}:${port}`)

const vite = spawn('pnpm', ['exec', 'vite', '--host', '--open'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_API_PORT: String(port) },
  shell: true,
  cwd: process.cwd(),
})

function shutdown(code: number) {
  vite.kill('SIGTERM')
  server.close(() => {
    process.exit(code)
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

vite.on('exit', (code, signal) => {
  server.close(() => {
    process.exit(code ?? (signal ? 1 : 0))
  })
})

vite.on('error', (err) => {
  console.error(err)
  server.close(() => {
    process.exit(1)
  })
})
