import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import i18n, { LANGUAGES } from '../i18n'
import { applyNativeTexts, nativeTexts } from './texts'

const WEB_WORDS = /瀏覽器|分頁|網頁|頁面|ブラウザ|タブ|ページ|browser|\btab\b|브라우저|탭|페이지|navigateur|onglet|\bpage\b/i

describe('iOS App 專用的說法', () => {
  beforeAll(applyNativeTexts)
  afterAll(async () => {
    i18n.options.postProcess = false
    await i18n.changeLanguage('zh-TW')
  })

  it.each(LANGUAGES.map((l) => l.code))('%s：換掉瀏覽器用語，其他文字不變', async (lng) => {
    await i18n.changeLanguage(lng)
    expect(Object.keys(nativeTexts[lng]!)).toEqual(Object.keys(nativeTexts['zh-TW']!))
    for (const [key, text] of Object.entries(nativeTexts[lng]!)) {
      // 共用語言檔還有這個項目，沒有因為改名而對不上
      expect(i18n.exists(key), key).toBe(true)
      expect(i18n.t(key as never), key).toBe(text)
      expect(text, key).not.toMatch(WEB_WORDS)
    }
    expect(i18n.t('app.name')).toBe('ACACIA')
  })
})
