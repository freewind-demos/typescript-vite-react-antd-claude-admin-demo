import { startConfigApi } from './index.js'

const host = process.env.HOST ?? '127.0.0.1'

const { port } = await startConfigApi({ host })
console.log(`[config-api] http://${host}:${port}`)
