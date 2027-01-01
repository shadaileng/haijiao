import { test, expect } from '@playwright/test'
import { E2E } from './config'

test.describe('帖子收藏功能', () => {
  const backend = E2E.mirrorDomain || 'https://example.com'

  test.beforeEach(async ({ context }) => {
    await context.addInitScript((cfg: { apiBase: string; uid: string; token: string }) => {
      localStorage.setItem('settings', JSON.stringify(cfg))
    }, { apiBase: backend, uid: E2E.uid, token: E2E.token })
  })

  test('帖子详情页显示收藏按钮', async ({ page }) => {
    await page.goto('/hot')
    await page.waitForTimeout(5000)
    const firstTopic = page.locator('.hv-title').first()
    await firstTopic.click()
    await page.waitForTimeout(3000)
    await page.waitForSelector('.hv-topic-state', { timeout: 20000 })
    const favoriteBtn = page
      .locator('.hv-topic-state')
      .filter({ has: page.locator('.van-icon-star, .van-icon-star-o') })
    await expect(favoriteBtn).toBeVisible()
  })

  test('收藏按钮点击切换状态', async ({ page }) => {
    const apiRequests: string[] = []
    page.on('request', (req) => {
      if (
        req.url().includes('/api/favorite/favorite') ||
        /\/api\/favorite\/(v2\/)?(add|delete)/.test(req.url())
      ) {
        apiRequests.push(req.url())
      }
    })

    await page.goto('/hot')
    await page.waitForTimeout(5000)
    const firstTopic = page.locator('.hv-title').first()
    await firstTopic.click()
    await page.waitForTimeout(3000)

    const pidMatch = page.url().match(/\/topic\/(\d+)/)
    expect(pidMatch).toBeTruthy()

    await page.waitForSelector('.hv-topic-state', { timeout: 20000 })

    const favoriteCol = page
      .locator('.hv-topic-state')
      .filter({ has: page.locator('.van-icon-star, .van-icon-star-o') })
    await expect(favoriteCol).toBeVisible()

    const favoriteIcon = favoriteCol.locator('.van-icon')
    const beforeClass = await favoriteIcon.getAttribute('class')
    const wasFavorite = beforeClass?.includes('favorite-active') ?? false

    await favoriteCol.click()

    // 账号有多个收藏夹时会弹出选择弹窗，选中第一个收藏夹完成收藏
    const folderItem = page.locator('.van-action-sheet__item').first()
    try {
      await folderItem.waitFor({ state: 'visible', timeout: 2000 })
      await folderItem.click()
    } catch {
      // 未弹窗（取消收藏或仅有一个收藏夹）则直接继续
    }

    await expect
      .poll(async () => ((await favoriteIcon.getAttribute('class')) || '').includes('favorite-active'), { timeout: 10000 })
      .toBe(!wasFavorite)
    expect(apiRequests.length).toBe(2)
    expect(apiRequests[0]).toContain('/api/favorite/favorite')
    expect(apiRequests[1]).toMatch(/\/api\/favorite\/(v2\/)?(add|delete)/)
  })

  test('设置页显示收藏入口', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByText('收藏')).toBeVisible({ timeout: 10000 })
  })

  test('收藏列表页可访问', async ({ page }) => {
    await page.goto('/favorites')
    await expect(page.getByText('我的收藏')).toBeVisible({ timeout: 10000 })
  })
})
