import type { PostProcessorModule } from 'i18next'
import i18n from '../i18n'

/**
 * 共用翻譯檔裡提到「瀏覽器」「分頁」的文字，在 iOS App 裡改用這裡的說法。
 * 不改共用的語言檔，網頁版文字更新時才不會衝突；新增這類文字時六種語言都要補。
 */
export const nativeTexts: Record<string, Record<string, string>> = {
  'zh-TW': {
    'consent.note': '同意紀錄只存在這台裝置的 App 裡；刪除 App 或換裝置時，可能會再次詢問。',
    'consent.declined.leave': '如果不想使用，直接關閉 App 即可。改變主意時，按下方「同意並開始使用」就能開始。',
    'reminders.status.denied': '定位權限被拒絕，請到 iPhone 的「設定」允許 ACACIA 使用位置',
    'reminders.status.notify.default': '系統通知還沒開啟，只會在 App 畫面上顯示提醒',
    'reminders.status.notify.denied': '系統通知已關閉，只會在 App 畫面上顯示提醒。可以到 iPhone 的「設定」允許 ACACIA 的通知',
    'places.sort.error.denied': '沒有定位權限，無法依距離排序，先以自訂順序顯示。可以到 iPhone 的「設定」允許定位後再試。',
    'holidays.intro': '選擇國家與年份，把國定假日放進行事曆。假日資料已內建在 App 中，匯入時不會連線到其他服務，也不會使用你的位置；預設國家只依裝置的時區與語言推測。',
  },
  ja: {
    'consent.note': '同意の記録はこの端末のアプリ内にのみ保存されます。アプリを削除したり端末を変えたりすると、もう一度確認することがあります。',
    'consent.declined.leave': '利用しない場合は、アプリを閉じてください。気が変わったら、下の「同意して利用を開始」を押すと始められます。',
    'reminders.status.denied': '位置情報が拒否されています。iPhone の「設定」で ACACIA に位置情報を許可してください',
    'reminders.status.notify.default': 'システム通知はまだオフです（アプリ画面内の表示のみ）',
    'reminders.status.notify.denied': 'システム通知がオフです（アプリ画面内の表示のみ）。iPhone の「設定」で ACACIA の通知を許可できます',
    'places.sort.error.denied': '位置情報の許可がないため距離順にできません。カスタムの並び順で表示します。iPhone の「設定」で許可してから再試行してください。',
    'holidays.intro': '国と年を選んで、祝日をカレンダーに追加します。祝日データはアプリに内蔵されているため、インポート時に外部サービスへ接続したり、位置情報を使ったりすることはありません。初期の国は端末のタイムゾーンと言語から推定するだけです。',
  },
  en: {
    'consent.note': 'Your agreement is saved only in the app on this device. You may be asked again if you delete the app or switch devices.',
    'consent.declined.leave': 'If you don’t want to use it, just close the app. If you change your mind, tap “Agree and start” below.',
    'reminders.status.denied': 'Location permission was denied. Allow it for ACACIA in your iPhone’s Settings',
    'reminders.status.notify.default': 'System notifications are off, so reminders only show inside the app',
    'reminders.status.notify.denied': 'System notifications are off, so reminders only show inside the app. You can allow them for ACACIA in your iPhone’s Settings',
    'places.sort.error.denied': 'Location permission is off, so places can’t be sorted by distance. Showing your order instead. Allow location in your iPhone’s Settings, then try again.',
    'holidays.intro': 'Pick a country and years to add its public holidays to your calendar. Holiday data is built into the app, so importing never connects to another service or uses your location. The default country is only guessed from your device’s time zone and language.',
  },
  ko: {
    'consent.note': '동의 기록은 이 기기의 앱에만 저장돼요. 앱을 삭제하거나 기기를 바꾸면 다시 물어볼 수 있어요.',
    'consent.declined.leave': "사용하고 싶지 않다면 앱을 닫으면 돼요. 마음이 바뀌면 아래의 '동의하고 시작하기'를 눌러 시작할 수 있어요.",
    'reminders.status.denied': '위치 권한이 거부되었어요. iPhone의 ‘설정’에서 ACACIA의 위치 접근을 허용해 주세요',
    'reminders.status.notify.default': '시스템 알림이 아직 꺼져 있어 앱 화면에서만 알림이 표시돼요',
    'reminders.status.notify.denied': '시스템 알림이 꺼져 있어 앱 화면에서만 알림이 표시돼요. iPhone의 ‘설정’에서 ACACIA 알림을 허용할 수 있어요',
    'places.sort.error.denied': '위치 권한이 없어 거리순으로 정렬할 수 없어요. 우선 사용자 지정 순서로 표시해요. iPhone의 ‘설정’에서 위치 접근을 허용한 뒤 다시 시도하세요.',
    'holidays.intro': '국가와 연도를 선택해 공휴일을 캘린더에 추가하세요. 공휴일 데이터는 앱에 내장되어 있어 가져올 때 다른 서비스에 연결하지 않으며 위치도 사용하지 않아요. 기본 국가는 기기의 시간대와 언어로만 추정해요.',
  },
  fr: {
    'consent.note': 'Votre accord est enregistré uniquement dans l’app, sur cet appareil. Il pourra vous être redemandé si vous supprimez l’app ou changez d’appareil.',
    'consent.declined.leave': 'Si vous ne souhaitez pas l’utiliser, fermez simplement l’app. Si vous changez d’avis, touchez « Accepter et commencer » ci-dessous.',
    'reminders.status.denied': 'L’autorisation de localisation a été refusée. Autorisez-la pour ACACIA dans les Réglages de l’iPhone',
    'reminders.status.notify.default': 'Les notifications système sont désactivées : les rappels s’affichent uniquement dans l’app',
    'reminders.status.notify.denied': 'Les notifications système sont désactivées : les rappels s’affichent uniquement dans l’app. Vous pouvez les autoriser pour ACACIA dans les Réglages de l’iPhone',
    'places.sort.error.denied': 'L’autorisation de localisation est désactivée : impossible de trier par distance. Votre ordre est affiché à la place. Autorisez la localisation dans les Réglages de l’iPhone, puis réessayez.',
    'holidays.intro': 'Choisissez un pays et des années pour ajouter ses jours fériés à votre calendrier. Les données sont intégrées à l’application : l’importation ne se connecte à aucun autre service et n’utilise pas votre position. Le pays par défaut est seulement déduit du fuseau horaire et de la langue de votre appareil.',
  },
  de: {
    'consent.note': 'Deine Zustimmung wird nur in der App auf diesem Gerät gespeichert. Wenn du die App löschst oder das Gerät wechselst, wirst du eventuell erneut gefragt.',
    'consent.declined.leave': 'Wenn du die App nicht nutzen möchtest, schließ sie einfach. Falls du es dir anders überlegst, tippe unten auf „Zustimmen und loslegen“.',
    'reminders.status.denied': 'Standortberechtigung verweigert. Erlaube sie für ACACIA in den iPhone-Einstellungen',
    'reminders.status.notify.default': 'Systemmitteilungen sind aus, Erinnerungen erscheinen nur in der App',
    'reminders.status.notify.denied': 'Systemmitteilungen sind aus, Erinnerungen erscheinen nur in der App. Du kannst sie für ACACIA in den iPhone-Einstellungen erlauben',
    'places.sort.error.denied': 'Die Standortberechtigung ist aus, daher kann nicht nach Entfernung sortiert werden. Es wird deine Reihenfolge angezeigt. Erlaube den Standort in den iPhone-Einstellungen und versuch es erneut.',
    'holidays.intro': 'Wähle Land und Jahre, um die Feiertage in deinen Kalender zu übernehmen. Die Feiertagsdaten sind in die App integriert, daher wird beim Import weder ein anderer Dienst kontaktiert noch dein Standort genutzt. Das voreingestellte Land wird nur aus Zeitzone und Sprache deines Geräts geschätzt.',
  },
}

const NAME = 'acacia-native'
const processor: PostProcessorModule = {
  type: 'postProcessor',
  name: NAME,
  process(value, key, options) {
    const lng = (options as { lng?: string }).lng ?? i18n.resolvedLanguage ?? 'zh-TW'
    for (const k of [key].flat()) {
      const text = nativeTexts[lng]?.[k]
      if (text !== undefined) return text
    }
    return value
  },
}

/** 要在畫面第一次顯示之前呼叫 */
export function applyNativeTexts() {
  i18n.use(processor)
  i18n.options.postProcess = [NAME]
}
