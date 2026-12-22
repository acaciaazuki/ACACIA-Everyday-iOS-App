import { StatusBar, Style } from '@capacitor/status-bar'

/** 狀態列文字顏色跟著 App 的深淺色主題（可以跟系統不同），不會深底黑字 */
export function startStatusBar() {
  const root = document.documentElement
  const apply = () => void StatusBar.setStyle({ style: root.dataset.theme === 'dark' ? Style.Dark : Style.Light }).catch(() => {})
  apply()
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] })
}
