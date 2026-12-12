import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
rmSync('dist', { force: true, recursive: true })
for (const name of readdirSync('.'))
  if (/\.(html|css|ico|svg|txt|xml|webmanifest)$|^images$/.test(name))
    cpSync(name, `dist/${name}`, { recursive: true })
await build({
  entryPoints: ['admin.js', 'public.js'],
  bundle: true,
  format: 'esm',
  splitting: true,
  outdir: 'dist',
  minify: true,
  loader: {
    '.woff': 'dataurl',
    '.woff2': 'dataurl',
    '.ttf': 'dataurl',
    '.svg': 'dataurl',
    '.eot': 'dataurl',
  },
})

// The CDN permits a week of browser caching. Give changed styles a fresh URL
// so returning visitors never run the new animations with old CSS.
const styleVersion = createHash('sha256')
  .update(readFileSync('dist/style.css'))
  .digest('hex')
  .slice(0, 12)
for (const page of ['dist/index.html', 'dist/blogs.html']) {
  const html = readFileSync(page, 'utf8')
  writeFileSync(page, html.replace('href="/style.css"', `href="/style.css?v=${styleVersion}"`))
}
