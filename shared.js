import DOMPurify from 'dompurify'
export const url = 'https://xewueyyidtcnvqbintkj.supabase.co'
export const key = 'sb_publishable_1wMZOTqKKvnpaz_DwkKvJQ_jFcwGkNx'
export const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
export const pathFor = ({ kind, slug }) =>
  kind === 'home' ? '/' : `/${kind === 'post' ? 'blogs' : 'pages'}/${slug}`
export const cleanPage = (html) =>
  DOMPurify.sanitize(html, {
    FORBID_TAGS: [
      'style',
      'script',
      'iframe',
      'object',
      'embed',
      'base',
      'meta',
      'link',
    ],
    ADD_TAGS: ['header', 'footer'],
  })
export const cleanPost = (html) =>
  DOMPurify.sanitize(html, {
    ALLOWED_TAGS:
      'p br h1 h2 h3 h4 h5 h6 blockquote hr pre code strong em u s a img ol ul li table tbody tr th td colgroup col'.split(
        ' ',
      ),
    ALLOWED_ATTR: [
      'alt',
      'title',
      'src',
      'href',
      'colspan',
      'rowspan',
      'class',
      'start',
    ],
  })
// Older Studio snapshots include the retired accent controls in both menus.
export function removeLegacyPalette(root) {
  root.querySelectorAll('#nav .swatches, #menu .swatches').forEach(node => node.remove())
}
// Pre-restoration snapshots can lack the entire profile column. Use the
// bundled About layout once, carrying over the editable neighboring blocks.
// The marker survives Studio saves, so later profile edits take precedence.
export function restoreProfile(root, original) {
  const saved = root.querySelector('#about')
  if (saved?.hasAttribute('data-profile-version') || !original) return
  const restored = original.cloneNode(true)
  if (saved) {
    for (const selector of ['.sect-head', '.tagrow', '.about__aside']) {
      const block = saved.querySelector(selector)
      if (block) restored.querySelector(selector).replaceWith(block)
    }
    saved.replaceWith(restored)
  } else {
    const main = root.querySelector('main')
    if (main) main.insertBefore(restored, main.querySelector(':scope > #principles') || null)
  }
}

// The bundled silhouettes are retired, but saved snapshots still point at
// them — repoint any saved profile photo at the current one.
export const PORTRAIT_SRC = 'images/ahnaf-abrar-musnad-about-full.webp'
export const PORTRAIT_ALT =
  'Ahnaf Abrar Musnad speaking at a podium with a microphone'
const LEGACY_PORTRAIT = /ahnaf-abrar-musnad-(dark|light|about|about-portrait|about-full)\.webp/

export function refreshPortrait(root) {
  root.querySelectorAll('.about__photo img').forEach((img) => {
    if (!LEGACY_PORTRAIT.test(img.getAttribute('src') || '')) return
    img.setAttribute('src', PORTRAIT_SRC)
    img.setAttribute('alt', PORTRAIT_ALT)
    img.setAttribute('width', '723')
    img.setAttribute('height', '960')
  })
}

export function replaceHome(html) {
  const nav = document.querySelector('#nav'),
    footer = document.querySelector('footer')
  const range = document.createRange()
  range.setStartBefore(nav)
  range.setEndAfter(footer)
  const fragment = range.createContextualFragment(cleanPage(html))
  removeLegacyPalette(fragment)
  restoreProfile(fragment, document.querySelector('#about'))
  refreshPortrait(fragment)
  range.deleteContents()
  range.insertNode(fragment)
}
