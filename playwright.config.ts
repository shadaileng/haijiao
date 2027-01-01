import fs from 'node:fs'
import { defineConfig } from '@playwright/test'

function resolveChromePath(): string | undefined {
  const candidates = [
    process.env.PLAYWRIGHT_CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ]
  return candidates.find((p): p is string => !!p && fs.existsSync(p))
}

const chromePath = resolveChromePath()

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  expect: {
    timeout: 15000,
  },
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    navigationTimeout: 20000,
    actionTimeout: 10000,
    launchOptions: chromePath ? { executablePath: chromePath } : {},
  },
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: true,
    timeout: 30000,
  },
})
