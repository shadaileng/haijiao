import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.resolve(__dirname, '../.env')

function loadEnv() {
  if (!fs.existsSync(envPath)) return

  const content = fs.readFileSync(envPath, 'utf-8')
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIdx = trimmed.indexOf('=')
    if (eqIdx === -1) continue
    const key = trimmed.slice(0, eqIdx).trim()
    let value = trimmed.slice(eqIdx + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }
}

loadEnv()

export const E2E_ENV = {
  mirrorDomain: process.env.E2E_MIRROR_DOMAIN || '',
  uid: process.env.E2E_UID || '',
  token: process.env.E2E_TOKEN || '',
  username: process.env.E2E_USERNAME || '',
  password: process.env.E2E_PASSWORD || '',
  videoPid: process.env.E2E_VIDEO_PID || '2193260',
}

export function requireAuthEnv() {
  const missing = []
  if (!E2E_ENV.mirrorDomain) missing.push('E2E_MIRROR_DOMAIN')
  if (!E2E_ENV.uid) missing.push('E2E_UID')
  if (!E2E_ENV.token) missing.push('E2E_TOKEN')
  if (missing.length) {
    console.error(`缺少 E2E 环境变量：${missing.join('、')}，请在项目根目录 .env 中配置（参考 .env.example）`)
    process.exit(1)
  }
}
