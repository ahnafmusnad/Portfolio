// Vercel runs this file as CommonJS (package.json has no "type": "module"),
// so it cannot require() an ES module. Keep this check inline rather than
// importing browser-handoff.mjs; serve.mjs still uses the shared copy.
// Match embedded browsers, not ordinary mobile browsers or social preview bots.
function isWebView(ua = '') {
  if (/\b(FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger|TikTok|BytedanceWebview|Snapchat)\b/i.test(ua)) return true
  if (/Android/i.test(ua)) return /;\s*wv\b/i.test(ua)
  return /iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua) &&
    !/Safari\/|CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua)
}

import { next, rewrite } from '@vercel/functions/middleware'

// Rewrite before serving any portfolio HTML. Keep the requested URL in the
// address bar so both the Android intent and Copy link point to the original.
export const config = {
  matcher: ['/', '/index', '/index.html', '/blogs.html', '/blogs/:path*', '/pages/:path*'],
}

export default function middleware(request) {
  if (!isWebView(request.headers.get('user-agent'))) return next()
  return rewrite(new URL('/unsupported', request.url))
}
