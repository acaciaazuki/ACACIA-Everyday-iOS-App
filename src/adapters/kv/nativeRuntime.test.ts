import { describe, expect, it } from 'vitest'
import { nativePrefs } from './nativeRuntime'

describe('iOS 的 Preferences', () => {
  it('可以從 async 函式回傳：不能是 Capacitor 外掛本身，不然 await 會把它當成 Promise，永遠等不到結果', () => {
    expect((nativePrefs as { then?: unknown }).then).toBeUndefined()
  })
})
