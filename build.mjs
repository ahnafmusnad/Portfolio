import { build } from 'esbuild'
import { cpSync, readdirSync, rmSync } from 'node:fs'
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
