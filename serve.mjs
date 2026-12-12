import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  xml: 'application/xml',
}
createServer(async (req, res) => {
  let path = new URL(req.url, 'http://local').pathname
  if (path === '/') path = '/index.html'
  else if (path === '/admin') path = '/admin.html'
  else if (/^\/(blogs|pages)(\/[^/]+)?$/.test(path)) path = '/blogs.html'
  try {
    const data = await readFile('dist' + path)
    res.setHeader(
      'Content-Type',
      types[extname(path).slice(1)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end('Not found')
  }
}).listen(4173, '0.0.0.0')
