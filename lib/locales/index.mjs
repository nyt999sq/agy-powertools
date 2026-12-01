import fr from './fr.mjs';
import ja from './ja.mjs';
import ko from './ko.mjs';
import de from './de.mjs';
import es from './es.mjs';
import ru from './ru.mjs';
import vi from './vi.mjs';
import ptBR from './pt-BR.mjs';
import tr from './tr.mjs';
import th from './th.mjs';

export const LANGUAGE_LABELS = Object.freeze({
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  "en": "English",
  "fr": "Français",
  "ja": "日本語",
  "ko": "한국어",
  "de": "Deutsch",
  "es": "Español",
  "ru": "Русский",
  "vi": "Tiếng Việt",
  "pt-BR": "Português (Brasil)",
  "tr": "Türkçe",
  "th": "ไทย"
});
export const SUPPORTED_LANGUAGES = Object.freeze(Object.keys(LANGUAGE_LABELS));
const accountSwitchMessages = [
  'Account switch failed',
  'An account switch is in progress',
  'The desktop did not confirm the target account after restart. Saved credentials were kept. Check the current login and retry.',
  'The target account could not be confirmed in time. Check the current login and retry.',
  'The restart did not complete the account switch. Check the current login and retry.',
  'The target account will be checked after startup',
  'Account switch confirmed'
];
const accountSwitchTranslations = {
  fr: [
    'Échec du changement de compte', 'Changement de compte en cours',
    'Le compte cible n’a pas été confirmé après le redémarrage. Les identifiants ont été conservés. Vérifiez la session et réessayez.',
    'Le compte cible n’a pas été confirmé à temps. Vérifiez la session et réessayez.',
    'Le redémarrage n’a pas terminé le changement de compte. Vérifiez la session et réessayez.',
    'Le compte cible sera vérifié après le démarrage', 'Changement de compte confirmé'
  ],
  ja: [
    'アカウントを切り替えられませんでした', 'アカウントを切り替えています',
    '再起動後に切り替え先のアカウントを確認できませんでした。保存済みの認証情報は保持されています。現在のログインを確認して再試行してください。',
    '制限時間内に切り替え先のアカウントを確認できませんでした。現在のログインを確認して再試行してください。',
    '再起動でアカウントの切り替えが完了しませんでした。現在のログインを確認して再試行してください。',
    '起動後に切り替え先のアカウントを確認します', 'アカウントの切り替えを確認しました'
  ],
  ko: [
    '계정 전환 실패', '계정 전환 진행 중',
    '다시 시작한 후 대상 계정을 확인하지 못했습니다. 저장된 자격 증명은 유지됩니다. 현재 로그인을 확인하고 다시 시도하세요.',
    '제한 시간 내에 대상 계정을 확인하지 못했습니다. 현재 로그인을 확인하고 다시 시도하세요.',
    '다시 시작했지만 계정 전환을 완료하지 못했습니다. 현재 로그인을 확인하고 다시 시도하세요.',
    '시작한 후 대상 계정을 확인합니다', '계정 전환 확인 완료'
  ],
  de: [
    'Kontowechsel fehlgeschlagen', 'Kontowechsel läuft',
    'Das Zielkonto wurde nach dem Neustart nicht bestätigt. Gespeicherte Anmeldedaten blieben erhalten. Prüfe die aktuelle Anmeldung und versuche es erneut.',
    'Das Zielkonto wurde nicht rechtzeitig bestätigt. Prüfe die aktuelle Anmeldung und versuche es erneut.',
    'Der Neustart hat den Kontowechsel nicht abgeschlossen. Prüfe die aktuelle Anmeldung und versuche es erneut.',
    'Das Zielkonto wird nach dem Start geprüft', 'Kontowechsel bestätigt'
  ],
  es: [
    'No se pudo cambiar de cuenta', 'Cambio de cuenta en curso',
    'No se confirmó la cuenta de destino tras reiniciar. Se conservaron las credenciales guardadas. Comprueba la sesión actual e inténtalo de nuevo.',
    'No se confirmó la cuenta de destino a tiempo. Comprueba la sesión actual e inténtalo de nuevo.',
    'El reinicio no completó el cambio de cuenta. Comprueba la sesión actual e inténtalo de nuevo.',
    'La cuenta de destino se comprobará después del inicio', 'Cambio de cuenta confirmado'
  ],
  ru: [
    'Не удалось сменить аккаунт', 'Выполняется смена аккаунта',
    'После перезапуска целевой аккаунт не подтверждён. Сохранённые данные для входа не удалены. Проверьте текущий аккаунт и повторите попытку.',
    'Не удалось вовремя подтвердить целевой аккаунт. Проверьте текущий аккаунт и повторите попытку.',
    'Смена аккаунта после перезапуска не завершилась. Проверьте текущий аккаунт и повторите попытку.',
    'Целевой аккаунт будет проверен после запуска', 'Смена аккаунта подтверждена'
  ],
  vi: [
    'Không thể chuyển tài khoản', 'Đang chuyển tài khoản',
    'Không xác nhận được tài khoản đích sau khi khởi động lại. Thông tin đăng nhập đã lưu vẫn được giữ. Hãy kiểm tra phiên đăng nhập rồi thử lại.',
    'Không xác nhận được tài khoản đích trong thời hạn. Hãy kiểm tra phiên đăng nhập rồi thử lại.',
    'Khởi động lại chưa hoàn tất việc chuyển tài khoản. Hãy kiểm tra phiên đăng nhập rồi thử lại.',
    'Tài khoản đích sẽ được kiểm tra sau khi khởi động', 'Đã xác nhận chuyển tài khoản'
  ],
  'pt-BR': [
    'Falha ao trocar de conta', 'Troca de conta em andamento',
    'A conta de destino não foi confirmada após reiniciar. As credenciais salvas foram mantidas. Confira a sessão atual e tente novamente.',
    'A conta de destino não foi confirmada a tempo. Confira a sessão atual e tente novamente.',
    'A reinicialização não concluiu a troca de conta. Confira a sessão atual e tente novamente.',
    'A conta de destino será verificada após a inicialização', 'Troca de conta confirmada'
  ],
  tr: [
    'Hesap değiştirilemedi', 'Hesap değiştiriliyor',
    'Yeniden başlatmadan sonra hedef hesap doğrulanamadı. Kayıtlı kimlik bilgileri korundu. Mevcut oturumu kontrol edip tekrar deneyin.',
    'Hedef hesap zamanında doğrulanamadı. Mevcut oturumu kontrol edip tekrar deneyin.',
    'Yeniden başlatma hesap değişikliğini tamamlamadı. Mevcut oturumu kontrol edip tekrar deneyin.',
    'Hedef hesap başlangıçtan sonra kontrol edilecek', 'Hesap değişikliği doğrulandı'
  ],
  th: [
    'สลับบัญชีไม่สำเร็จ', 'กำลังสลับบัญชี',
    'ไม่สามารถยืนยันบัญชีปลายทางหลังรีสตาร์ท ข้อมูลรับรองที่บันทึกไว้ยังคงอยู่ กรุณาตรวจสอบการเข้าสู่ระบบปัจจุบันแล้วลองใหม่',
    'ไม่สามารถยืนยันบัญชีปลายทางได้ทันเวลา กรุณาตรวจสอบการเข้าสู่ระบบปัจจุบันแล้วลองใหม่',
    'การรีสตาร์ทไม่ได้ทำการสลับบัญชีให้เสร็จสมบูรณ์ กรุณาตรวจสอบการเข้าสู่ระบบปัจจุบันแล้วลองใหม่',
    'จะตรวจสอบบัญชีปลายทางหลังเปิดแอป', 'ยืนยันการสลับบัญชีแล้ว'
  ]
};
const packs = Object.fromEntries(Object.entries({ fr, ja, ko, de, es, ru, vi, 'pt-BR': ptBR, tr, th }).map(([language, pack]) => [language, {
  ...pack,
  uiEntries: { ...pack.uiEntries, ...Object.fromEntries(accountSwitchMessages.map((key, index) => [key, accountSwitchTranslations[language][index]])) }
}]));

export function matchLocale(raw) {
  const tag = String(raw || '').split(/[.@]/)[0].trim().replaceAll('_', '-').toLowerCase();
  if (/^zh(?:-|$)/.test(tag)) return /^zh-(?:hant|tw|hk|mo)(?:-|$)/.test(tag) ? 'zh-TW' : 'zh-CN';
  const language = tag.split('-')[0];
  if (language === 'pt') return 'pt-BR';
  return SUPPORTED_LANGUAGES.includes(language) ? language : 'en';
}

export function getLocalePack(language) {
  return Object.hasOwn(packs, language) ? packs[language] : null;
}
