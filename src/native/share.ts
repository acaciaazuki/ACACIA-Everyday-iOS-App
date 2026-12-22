import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

/** 匯出檔案：先寫到暫存資料夾，再開 iOS 分享面板（存到「檔案」、iCloud 雲碟、AirDrop…），結束後刪掉暫存檔 */
export async function shareFile(text: string, fileName: string) {
  const file = { path: `export/${fileName}`, directory: Directory.Cache }
  try {
    const { uri } = await Filesystem.writeFile({ ...file, data: text, encoding: Encoding.UTF8, recursive: true })
    await Share.share({ files: [uri] })
  } catch (e) {
    // 使用者自己關掉分享面板也會進到這裡，不算錯誤
    console.warn('匯出未完成', e)
  } finally {
    await Filesystem.deleteFile(file).catch(() => {})
  }
}
