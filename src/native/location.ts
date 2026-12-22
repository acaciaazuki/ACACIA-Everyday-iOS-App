import { Geolocation, type Position } from '@capacitor/geolocation'
import type { LocationAdapter, LocationError } from '../adapters/geofence'
import type { Fix } from '../core/reminders'
import { nativeBackground } from './places'

const toFix = (p: Position): Fix => ({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy })

/** 外掛的錯誤代碼：0003 沒有權限、0007 定位服務關閉、0008 受限制（家長監護等）都當作沒有權限；0010 逾時；其他是暫時抓不到位置 */
export function toLocationError(e: unknown): LocationError {
  const code = String((e as { code?: unknown } | null)?.code ?? '')
  return /000[378]$/.test(code) ? 'denied' : code.endsWith('0010') ? 'timeout' : 'unavailable'
}

/**
 * iOS 定位（CoreLocation）。不用 WebView 的 navigator.geolocation：那會多跳一次「localhost 想使用你的位置」。
 * 這裡只要求「使用 App 期間」的權限；App 關著時的進出偵測在 places.ts，由使用者自己按按鈕開啟。
 */
export const nativeLocation: LocationAdapter = {
  supported: true,
  background: nativeBackground,
  watch(onFix, onError) {
    let stopped = false
    let id: string | undefined
    const clear = (watchId: string) => void Geolocation.clearWatch({ id: watchId }).catch(() => {})
    Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 30_000 }, (p, err) => {
      if (stopped) return
      if (p) onFix(toFix(p))
      else onError(toLocationError(err))
    }).then(
      (watchId) => {
        id = watchId
        // 還沒拿到編號就要求停止：拿到後立刻停掉，不會留下沒人用的定位
        if (stopped) clear(watchId)
      },
      (e) => !stopped && onError(toLocationError(e)),
    )
    return () => {
      stopped = true
      if (id !== undefined) clear(id)
    }
  },
  async getCurrent() {
    try {
      return toFix(await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20_000 }))
    } catch (e) {
      throw toLocationError(e)
    }
  },
  async permission() {
    try {
      const { location } = await Geolocation.checkPermissions()
      return location === 'granted' || location === 'denied' ? location : 'prompt'
    } catch {
      return 'unknown'
    }
  },
}
