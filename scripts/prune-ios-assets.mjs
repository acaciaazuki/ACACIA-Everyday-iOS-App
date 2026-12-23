/**
 * iOS 打包前清掉 dist/ 裡 App 用不到的檔案（npm run ios:sync 會自動執行），App 體積約少一半：
 * - .woff：給很舊的瀏覽器用的備援字型，iOS 一律使用同名的 .woff2
 * - Service Worker、Cloudflare Pages 設定、社群分享圖：只有網頁版需要
 */
import { readdirSync, rmSync, statSync } from 'node:fs'

const dist = new URL('../dist/', import.meta.url)
const webOnly = ['sw.js', '_headers', '_redirects', 'og-image.png']
const targets = [...webOnly, ...readdirSync(new URL('assets/', dist)).filter((f) => f.endsWith('.woff')).map((f) => `assets/${f}`)]

let bytes = 0
for (const file of targets) {
  const url = new URL(file, dist)
  bytes += statSync(url, { throwIfNoEntry: false })?.size ?? 0
  rmSync(url, { force: true })
}
console.log(`已移除 ${targets.length} 個 iOS 用不到的檔案（${(bytes / 1024 / 1024).toFixed(1)} MB）`)
