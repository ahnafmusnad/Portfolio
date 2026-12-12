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
export function replaceHome(html) {
  const nav = document.querySelector('#nav'),
    footer = document.querySelector('footer')
  const range = document.createRange()
  range.setStartBefore(nav)
  range.setEndAfter(footer)
  range.deleteContents()
  const fragment = range.createContextualFragment(cleanPage(html))
  removeLegacyPalette(fragment)
  // Earlier Studio snapshots hide the portrait until a scroll reveal fires.
  fragment.querySelector('.about__photo')?.removeAttribute('data-reveal')
  range.insertNode(fragment)
}
