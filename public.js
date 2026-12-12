import {
  url,
  key,
  escape as e,
  cleanPage,
  cleanPost,
  pathFor,
  replaceHome,
} from './shared'
import defaults, { homeData } from './defaults'
import { start } from './app'
const $ = (s) => document.querySelector(s)
const previewId = new URLSearchParams(location.search).get('preview')
const preview =
  previewId &&
  window.parent !== window &&
  JSON.parse(sessionStorage.getItem('preview:' + previewId))
const fields = 'id,kind,slug,title,summary,cover,published_at'
async function get(query) {
  const r = await fetch(`${url}/rest/v1/published?${query}`, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(5000),
  })
  if (!r.ok) throw Error('Cannot load content')
  return r.json()
}
const date = (p) =>
  new Date(p.published_at || Date.now()).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
function cards(list) {
  return (
    list
      .map(
        (p) =>
          `<a class="post-card" href="${pathFor(p)}">${p.cover ? `<img src="${e(p.cover)}" alt="" loading="lazy">` : ''}<time>${date(p)}</time><h3>${e(p.title)}</h3><p>${e(p.summary)}</p><span>Read post ↗</span></a>`,
      )
      .join('') || '<p>No posts published yet.</p>'
  )
}
function metadata(p) {
  document.title = p.title
  $('meta[name="description"]').content = p.summary
}
function style(p) {
  const sheet = document.createElement('style')
  sheet.textContent = p.content.css || ''
  document.head.append(sheet)
}
// The original animations build markup from text and attribute values.
function safeData(value, k) {
  if (Array.isArray(value)) return value.map((x) => safeData(x))
  if (typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, x]) => [key, safeData(x, key)]),
    )
  if ((k === 'repo' || k === 'source') && !/^https?:\/\//i.test(value)) return ''
  return typeof value === 'string' ? e(value) : value
}
async function home() {
  const latest = get(
    `kind=eq.post&select=${fields}&order=published_at.desc&limit=3`,
  ).catch(() => null)
  const p = preview || (await get('kind=eq.home&limit=1').catch(() => []))[0]
  if (p) {
    metadata(p)
    style(p)
    if (p.content.html) replaceHome(p.content.html)
  }
  start(p ? safeData(homeData(p.content.data, document)) : defaults)
  const posts = await latest
  if ($('#latest'))
    $('#latest').innerHTML = posts
      ? cards(posts)
      : '<a href="/blogs">Visit the blog ↗</a>'
}
async function read() {
  const main = $('#reader')
  const [, section, slug] = location.pathname.split('/')
  if (!slug && !preview) {
    const posts = await get(
      `kind=eq.post&select=${fields}&order=published_at.desc`,
    )
    main.innerHTML = `<p class="eyebrow">Ahnaf Abrar Musnad</p><h1>Blogs</h1><div class="post-grid">${cards(posts)}</div>`
    return
  }
  const kind = section === 'pages' ? 'page' : 'post'
  const p =
    preview ||
    (/^[a-z0-9-]+$/.test(slug) &&
      (await get(`kind=eq.${kind}&slug=eq.${slug}&limit=1`))[0])
  if (!p) {
    main.innerHTML = '<h1>Page not found</h1><a href="/blogs">← All posts</a>'
    return
  }
  metadata(p)
  if (p.kind === 'page') {
    style(p)
    main.innerHTML = cleanPage(p.content.html)
    return
  }
  main.innerHTML = `<article class="entry"><a href="/blogs">← All posts</a><h1>${e(p.title)}</h1><p class="byline">Musnad &nbsp; / &nbsp; ${date(p)}</p>${p.cover ? `<img class="cover" src="${e(p.cover)}" alt="">` : ''}<div class="prose">${cleanPost(p.content.html)}</div></article>`
  for (const pre of main.querySelectorAll('pre')) {
    const button = document.createElement('button')
    button.textContent = 'Copy code'
    button.className = 'copy-code'
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent)
        button.textContent = 'Copied'
      } catch {
        button.textContent = 'Select code to copy'
      }
    }
    pre.before(button)
  }
}
if ($('#reader'))
  read().catch(
    () =>
      ($('#reader').textContent =
        'Writing is unavailable right now. Please try again later.'),
  )
else home()
