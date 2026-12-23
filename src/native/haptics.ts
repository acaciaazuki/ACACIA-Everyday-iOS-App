import { Haptics, NotificationType } from '@capacitor/haptics'
import { useAppStore } from '../store/useAppStore'

type Doable = { id: string; done: boolean }

/** 剛好一筆從「未完成」變成「完成」（使用者自己打勾）；匯入備份等一次變很多筆的不算 */
export function justCompletedOne(before: readonly Doable[], after: readonly Doable[]): boolean {
  if (before === after) return false
  const open = new Set(before.filter((x) => !x.done).map((x) => x.id))
  return after.filter((x) => x.done && open.has(x.id)).length === 1
}

/** 完成待辦或購物打勾時，給一次成功的觸覺回饋 */
export function startHaptics() {
  useAppStore.subscribe((s, prev) => {
    if (justCompletedOne(prev.tasks, s.tasks) || justCompletedOne(prev.shopping, s.shopping)) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {})
    }
  })
}
