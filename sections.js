import defaults, { homeData } from './defaults'
import { cleanPage, refreshPortrait, removeLegacyPalette, restoreProfile } from './shared'

const titles = {
  hero: 'Introduction',
  ticker: 'Scrolling text',
  about: 'About',
  principles: 'Principles',
  journey: 'Education',
  skills: 'Skills',
  work: 'Projects',
  stack: 'Toolkit',
  process: 'Process',
  interests: 'Interests',
  community: 'Community',
  milestones: 'Milestones',
  blogs: 'Blogs',
  contact: 'Contact',
  nav: 'Navigation',
  menu: 'Mobile menu',
}
// Existing cards keep their native markup, animations and classes.
const groups = [
  ['.hero__stats > div', 'Statistics', 'stat'],
  ['.tagrow > .tag', 'Tags', 'tag'],
  ['.factcard', 'About cards', 'card'],
  ['.princ__row', 'Principles', 'principle'],
  ['.learn', 'Currently learning', 'topic'],
  ['.proc__step', 'Steps', 'step'],
  ['.tile', 'Interest cards', 'card'],
  ['.centry', 'Community cards', 'card'],
  ['.stat', 'Statistics', 'stat'],
  ['.award', 'Awards', 'award'],
  ['.socials a', 'Social links', 'link'],
  ['.nav__links a', 'Menu links', 'link'],
  ['#menu > a', 'Menu links', 'link'],
]
const generated = {
  work: ['cases'],
  journey: ['journey'],
  skills: ['skills'],
  stack: ['stackA', 'stackB'],
  ticker: ['ticker'],
}
const labels = {
  cases: 'Projects',
  journey: 'Schools',
  skills: 'Skill groups',
  stackA: 'Tools · first row',
  stackB: 'Tools · second row',
  ticker: 'Scrolling phrases',
  t: 'School name',
  yr: 'Years',
  s: 'Program',
  d: 'Description',
  pct: 'Proficiency (%)',
  imgAlt: 'Image description',
  repo: 'Project URL',
  source: 'Source code URL',
  repoLabel: 'Link text',
  desc: 'Description',
  sub: 'Subtitle',
  kpis: 'Highlights',
  axes: 'Radar skills',
  chips: 'Skill tags',
  stack: 'Technologies',
}
const singular = {
  cases: 'project',
  journey: 'school',
  skills: 'skill group',
  stackA: 'tool',
  stackB: 'tool',
  ticker: 'phrase',
}
const ignore = [
  '#cases',
  '#jTrack',
  '#skillTabs',
  '#skillChips',
  '#latest',
  '#clock',
  '#clock2',
  '#yr',
  'svg',
  '.sr',
  '.ar',
  '.mark',
  '.num',
  '.floaters',
  '.princ__n',
  '.proc__n',
  '#themeBtn',
  '#menu > a i',
  'kbd',
  '[data-extra-cards]',
].join(',')
// Keep cleared inline text editable after HTML serialization and reload.
const placeholder = '\u200b'
function el(parent, tag, text, cls) {
  const node = document.createElement(tag)
  if (text != null) node.textContent = text
  if (cls) node.className = cls
  parent.append(node)
  return node
}
function action(parent, label, fn, cls) {
  const b = el(parent, 'button', label, cls)
  b.type = 'button'
  b.onclick = fn
  return b
}
function nameOf(k) {
  return labels[k] || k[0].toUpperCase() + k.slice(1)
}

