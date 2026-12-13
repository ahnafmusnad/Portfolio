import { next, rewrite } from '@vercel/functions/middleware'
import { isWebView } from './browser-handoff.mjs'

// Rewrite before serving any portfolio HTML. Keep the requested URL in the
// address bar so both the Android intent and Copy link point to the original.
export const config = {
  matcher: ['/', '/index', '/index.html', '/blogs.html', '/blogs/:path*', '/pages/:path*'],
}

export default function middleware(request) {
  if (!isWebView(request.headers.get('user-agent'))) return next()
  return rewrite(new URL('/unsupported', request.url))
}
