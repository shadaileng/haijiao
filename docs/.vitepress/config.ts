import { defineConfig } from 'vitepress'

function ignoreReferencePlugin() {
  const pattern = /reference\/haijiao-wxt\//
  return {
    name: 'ignore-reference',
    resolveId(source: string) {
      if (pattern.test(source)) {
        return '\0virtual:empty'
      }
    },
    load(id: string) {
      if (id === '\0virtual:empty' || pattern.test(id)) {
        return 'export default {}'
      }
    },
  }
}

export default defineConfig({
  lang: 'zh-CN',
  title: '海角助手文档',
  description: '海角助手 Web 应用项目文档',
  base: '/haijiao/',
  srcExclude: ['reference/**'],
  cleanUrls: true,
  ignoreDeadLinks: true,
  markdown: {
    theme: {
      light: 'github-light',
      dark: 'github-dark',
    },
  },
  vite: {
    plugins: [ignoreReferencePlugin()],
    optimizeDeps: {
      exclude: ['vitepress'],
      entries: ['docs/**/*.md'],
      extensions: ['vue', 'md'],
    },
    ssr: {
      noExternal: ['vitepress'],
    },
    server: {
      host: true,
      allowedHosts: true,
      watch: {
        ignored: ['**/docs/reference/**'],
      },
    },
  },
  themeConfig: {
    logo: '/logo.svg',
    siteTitle: '海角助手文档',
    nav: [
      { text: '文档索引', link: '/' },
      { text: '方案', link: '/plans/01-登录功能实施方案/' },
      { text: '架构', link: '/architecture/01-架构概览/' },
      { text: 'API 参考', link: '/references/01-API 参考/' },
      { text: '指南', link: '/guides/01-开发指南/' },
    ],
    sidebar: {
      '/architecture/': [
        { text: '架构概览', link: '/architecture/01-架构概览/' },
      ],
      '/guides/': [
        { text: '开发指南', link: '/guides/01-开发指南/' },
        { text: '用户手册', link: '/guides/02-用户手册/' },
        { text: 'E2E 代理踩坑排查', link: '/guides/03-E2E代理踩坑排查/' },
        { text: '页面结构与操作规范', link: '/guides/04-页面结构与操作规范/' },
        { text: 'GitHub Actions 部署踩坑记录', link: '/guides/05-GitHubActions部署踩坑记录/' },
      ],
      '/plans/': [
        { text: '登录功能实施方案', link: '/plans/01-登录功能实施方案/' },
        { text: '功能新增与改善方案', link: '/plans/02-功能新增与改善方案/' },
        { text: '配置代理地址功能方案', link: '/plans/03-配置代理地址功能方案/' },
        { text: '参考 haijiao-wxt 界面布局方案', link: '/plans/04-参考haijiao-wxt界面布局方案/' },
        { text: '参考 haijiao-wxt 重构前端项目方案', link: '/plans/05-参考haijiao-wxt重构前端项目方案/' },
        { text: 'E2E 自动化测试方案', link: '/plans/06-E2E自动化测试方案/' },
        { text: 'Worker 代理适配优化方案', link: '/plans/07-Worker代理适配优化方案/' },
        { text: '回复列表渲染方案', link: '/plans/08-回复列表渲染方案/' },
        { text: '数据驱动重构方案', link: '/plans/09-数据驱动重构方案/' },
        { text: 'Emoji 解析移植方案', link: '/plans/10-Emoji解析移植方案/' },
        { text: '批量图片加载模块方案', link: '/plans/11-批量图片加载模块方案/' },
        { text: 'v-content 适配 Door 标签方案', link: '/plans/12-v-content适配Door标签方案/' },
        { text: 'v-content 适配 Sell 标签方案', link: '/plans/13-v-content适配Sell标签方案/' },
        { text: '移除视频 30 秒预览限制', link: '/plans/14-移除视频30秒预览限制/' },
        { text: '配置页复制粘贴 Token 方案', link: '/plans/15-配置页复制粘贴Token方案/' },
        { text: '分页按钮改造方案', link: '/plans/16-主页无限滚动加载修复方案/' },
        { text: '用户主页缓存闪现修复方案', link: '/plans/17-用户主页缓存闪现修复方案/' },
        { text: '帖子 1742505 视频播放调试方案', link: '/plans/18-帖子1742505视频播放调试方案/' },
        { text: '足迹功能方案', link: '/plans/19-足迹功能方案/' },
        { text: '后台请求静默异常修复方案', link: '/plans/20-后台请求静默异常修复方案/' },
        { text: '首页 Tab 系统实现方案', link: '/plans/21-首页Tab系统实现方案/' },
        { text: '关注页迁移配置子页面', link: '/plans/22-关注页迁移配置子页面/' },
        { text: '板块页面实施方案', link: '/plans/23-板块页面实施方案/' },
        { text: '帖子详情页内容区布局修复方案', link: '/plans/24-帖子详情页内容区布局修复方案/' },
        { text: '帖子收藏功能方案', link: '/plans/25-帖子收藏功能方案/' },
        { text: '分页按钮首尾页方案', link: '/plans/26-分页按钮首尾页方案/' },
        { text: '帖子分享功能方案', link: '/plans/27-帖子分享功能方案/' },
        { text: '签到与金额显示方案', link: '/plans/28-签到与金额显示方案/' },
        { text: '关注功能方案', link: '/plans/29-关注功能方案/' },
        { text: '设置页布局优化方案', link: '/plans/30-设置页布局优化方案/' },
        { text: 'P2P 共享功能方案', link: '/plans/31-P2P共享功能方案/' },
        { text: '全局 Loading 指示器方案', link: '/plans/32-全局Loading指示器方案/' },
        { text: '首页更新横幅提示方案', link: '/plans/33-首页更新横幅提示方案/' },
        { text: 'Worker 静态资源 MIME 类型修复方案', link: '/plans/34-Worker静态资源MIME类型修复方案/' },
        { text: '关注列表同步修复方案', link: '/plans/35-关注列表同步修复方案/' },
        { text: '视频解锁方式演进', link: '/plans/36-视频解锁方式演进/' },
      ],
      '/references/': [
        { text: 'API 参考', link: '/references/01-API 参考/' },
        { text: '数据字典', link: '/references/02-数据字典/' },
        { text: 'Origin 代码剖析', link: '/references/03-Origin 代码剖析/' },
      ],
    },
    search: {
      provider: 'local',
    },
    footer: {
      message: '海角助手项目文档',
      copyright: 'Copyright © 2026 海角助手',
    },
  },
})
