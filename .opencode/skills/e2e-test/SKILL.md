---
name: e2e-test
description: >
  Reusable frontend E2E testing framework conventions (Playwright + local Chrome
  + app dev server + env-driven config + skip-when-unconfigured + real login
  flow + request/header assertions + dynamic dev proxy middleware). Use when
  adding, writing, running, or debugging Playwright E2E tests in any web project.
---

# 前端 E2E 自动化测试框架（Playwright + 本机 Chrome）

本项目验证过的可迁移框架。核心原则：**参数外置到 `.env`、缺配置自动 skip、真实流程登录、复用本机 Chrome 与项目自身 dev server、零额外测试服务**。

## 一、技术选型

| 项 | 选择 |
|---|---|
| 测试框架 | `@playwright/test`（仅 devDependency，不下载 Playwright 浏览器） |
| 浏览器 | 本机 Google Chrome（`launchOptions.executablePath` 或 `channel: 'chrome'`） |
| 被测服务 | `webServer` 启动项目 dev server（如 `pnpm run dev`），`reuseExistingServer: true` |
| 参数管理 | `e2e/config.ts` 手动解析根目录 `.env`，导出配置对象 + 判断函数 |
| 运行命令 | 在 `package.json` 增加 `"test:e2e": "playwright test"` |

## 二、目录结构

```
playwright.config.ts     # testDir=e2e、baseURL、timeouts、webServer、Chrome 路径
e2e/
├── config.ts            # .env 解析 + E2E 配置对象 + hasXxx() 判断
├── helpers.ts           # noXxx 跳过标志 + 多步流程封装（如 loginViaUI）
├── public.spec.ts       # 公开页冒烟（无需登录凭据）
├── auth.spec.ts         # 登录态链路（真实 UI 登录）
├── topic.spec.ts        # 需真实数据 ID 的深层用例（缺失自动 skip）
├── mirror.spec.ts       # 请求头 / 代理行为断言
└── ...业务 spec
.env.example             # 参数模板（.env 必须 gitignore）
```

## 三、快速接入步骤（其他项目）

1. 安装依赖：`pnpm add -D @playwright/test`
2. 复制 `playwright.config.ts`，按项目调整：
   - `testDir`、`baseURL`、`webServer.command/port`
   - `launchOptions`：按系统填写 Chrome 路径，或直接用 `channel: 'chrome'`
   - `timeout`（建议 60000）、`expect.timeout`（建议 15000）、`navigationTimeout`、`actionTimeout`
3. 复制 `e2e/config.ts`：手动读 `.env`（支持 `#` 注释、引号裁剪），导出配置对象与 `hasXxx()`；不要依赖 dotenv
4. 复制 `e2e/helpers.ts`：
   - 导出 `noXxx` 布尔值，供 `test.skip(noXxx, '需先填入 xxx')`
   - 把多步流程（登录、跳转、构造数据）封装成 `async function xxx(page)`
5. 按层次拆分 spec（见第四节）
6. 若应用走后端代理：在 `vite.config.ts` 用 `configureServer` 自定义中间件按请求头动态转发（见第五节）
7. 在 `package.json` 添加 `"test:e2e": "playwright test"`，并提供 `.env.example`

### playwright.config.ts 参考

```ts
import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
    navigationTimeout: 20000,
    actionTimeout: 10000,
    launchOptions: {
      // 按 OS 选择其一：
      // executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
      // executablePath: '/usr/bin/google-chrome'
      channel: 'chrome',
    },
  },
  webServer: {
    command: 'pnpm run dev',
    port: 3000,
    reuseExistingServer: true,
    timeout: 30000,
  },
})
```

### e2e/config.ts 参考

```ts
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

function loadEnv() {
  const envPath = path.resolve(__dirname, '../.env')
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, 'utf-8').split('\n')) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    const key = t.slice(0, i).trim()
    let val = t.slice(i + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1)
    process.env[key] = val
  }
}
loadEnv()

export const E2E = {
  mirrorDomain: process.env.E2E_MIRROR_DOMAIN || '',  // 按项目替换
  username: process.env.E2E_USERNAME || '',
  password: process.env.E2E_PASSWORD || '',
  videoPid: process.env.E2E_VIDEO_PID || '',
}

export function hasAuth(): boolean {
  return !!E2E.username && !!E2E.password
}
```

### e2e/helpers.ts 参考

```ts
import type { Page } from '@playwright/test'
import { E2E } from './config'

export const noMirror = !E2E.mirrorDomain
export const noAuth = !(E2E.username && E2E.password)
export const noVideo = noAuth || !E2E.videoPid

export async function loginViaUI(page: Page) {
  page.on('response', async (resp) => {
    if (resp.url().includes('/api/login')) {
      try { console.log('[login]', resp.status(), JSON.stringify(await resp.json())) } catch {}
    }
  })
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console error]', m.text()) })

  await page.goto('/login')
  await page.waitForSelector('.login-form', { timeout: 10000 })
  await page.locator('.login-form .van-field').first().locator('input').fill(E2E.username)
  await page.locator('.login-form .van-field').nth(1).locator('input').fill(E2E.password)
  await page.locator('.login-btn').click()
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 20000 })
}
```

## 四、测试写法约定

### 分层组织 spec
1. **公开页冒烟**：不依赖登录凭据，最易通过
2. **登录态链路**：`loginViaUI()` 真实登录，让应用自己写 token，再断言 localStorage / 页面
3. **深层数据用例**：依赖真实数据 ID（如含视频帖子），缺参数自动 skip
4. **协议/代理断言**：监听 `page.on('request')` 验证请求头/URL/签名链路