// Work on an inert copy of the saved page. Only the form controls are mounted
// in Studio. Older saved layouts and styles survive a text-only edit.
export async function sectionEditor(doc, root, changed, library) {
  const home = doc.kind === 'home'
  const template = document.createElement('template')
  const html = doc.content.html
  template.innerHTML = cleanPage(
    html || (home ? '' : '<section class="prose"><h1>New page</h1><p>Write your introduction here.</p></section>'),
  )
  const fragment = template.content
  if (home && !fragment.querySelector('#about[data-profile-version]')) {
    const response = await fetch('/')
    const text = await response.text(),
      start = text.indexOf('<header class="nav"'),
      end = text.indexOf('</footer>')
    if (!response.ok || start < 0 || end < start)
      throw Error('Could not load the homepage template.')
    const original = document.createElement('template')
    original.innerHTML = cleanPage(text.slice(start, end + 9))
    if (!html) fragment.append(original.content)
    else restoreProfile(fragment, original.content.querySelector('#about'))
  }
  if (home) removeLegacyPalette(fragment)
  refreshPortrait(fragment)
  const data = home ? homeData(doc.content.data, fragment) : undefined
  const sections = home
    ? [
        ...fragment.querySelectorAll(
          'main > section, #ticker, #nav, #menu, footer',
        ),
      ].sort(
        (a, b) =>
          Number(['nav', 'menu'].includes(a.id)) -
          Number(['nav', 'menu'].includes(b.id)),
      )
    : [fragment]
  if (!sections.length) throw Error('No editable sections found.')
  const sidebar = el(root, 'nav', null, 'section-list'),
    panel = el(root, 'section', null, 'section-panel')
  el(sidebar, 'small', home ? 'Homepage sections' : 'Page content', 'kicker')
  const pick = el(sidebar, 'select')
  pick.setAttribute('aria-label', 'Choose section')
  const tabs = []
  sections.forEach((section, i) => {
    const title = home
      ? titles[section.id] ||
        section.querySelector('h2')?.textContent ||
        'Footer'
      : 'Page content'
    el(pick, 'option', title).value = i
    tabs.push(action(sidebar, title, () => show(i)))
  })
  pick.onchange = () => show(pick.selectedIndex)
  function field(parent, label, value, set, kind = 'text') {
    const wrap = el(parent, 'label', label)
    const input = el(
      wrap,
      kind === 'long' || String(value).length > 75 ? 'textarea' : 'input',
    )
    if (kind === 'number') input.type = 'number'
    input.value = value
    input.oninput = () => {
      set(kind === 'number' ? Number(input.value) : input.value)
      changed()
    }
    return input
  }
  function picture(parent, src, alt, set) {
    const box = el(parent, 'div', null, 'photo-field')
    function draw() {
      box.replaceChildren()
      if (src) {
        const img = el(box, 'img')
        img.src = src
        img.alt = alt
      }
      const controls = el(box, 'div')
      action(controls, src ? 'Change image' : '+ Add image', () =>
        library((url) => {
          src = url
          set(src, alt)
          changed()
          draw()
        }),
      )
      if (src) {
        action(controls, 'Remove image', () => {
          src = ''
          alt = ''
          set('', '')
          changed()
          draw()
        })
        field(controls, 'Image description', alt, (v) => {
          alt = v
          set(src, alt)
        })
      }
    }
    draw()
  }
  function photo(parent, container, img) {
    picture(
      parent,
      img?.getAttribute('src') || '',
      img?.alt || '',
      (src, alt) => {
        if (!src) {
          img?.remove()
          img = null
          return
        }
        if (!img) {
          img = document.createElement('img')
          img.className = 'section-photo'
          container.append(img)
        }
        img.setAttribute('src', src)
        img.alt = alt
        img.removeAttribute('srcset')
      },
    )
  }
  // Change text nodes rather than innerHTML so highlighted words, icons,
  // links and animation hooks stay in place.
  function textFields(parent, scope, exclude = '') {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT)
    let text,
      headline = 0
    while ((text = walker.nextNode())) {
      const n = text,
        p = n.parentElement,
        raw = n.nodeValue,
        trim = raw.trim()
      if (
        !p ||
        !trim ||
        p.closest(ignore) ||
        (exclude && p.closest(exclude)) ||
        trim === '©'
      )
        continue
      if (p.matches('[data-count]')) {
        const sync = () =>
          (p.textContent = p.dataset.count + (p.dataset.suffix || ''))
        field(
          parent,
          'Value',
          p.dataset.count,
          (v) => {
            p.dataset.count = v
            sync()
          },
          'number',
        )
        field(parent, 'Suffix', p.dataset.suffix || '', (v) => {
          p.dataset.suffix = v
          sync()
        })
        continue
      }
      if (p.matches('.learn__pct')) {
        field(
          parent,
          'Progress (%)',
          parseInt(trim) || 0,
          (v) => {
            const pct = Math.min(100, Math.max(0, v))
            p.textContent = pct + '%'
            scope.querySelector('[data-fill]').dataset.fill = pct
          },
          'number',
        )
        continue
      }
      let label = 'Text'
      if (p.matches('.hero__title .split')) label = 'Headline · ' + ++headline
      else if (p.matches('.hero__status a')) label = 'Name'
      else if (p.matches('.hero__loc')) label = 'Location'
      else if (p.matches('.hero__blurb')) label = 'Introduction'
      else if (p.matches('.hero__blurb span')) label = 'Highlighted text'
      else if (p.matches('#aboutText')) label = 'Biography'
      else if (p.matches('#mailLink')) label = 'Email address'
      else if (p.matches('.proc__ico')) label = 'Symbol'
      else if (p.matches('.centry__r')) label = 'Role'
      else if (p.matches('.centry__when')) label = 'End date'
      else if (p.matches('a')) label = 'Link text'
      else if (p.matches('h1,h2')) label = 'Heading'
      else if (p.matches('h3,b,.learn__t')) label = 'Title'
      else if (p.matches('.eyebrow,.tile__k,.k')) label = 'Label'
      else if (p.matches('p')) label = 'Description'
      else if (p.matches('time,.award__y')) label = 'Date'
      const before = raw.slice(0, raw.indexOf(trim)),
        after = raw.slice(raw.indexOf(trim) + trim.length)
      const control = field(
        parent,
        label,
        trim.replaceAll(placeholder, ''),
        (v) => {
          n.nodeValue = before + (v || placeholder) + after
          if (p.id === 'mailLink') p.setAttribute('href', 'mailto:' + v.trim())
          if (p.matches('time')) p.removeAttribute('datetime')
        },
        p.matches('p:not(.eyebrow,.hero__loc)') ? 'long' : 'text',
      )
      if (p.matches('h2')) control.dataset.heading = p.id
    }
    const links = scope.matches?.('a') ? [scope] : scope.querySelectorAll('a')
    for (const link of links) {
      if (
        link.closest(ignore) ||
        (exclude && link.closest(exclude)) ||
        link.id === 'mailLink'
      )
        continue
      field(
        parent,
        `Destination · ${link.textContent.trim()}`,
        link.getAttribute('href') || '',
        (v) => link.setAttribute('href', v.trim()),
      )
    }
  }
  function cards(title, unit, items, describe, draw, create, commit, min = 1) {
    const box = el(panel, 'div', null, 'card-list'),
      bar = el(box, 'div', null, 'bar'),
      heading = el(bar, 'h3')
    const rows = el(box, 'div')
    action(bar, '+ Add ' + unit, () => {
      items.push(create())
      update(items.length - 1)
    })
    function update(index) {
      commit(items)
      // Avoid a stale count after adding/removing cards. Never rewrite custom copy.
      const stock = {
        step: ['pcH', 5, 'Five moves, repeated', 'How I work'],
        principle: ['prH', 4, "Four rules I don't break", "Rules I don't break"],
      }[unit]
      if (stock && items.length !== stock[1]) {
        const input = panel.querySelector(`[data-heading="${stock[0]}"]`)
        if (input?.value === stock[2]) {
          input.value = stock[3]
          input.dispatchEvent(new Event('input'))
        }
      }
      changed()
      render(index)
    }
    function render(open) {
      heading.textContent = `${title} (${items.length})`
      rows.replaceChildren()
      items.forEach((item, i) => {
        const row = el(rows, 'details'),
          head = el(row, 'summary'),
          caption = el(head, 'span')
        const refresh = () =>
          (caption.textContent =
            describe(items[i], i)?.replaceAll(placeholder, '').trim() ||
            `${unit} ${i + 1}`)
        refresh()
        row.oninput = refresh
        const tools = el(head, 'span', null, 'item-actions')
        function move(step) {
          items.splice(i + step, 0, ...items.splice(i, 1))
          update(i + step)
        }
        if (i)
          action(tools, '↑', () => move(-1)).setAttribute(
            'aria-label',
            'Move up',
          )
        if (i + 1 < items.length)
          action(tools, '↓', () => move(1)).setAttribute(
            'aria-label',
            'Move down',
          )
        if (items.length > min)
          action(tools, 'Remove', () => {
            if (confirm(`Remove this ${unit}?`)) {
              items.splice(i, 1)
              update()
            }
          })
        const body = el(row, 'div', null, 'card-fields')
        draw(body, item, i)
        if (i === open) {
          row.open = true
          row.scrollIntoView({ block: 'nearest' })
          body.querySelector('input,textarea')?.focus()
        }
      })
    }
    render()
  }
  function staticCards(section, [selector, title, unit]) {
    const items = [...section.querySelectorAll(selector)]
    if (!items.length) return
    const container = items[0].parentNode,
      anchor = items.at(-1).nextSibling,
      base = items[0].cloneNode(true)
    const caption = (item) =>
      item.querySelector(unit === 'stat' ? 'span' : 'h3,.learn__t,b')
        ?.textContent || item.textContent
    cards(
      title,
      unit,
      items,
      caption,
      (body, item) => {
        textFields(body, item)
        if (!['stat', 'tag', 'link'].includes(unit))
          photo(
            body,
            item.querySelector('.tile__photo,.centry__photo') || item,
            item.querySelector('img'),
          )
      },
      () => {
        const item = base.cloneNode(true)
        item.removeAttribute('id')
        item.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
        item.querySelectorAll('img').forEach((n) => n.remove())
        const walk = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
        while (walk.nextNode()) {
          const n = walk.currentNode
          if (n.nodeValue.trim() && !n.parentElement.closest(ignore))
            n.nodeValue = placeholder
        }
        if (item.matches('a')) item.setAttribute('href', '#')
        const count = item.querySelector('[data-count]')
        if (count) {
          count.dataset.count = 0
          count.textContent = '0' + (count.dataset.suffix || '')
        }
        const progress = item.querySelector('.learn__pct')
        if (progress) {
          progress.textContent = '0%'
          item.querySelector('[data-fill]').dataset.fill = 0
        }
        return item
      },
      (list) => {
        section.querySelectorAll(selector).forEach((item) => item.remove())
        list.forEach((item, i) => {
          const num = item.querySelector('.princ__n,.proc__n,i')
          if (
            num &&
            (num.matches('.princ__n,.proc__n') || section.id === 'menu')
          )
            num.textContent = String(i + 1).padStart(
              section.id === 'principles' ? 3 : 2,
              '0',
            )
          container.insertBefore(item, anchor)
        })
      },
    )
  }
  function dataCards(key) {
    const items = data[key],
      unit = singular[key]
    cards(
      nameOf(key),
      unit,
      items,
      (item) =>
        typeof item === 'string'
          ? item
          : item.title || item.name || item.t || item[1],
      (body, item, i) => {
        if (typeof item === 'string') {
          field(body, 'Phrase', item, (v) => (items[i] = v))
          return
        }
        if (Array.isArray(item)) {
          field(body, 'Symbol', item[0], (v) => (item[0] = v))
          field(body, 'Tool', item[1], (v) => (item[1] = v))
          return
        }
        const primary = ['title', 'name', 't', 'desc', 'd', 'img']
        for (const k of [...new Set([...primary, ...Object.keys(item)])]) {
          if (!(k in item)) continue
          if (
            ['id', 'imgW', 'imgH', 'imgAlt', 'accent', 'datetime'].includes(k)
          )
            continue
          if (k === 'img') {
            picture(body, item.img, item.imgAlt || '', (src, alt) => {
              item.img = src
              item.imgAlt = alt
            })
            continue
          }
          const value = item[k]
          if (Array.isArray(value)) {
            if (['axes', 'kpis'].includes(k)) {
              el(body, 'small', nameOf(k))
              value.forEach((pair) => {
                const row = el(body, 'div', null, 'pair')
                field(
                  row,
                  k === 'axes' ? 'Skill' : 'Value',
                  pair[0],
                  (v) => (pair[0] = v),
                )
                field(
                  row,
                  k === 'axes' ? 'Percent' : 'Label',
                  pair[1],
                  (v) =>
                    (pair[1] =
                      k === 'axes' ? Math.max(0, Math.min(100, v)) : v),
                  k === 'axes' ? 'number' : 'text',
                )
              })
            } else
              field(
                body,
                nameOf(k) + ' · one per line',
                value.join('\n'),
                (v) =>
                  (item[k] = v
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)),
                'long',
              )
          } else
            field(
              body,
              nameOf(k),
              value,
              (v) => {
                item[k] = k === 'pct' ? Math.max(0, Math.min(100, v)) : v
                if (k === 'yr') item.datetime = v.replace(/\s*—\s*/, '/')
              },
              typeof value === 'number'
                ? 'number'
                : ['d', 'desc', 'problem'].includes(k)
                  ? 'long'
                  : 'text',
            )
        }
      },
      () => {
        if (key === 'ticker') return ''
        if (key.startsWith('stack')) return ['✦', '']
        const item = structuredClone(defaults[key][0])
        for (const k in item) {
          if (['imgW', 'imgH', 'icon', 'badge', 'accent'].includes(k)) continue
          if (k === 'id') item[k] = crypto.randomUUID()
          else if (k === 'axes' || k === 'kpis')
            item[k] = item[k].map(() => ['', k === 'axes' ? 0 : ''])
          else if (Array.isArray(item[k])) item[k] = []
          else item[k] = typeof item[k] === 'number' ? 0 : ''
        }
        return item
      },
      () => {},
    )
  }
  function extras(section) {
    let grid = section.querySelector('[data-extra-cards]')
    const items = grid ? [...grid.children] : []
    cards(
      'Additional cards',
      'card',
      items,
      (item) => item.querySelector('h3').textContent,
      (body, item) => {
        for (const [label, tag] of [
          ['Title', 'h3'],
          ['Description', 'p'],
          ['Link text', 'a'],
        ]) {
          const node = item.querySelector(tag)
          field(
            body,
            label,
            node.textContent,
            (v) => (node.textContent = v),
            tag === 'p' ? 'long' : 'text',
          )
        }
        const link = item.querySelector('a')
        field(body, 'Destination', link.getAttribute('href') || '', (v) =>
          link.setAttribute('href', v),
        )
        photo(body, item, item.querySelector('img'))
      },
      () => {
        const node = document.createElement('article')
        node.innerHTML = '<h3></h3><p></p><a></a>'
        return node
      },
      (list) => {
        if (!grid) {
          grid = el(section, 'div', null, 'extra-cards')
          grid.dataset.extraCards = ''
        }
        grid.replaceChildren(...list)
        if (!list.length) {
          grid.remove()
          grid = null
        }
      },
      0,
    )
  }
  function show(i) {
    pick.selectedIndex = i
    tabs.forEach((tab, j) => tab.setAttribute('aria-current', String(i === j)))
    const section = sections[i]
    if (panel.childElementCount && panel.getBoundingClientRect().top < 100)
      root.scrollIntoView({ block: 'start' })
    panel.replaceChildren()
    el(panel, 'h2', tabs[i].textContent)
    const exclude = groups.map((g) => g[0]).join(',')
    textFields(panel, section, exclude)
    for (const img of section.querySelectorAll('img'))
      if (!img.closest(ignore + ',' + exclude))
        photo(panel, img.parentNode, img)
    const portrait = section.querySelector('.about__photo')
    if (portrait && !portrait.querySelector('img')) photo(panel, portrait, null)
    for (const group of groups) staticCards(section, group)
    for (const key of generated[section.id] || []) dataCards(key)
    if (section.id === 'blogs')
      el(
        panel,
        'p',
        'The latest posts appear here automatically. Manage blog posts from Content.',
      )
    if (
      !home ||
      (section.matches('section:not(#journey)') &&
        !section.querySelector(
          '.factcard,.tile,.centry,.award,.learn,.princ__row,.proc__step,#cases',
        ))
    )
      extras(section)
  }
  show(0)
  return {
    capture: () => ({
      ...doc.content,
      html: cleanPage(template.innerHTML),
      data,
    }),
    destroy() {},
  }
}
