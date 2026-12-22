/**
 * 從 src/brand/acaciaArt.ts 產生 iOS App 圖示與啟動畫面（跟網頁版同一組相思樹向量圖）：
 *   AppIcon-512@2x.png（1024×1024，App Store 規定不可以有透明通道）
 *   splash@1x/2x/3x.png（啟動畫面的枝條，跟 index.html 的載入畫面同大小同位置，銜接時不會跳動）
 *
 * 執行：npm run ios:icons（需要 Playwright 的 Chromium，跟 npm run icons 相同）
 */
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { appleTouchArt, splashSvg, toSvg } from '../src/brand/acaciaArt.ts'

const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright')
const assets = new URL('../ios/App/App/Assets.xcassets/', import.meta.url)
const browser = await chromium.launch()

async function render(svg: string, width: number, height: number, scale: number, transparent: boolean): Promise<Buffer> {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await page.setContent(`<body style="margin:0">${svg.replace('<svg ', '<svg style="display:block" ')}</body>`)
  const png = await page.screenshot({ omitBackground: transparent })
  await page.close()
  return png
}

writeFileSync(new URL('AppIcon.appiconset/AppIcon-512@2x.png', assets), await render(toSvg(appleTouchArt(), { width: 1024, height: 1024 }), 1024, 1024, 1, false))
for (const scale of [1, 2, 3]) {
  writeFileSync(new URL(`Splash.imageset/splash@${scale}x.png`, assets), await render(splashSvg(), 160, 80, scale, true))
}
await browser.close()
console.log('iOS 圖示與啟動畫面已更新')
