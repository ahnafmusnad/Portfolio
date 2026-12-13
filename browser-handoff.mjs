// Match embedded browsers, not ordinary mobile browsers or social preview bots.
export function isWebView(ua = '') {
  if (/\b(FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger|TikTok|BytedanceWebview|Snapchat)\b/i.test(ua)) return true
  if (/Android/i.test(ua)) return /;\s*wv\b/i.test(ua)
  return /iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua) &&
    !/Safari\/|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
}