### 前置注入持久化状态
```ts
test.beforeEach(async ({ context }) => {
  await context.addInitScript((cfg) => {
    const raw = localStorage.getItem('settings')
    const cur = raw ? JSON.parse(raw) : {}
    Object.assign(cur, cfg)
    localStorage.setItem('settings', JSON.stringify(cur))
  }, { apiBase: E2E.mirrorDomain, uid: E2E.uid, token: E2E.token })
})
```
> 字段名 `settings`、`apiBase`、`uid`、`token` 按项目实际持久化 store 替换。

### 参数缺失自动跳过
```ts
test.describe('登录态链路', () => {
  test.skip(noMirror, '需先填入 mirrorDomain')
  test.skip(noAuth, '需先填入 username + password')
  // ...
})
```

### 断言与等待
- 优先 `await expect(locator).toBeVisible({ timeout: 20000 })`、`toHaveAttribute`、`toHaveURL`
- 网络型页面断言超时给 15–30s
- 等待状态变化用 `waitForSelector` / `waitForURL`，谨慎使用固定 `waitForTimeout`
- 被遮罩拦截的点击可用 `page.evaluate(() => el.click())` 兜底
- 调试时挂 `page.on('console')`、`page.on('requestfailed')`、`page.on('pageerror')`
- 请求断言示例：
```ts
const seen: string[] = []
page.on('request', (req) => {
  if (req.url().includes('/api')) {
    const h = req.headers()['x-backend']
    if (h) seen.push(h)
  }
})
await page.goto('/hot')
await expect.poll(() => seen.length).toBeGreaterThan(0)
```

### 常见专项断言模式
- **图片懒加载解码**：等 `src` 变为预期格式（如 `/^data:/`）
- **视频播放器**：等 `<video>` 可见并断言 `src`（`blob:` / `.m3u8`）
- **keep-alive 缓存**：离开页面再返回，断言元素数量与 `window.scrollY` 恢复
- **API 交互**：收集请求 URL，断言调用次数与端点

## 五、动态代理中间件（开发/E2E 专用）

当地址由前端配置页动态指定（如 `X-Backend` 请求头）时，不要用 Vite `server.proxy.router`（Vite 6 不生效），改用插件中间件：

```ts
import https from 'node:https'

function dynamicProxyPlugin() {
  return {
    name: 'dynamic-proxy',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        try { decodeURI(req.url || '/') } catch {
          res.writeHead(400, { 'Content-Type': 'text/plain' })
          res.end('Bad Request: Malformed URI')
          return
        }
        if (!req.url?.startsWith('/api')) return next()

        const backend = (req.headers['x-backend'] as string) || 'https://default.example.com'
        let target: URL
        try { target = new URL(backend) } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, message: 'Invalid backend URL' }))
          return
        }
        if (target.protocol !== 'https:') {
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: false, message: 'Backend must use HTTPS' }))
          return
        }
        let reqPath: string
        try { reqPath = decodeURI(req.url!) } catch { reqPath = req.url! }
        let pathWithQuery: string
        try {
          const u = new URL(reqPath, 'https://placeholder.com')
          pathWithQuery = u.pathname + u.search
        } catch { pathWithQuery = encodeURI(reqPath) }

        const proxyReq = https.request({
          hostname: target.hostname,
          port: 443,
          path: pathWithQuery,
          method: req.method,
          headers: { ...req.headers, host: target.host },
          rejectAuthorized: false,
        }, (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 502, proxyRes.headers)
          proxyRes.pipe(res)
        })
        proxyReq.on('error', (err) => {
          console.error('[proxy error]', err.message)
          res.writeHead(502)
          res.end('Proxy Error')
        })
        req.pipe(proxyReq)
      })
    },
  }
}
```

要点：
- 仅 `vite dev` 生效（`configureServer`），不影响生产构建产物
- 路径**原样转发**（保留 `/api` 前缀）；若生产 Worker 会去掉前缀，本地透明代理不要跟着 rewrite
- 校验 `https:` 协议；`X-Backend` 缺失/非法时回退默认地址并返回明确错误
- 对非法 URI 做 `decodeURI` 兜底，避免中间件崩溃

## 六、踩坑清单

1. Vite 6 `server.proxy.router` 不生效；`configure` + `proxyReq` 事件触发时连接已建立，改 `options.target` 无效 → 用自定义中间件
2. GET 请求不要带 `Content-Type: application/json`，部分后端会返回 5xx
3. 本地代理与生产代理路径语义可能不同，写测试前先确认前缀是否保留
4. 长期有效的真实参数放 `.env`（gitignore），仓库只提交 `.env.example`
5. 依赖外网的用例必须统一走 env 参数 + `test.skip` 降级，保证无配置时公开用例仍可运行
6. 固定 `waitForTimeout` 仅作为最后手段，优先事件/属性/URL 断言
7. 指定 Chrome 路径时注意跨平台差异；`channel: 'chrome'` 更通用

## 七、交付自检

- [ ] `.env.example` 已提供并包含所有 `E2E_*` 参数说明
- [ ] `.env` 在 `.gitignore` 中
- [ ] `playwright.config.ts` 的 `webServer` 能自动拉起 dev server
- [ ] 每个依赖外部参数/登录态的 `describe` 都有 `test.skip(...)`
- [ ] 公开页冒烟在无任何凭据时可独立通过
- [ ] 调试日志（console/response/requestfailed）仅在需要时保留
- [ ] 项目文档（README / AGENTS.md）补充 E2E 运行说明与参数配置
