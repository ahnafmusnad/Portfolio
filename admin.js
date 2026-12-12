import { createClient } from '@supabase/supabase-js'
import { url, key, escape as e, pathFor, cleanPost } from './shared'
import { sectionEditor } from './sections'
import { Editor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
const db = createClient(url, key)
const files = db.storage.from('studio')
const $ = (s) => document.querySelector(s),
  root = $('#studio'),
  dialog = $('dialog')
const brand = '<b class="brand"><span>◈</span> NAAD <em>Studio</em></b>'
let noticeTimer
function notice(message) {
  const n = $('#notice')
  ;(dialog.open ? dialog : document.body).append(n)
  n.hidden = false
  n.textContent = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (n.hidden = true), 5500)
}
async function result(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}
window.addEventListener('unhandledrejection', (event) =>
  notice(event.reason?.message || 'Operation failed. Please try again.'),
)
function button(label, action, parent, cls = '') {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = action
  b.className = cls
  parent.append(b)
  return b
}
function modal(title) {
  document.body.append($('#notice'))
  dialog.innerHTML = `<div class="bar"><h2>${e(title)}</h2><button>Close ×</button></div><div id="popup"></div>`
  $('dialog button').onclick = () => dialog.close()
  dialog.onclose = () => {
    document.body.append($('#notice'))
    dialog.replaceChildren()
  }
  dialog.showModal()
  return $('#popup')
}
function login(message = '') {
  root.innerHTML = `<main class="gate"><section>${brand}<div class="orb"></div><h1>Welcome back,<br>Musnad.</h1><p>Sign in to manage your portfolio and writing.</p><form><label>Email address<input type="email" required placeholder="you@example.com" autocomplete="email"></label><button class="primary">Send magic link →</button></form><p id="response"></p><a href="/">← Back to portfolio</a></section></main>`
  $('#response').textContent = message
  $('form').onsubmit = async (ev) => {
    ev.preventDefault()
    $('form button').disabled = true
    const { error } = await db.auth.signInWithOtp({
      email: $('input').value.trim(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: location.origin + '/admin',
      },
    })
    $('#response').textContent = error
      ? error.message
      : 'Check your email for the sign-in link.'
    $('form button').disabled = false
  }
}
async function init() {
  const { session } = await result(db.auth.getSession())
  if (!session) return login()
  try {
    if (!(await result(db.rpc('studio_owner'))))
      throw Error('Only the studio owner can sign in.')
  } catch (err) {
    await db.auth.signOut({ scope: 'local' })
    return login(err.message)
  }
  db.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') location.reload()
  })
  await dashboard()
}
const homeId = '00000000-0000-4000-8000-000000000001'
const blank = (kind) => ({
  id: kind === 'home' ? homeId : crypto.randomUUID(),
  kind,
  title: '',
  slug: kind === 'home' ? 'home' : '',
  summary: '',
  cover: '',
  content: {},
})
async function dashboard() {
  root.innerHTML = `<header>${brand}<a href="/" target="_blank">View site ↗</a><button id="media">Media</button><button id="logout">Sign out</button></header><main class="desk"><p class="kicker">Musnad / Workspace</p><div class="bar"><h1>Site content</h1><button id="page">+ New page</button><button id="post" class="primary">+ New blog post</button></div><div id="list">Loading…</div></main>`
  $('#logout').onclick = () => db.auth.signOut()
  $('#media').onclick = () => library()
  $('#post').onclick = () => edit(blank('post'))
  $('#page').onclick = () => edit(blank('page'))
  const [drafts, live] = await Promise.all(
    ['drafts', 'published'].map((table) =>
      result(
        db
          .from(table)
          .select('id,title,kind,slug,updated_at')
          .order('updated_at', { ascending: false }),
      ),
    ),
  )
  const list = $('#list')
  list.replaceChildren()
  for (const [kind, label] of [
    ['home', 'Portfolio'],
    ['post', 'Blog posts'],
    ['page', 'Pages'],
  ]) {
    const group = document.createElement('section')
    list.append(group)
    group.innerHTML = `<h2>${label}</h2>`
    const rows = drafts.filter((d) => d.kind === kind)
    if (kind === 'home' && !rows.length) rows.push(blank('home'))
    if (!rows.length)
      group.insertAdjacentHTML('beforeend', '<p>Nothing here yet.</p>')
    for (const row of rows) {
      const pub = live.find((p) => p.id === row.id)
      const item = document.createElement('div')
      item.className = 'row'
      group.append(item)
      item.innerHTML = `<div><strong>${e(row.title || (kind === 'home' ? 'Homepage' : 'Untitled'))}</strong><small>${pub ? (pub.updated_at === row.updated_at ? 'Published' : 'Unpublished edits') : kind === 'home' ? 'Original site' : 'Draft'}</small></div>`
      if (pub)
        item.insertAdjacentHTML(
          'beforeend',
          `<a href="${pathFor(pub)}" target="_blank">View ↗</a>`,
        )
      button(
        'Edit',
        async () =>
          edit(
            row.updated_at
              ? await result(
                  db.from('drafts').select().eq('id', row.id).single(),
                )
              : row,
          ),
        item,
      )
      if (pub)
        button(
          'Unpublish',
          async () => {
            if (confirm('Remove the live version? Your draft will remain.')) {
              await result(db.from('published').delete().eq('id', row.id))
              dashboard()
            }
          },
          item,
        )
      else if (row.updated_at)
        button(
          'Delete',
          async () => {
            if (confirm('Delete this draft and its history?')) {
              await result(
                db.from('revisions').delete().eq('document_id', row.id),
              )
              await result(db.from('drafts').delete().eq('id', row.id))
              dashboard()
            }
          },
          item,
        )
    }
  }
}
async function upload(file) {
  if (file.size > 8388608) throw Error('Maximum file size is 8 MB.')
  const path = crypto.randomUUID() + '-' + file.name.replace(/[^\w.-]/g, '_')
  await result(files.upload(path, file))
  return files.getPublicUrl(path).data.publicUrl
}
async function library(select) {
  const pop = modal('Media library')
  pop.innerHTML = `<p>Uploads are public, including files used in drafts. Up to 8 MB.</p><input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif${select ? '' : ',application/pdf'}"><div class="gallery"></div>`
  pop.querySelector('input').onchange = async (ev) => {
    const file = ev.target.files[0]
    if (!file) return
    ev.target.disabled = true
    try {
      const src = await upload(file)
      if (select) {
        dialog.close()
        select(src)
      } else library()
    } finally {
      ev.target.disabled = false
    }
  }
  const gallery = pop.querySelector('.gallery')
  const assets = await result(
    files.list('', {
      limit: 1000,
      sortBy: { column: 'created_at', order: 'desc' },
    }),
  )
  for (const asset of assets) {
    const src = files.getPublicUrl(asset.name).data.publicUrl
    const pdf = asset.metadata?.mimetype === 'application/pdf'
    if (select && pdf) continue
    const tile = document.createElement('div')
    gallery.append(tile)
    tile.innerHTML = pdf
      ? '<p>PDF</p>'
      : `<img loading="lazy" alt="" src="${e(src)}">`
    tile.insertAdjacentHTML(
      'beforeend',
      `<small>${e(asset.name.slice(37))}</small>`,
    )
    if (select)
      button(
        'Insert',
        () => {
          dialog.close()
          select(src)
        },
        tile,
      )
    else {
      button(
        'Copy URL',
        async () => {
          await navigator.clipboard.writeText(src)
          notice('Copied')
        },
        tile,
      )
      button(
        'Delete',
        async () => {
          if (confirm('Delete permanently? Existing links will break.')) {
            await result(files.remove([asset.name]))
            tile.remove()
          }
        },
        tile,
      )
    }
  }
}
function postEditor(doc, changed) {
  const area = $('#canvas')
  area.innerHTML = '<div class="tools"></div><div id="body"></div>'
  const editor = new Editor({
    element: $('#body'),
    content: cleanPost(doc.content.html || ''),
    editorProps: { attributes: { class: 'prose' } },
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Image,
      TableKit,
    ],
    onUpdate: changed,
  })
  $('.tools').addEventListener('mousedown', (ev) => {
    if (ev.target.closest('button')) ev.preventDefault()
  })
  const actions = {
    Paragraph: (c) => c.setParagraph(),
    H2: (c) => c.toggleHeading({ level: 2 }),
    H3: (c) => c.toggleHeading({ level: 3 }),
    Bold: (c) => c.toggleBold(),
    Italic: (c) => c.toggleItalic(),
    Underline: (c) => c.toggleUnderline(),
    Strike: (c) => c.toggleStrike(),
    Quote: (c) => c.toggleBlockquote(),
    Bullets: (c) => c.toggleBulletList(),
    Numbered: (c) => c.toggleOrderedList(),
    'Inline code': (c) => c.toggleCode(),
    'Code block': (c) => c.toggleCodeBlock(),
    Divider: (c) => c.setHorizontalRule(),
    Table: (c) => c.insertTable({ rows: 3, cols: 3 }),
    '+ Row': (c) => c.addRowAfter(),
    '+ Column': (c) => c.addColumnAfter(),
    '− Row': (c) => c.deleteRow(),
    '− Column': (c) => c.deleteColumn(),
    Undo: (c) => c.undo(),
    Redo: (c) => c.redo(),
  }
  const tools = $('.tools')
  const formats = {
    H2: ['heading', { level: 2 }],
    H3: ['heading', { level: 3 }],
    Bold: ['bold'],
    Italic: ['italic'],
    Underline: ['underline'],
    Strike: ['strike'],
    Quote: ['blockquote'],
    Bullets: ['bulletList'],
    Numbered: ['orderedList'],
    'Inline code': ['code'],
    'Code block': ['codeBlock'],
    Link: ['link'],
  }
  editor.on('transaction', () => {
    for (const b of tools.children) {
      const args = formats[b.textContent]
      if (args) b.setAttribute('aria-pressed', editor.isActive(...args))
    }
  })
  for (const [label, action] of Object.entries(actions))
    button(label, () => action(editor.chain().focus()).run(), tools)
  button(
    'Link',
    () => {
      const href = prompt(
        'Link URL (clear to remove)',
        editor.getAttributes('link').href || 'https://',
      )
      if (href === null) return
      const chain = editor.chain().focus().extendMarkRange('link')
      if (!href) return chain.unsetLink().run()
      if (!/^(https?:\/\/|mailto:|\/|#)/i.test(href))
        return notice('Enter a valid web, email or relative link.')
      if (editor.state.selection.empty)
        chain
          .insertContent({
            type: 'text',
            text: href,
            marks: [{ type: 'link', attrs: { href } }],
          })
          .run()
      else chain.setLink({ href }).run()
    },
    tools,
  )
  button(
    'Image',
    () =>
      library((src) =>
        editor
          .chain()
          .focus()
          .setImage({ src, alt: prompt('Image description') || '' })
          .run(),
      ),
    tools,
    'primary',
  )
  return {
    capture: () => ({ html: editor.getHTML() }),
    destroy: () => editor.destroy(),
  }
}
const slugify = (title) =>
  title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
async function edit(doc) {
  const post = doc.kind === 'post',
    home = doc.kind === 'home'
  if (home && !doc.title) {
    doc.title = 'Ahnaf Abrar Musnad (NAAD) — Developer & Linux Enthusiast'
    doc.summary = 'Personal portfolio of Ahnaf Abrar Musnad.'
  }
  root.innerHTML = `<header><button id="back">← Content</button><span id="state">${doc.updated_at ? 'Saved' : 'New draft'}</span><button id="history">History</button><button id="save">Save draft</button><button id="preview">Preview</button><button class="primary" id="publish">Publish ↑</button></header>
 <main class="${post ? 'writer' : 'section-editor'}"><div class="fields"><div class="bar"><input id="title" aria-label="Title" placeholder="${post ? 'Post title' : 'Page title'}" value="${e(doc.title)}"></div>
 <details ${post ? 'open' : ''}><summary>${home ? 'SEO description' : 'URL & description'}</summary><div class="meta">
 ${home ? '' : `<label>/${post ? 'blogs' : 'pages'}/<input id="slug" value="${e(doc.slug)}" placeholder="page-name"></label>`}
 <label>${post ? 'Excerpt' : 'Description'}<input id="summary" value="${e(doc.summary)}"></label>${post ? '<div id="cover"></div>' : ''}</div></details></div><div id="canvas"></div></main>`
  let timer,
    dirty = false,
    version = 0,
    queue = Promise.resolve(),
    closed = false
  const state = $('#state')
  const changed = () => {
    if (closed) return
    dirty = true
    version++
    state.textContent = 'Unsaved'
    clearTimeout(timer)
    timer = setTimeout(() => save(), 1500)
  }
  let editor
  try {
    editor = post
      ? postEditor(doc, changed)
      : await sectionEditor(doc, $('#canvas'), changed, library)
  } catch (error) {
    notice(error.message)
    return dashboard()
  }
  let fixed = !!doc.slug
  $('#title').oninput = (ev) => {
    doc.title = ev.target.value
    if (!fixed) $('#slug').value = doc.slug = slugify(doc.title)
    changed()
  }
  if (!home)
    $('#slug').oninput = (ev) => {
      fixed = true
      doc.slug = ev.target.value
      changed()
    }
  $('#summary').oninput = (ev) => {
    doc.summary = ev.target.value
    changed()
  }
  function cover() {
    const wrap = $('#cover')
    wrap.replaceChildren()
    if (doc.cover) {
      wrap.innerHTML = `<img src="${e(doc.cover)}" alt="Cover">`
      button(
        'Remove',
        () => {
          doc.cover = ''
          cover()
          changed()
        },
        wrap,
      )
    }
    button(
      'Choose cover',
      () =>
        library((src) => {
          doc.cover = src
          cover()
          changed()
        }),
      wrap,
    )
  }
  if (post) cover()
  const guard = (ev) => {
    if (dirty) {
      ev.preventDefault()
      ev.returnValue = true
    }
  }
  window.addEventListener('beforeunload', guard)
  function snapshot() {
    return structuredClone({
      ...doc,
      content: editor.capture(),
      updated_at: new Date().toISOString(),
    })
  }
  function save(publish = false) {
    clearTimeout(timer)
    const row = snapshot(),
      v = version
    if (
      publish &&
      (!row.title.trim() || !row.slug || row.slug !== slugify(row.slug))
    )
      throw Error(
        'Enter a title and a URL using lowercase letters, numbers and hyphens.',
      )
    state.textContent = 'Saving…'
    const pending = queue
      .then(async () => {
        await result(db.from('drafts').upsert(row))
        if (publish) {
          await result(db.from('published').upsert(row))
          notice('Published at ' + pathFor(row))
        }
        if (version === v) {
          dirty = false
          state.textContent = publish ? 'Published' : 'Saved'
        }
      })
      .catch((err) => {
        state.textContent = 'Save failed'
        dirty = true
        notice(err.message)
        return false
      })
    queue = pending
    return pending
  }
  function close() {
    closed = true
    clearTimeout(timer)
    window.removeEventListener('beforeunload', guard)
    editor.destroy()
  }
  $('#back').onclick = async () => {
    if (dirty && (await save()) === false) return
    await queue
    if (!dirty) {
      close()
      dashboard()
    }
  }
  $('#save').onclick = () => save()
  $('#publish').onclick = async () => {
    if (confirm('Publish this version to your live site?')) await save(true)
  }
  $('#preview').onclick = () => {
    const row = snapshot(),
      id = crypto.randomUUID(),
      key = 'preview:' + id
    sessionStorage.setItem(key, JSON.stringify(row))
    const pop = modal('Private preview')
    dialog.className = 'wide'
    dialog.onclose = () => {
      document.body.append($('#notice'))
      sessionStorage.removeItem(key)
      dialog.className = ''
      dialog.replaceChildren()
    }
    const frame = document.createElement('iframe')
    frame.title = 'Draft preview'
    frame.src =
      (home ? '/' : post ? '/blogs/preview' : '/pages/preview') +
      '?preview=' +
      id
    for (const size of ['100%', '768px', '390px'])
      button(size, () => (frame.style.width = size), pop)
    pop.append(frame)
  }
  $('#history').onclick = async () => {
    const pop = modal('Published versions')
    const versions = await result(
      db
        .from('revisions')
        .select('revision,saved_at')
        .eq('document_id', doc.id)
        .order('saved_at', { ascending: false }),
    )
    if (!versions.length)
      pop.textContent = 'Publish a version to start your history.'
    versions.forEach((v) =>
      button(
        'Restore draft · ' + new Date(v.saved_at).toLocaleString(),
        async () => {
          if (!confirm('Replace this draft? The live version will not change.'))
            return
          const { snapshot } = await result(
            db
              .from('revisions')
              .select('snapshot')
              .eq('revision', v.revision)
              .single(),
          )
          delete snapshot.published_at
          clearTimeout(timer)
          await queue
          close()
          dialog.close()
          await edit(snapshot)
          $('#save').click()
        },
        pop,
      ),
    )
  }
}
init().catch((error) => login(error.message))
