/* NoteForge business module: local-first notes and knowledge base + BYOK AI answers.
   Flow: write notes (title, tags, body with [[wiki-style]] links) -> search/filter by tag or text
   -> optional AI answers, summaries and clusters from your own notes.
   Free: unlimited local notes, up to ~20 AI generations per month (soft limit).
   Pro: unlimited AI + Markdown export. NoteForge is a local notes tool; AI output is informational
   only, may contain errors, and is not a substitute for verified sources or professional advice.
   v1 excludes cloud sync, multi-device collaboration, sharing and a mobile native app. */

export const MODULE = {
  id: 'noteforge',
  title: 'Notes',
  order: 70,
  async init(ctx) {
    const api = makeNoteforge(ctx.config, ctx);
    ctx.noteforge = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeNoteforge(config, ctx) {
  const aiLimit = (ctx && ctx.limit) || null;
  const maxAI = (aiLimit && aiLimit.max) || 20;
  const isPro = () => Boolean(ctx && ctx.pro && ctx.pro.isPro && ctx.pro.isPro());
  const CAPTION = 'Answers are generated from your notes and may contain errors. Check important information against the source.';
  const SCOPE = 'NoteForge is a local notes and knowledge-base tool. AI answers, summaries, and clusters are generated from your own notes using a third-party model; they are informational only and are not a substitute for verified sources or professional advice.';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function norm(s) { return String(s || '').trim().toLowerCase(); }

  /* ---------- notes (fully local, no key needed) ---------- */
  async function listNotes() {
    return (await ctx.db.getAll('notes')).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }
  async function addNote(rec) {
    const title = String(rec.title || '').trim();
    if (!title) return { ok: false, error: 'Enter a note title.' };
    const body = String(rec.body || '').trim();
    if (!body) return { ok: false, error: 'Enter note text.' };
    const tags = parseTags(rec.tags);
    const now = new Date().toISOString();
    const id = await ctx.db.add('notes', { title, body, tags, links: findLinks(body), createdAt: now, updatedAt: now });
    return { ok: true, id };
  }
  async function updateNote(id, rec) {
    const title = String(rec.title || '').trim();
    if (!title) return { ok: false, error: 'Enter a note title.' };
    const body = String(rec.body || '').trim();
    if (!body) return { ok: false, error: 'Enter note text.' };
    await ctx.db.add('notes', { id, title, body, tags: parseTags(rec.tags), links: findLinks(body), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    return { ok: true, id };
  }
  async function removeNote(id) { await ctx.db.remove('notes', id); return { ok: true }; }
  function parseTags(raw) {
    return Array.from(new Set(String(raw || '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)));
  }
  function findLinks(body) {
    return Array.from(new Set((String(body || '').match(/\[\[[^\]]+\]\]/g) || []).map((s) => s.slice(2, -2).trim().toLowerCase())));
  }
  async function searchNotes(query, tagFilter) {
    const q = norm(query);
    const t = norm(tagFilter);
    let notes = await listNotes();
    if (t) notes = notes.filter((n) => (n.tags || []).includes(t));
    if (q) {
      const words = q.split(/\s+/).filter(Boolean);
      notes = notes.filter((n) => {
        const hay = norm(n.title + ' ' + n.body + ' ' + (n.tags || []).join(' '));
        return words.every((w) => hay.includes(w));
      });
    }
    return notes.slice(0, 30);
  }
  function tagList() {
    return listNotes().then((notes) => Array.from(new Set(notes.reduce((acc, n) => acc.concat(n.tags || []), []))).sort());
  }
  function linkGraph(notes) {
    const byTitle = {};
    notes.forEach((n) => { byTitle[norm(n.title)] = n; });
    const out = [];
    for (const n of notes) {
      for (const l of (n.links || [])) {
        const target = byTitle[l];
        if (target && target.id !== n.id) out.push({ from: n.title, to: target.title });
      }
    }
    return out;
  }

  /* ---------- AI answers (BYOK, no proxy) ---------- */
  function notesText(notes) {
    return notes.slice(0, 12).map((n) => 'Note ' + n.id + ' - ' + n.title + (n.tags && n.tags.length ? ' [tags: ' + n.tags.join(', ') + ']' : '') + '\n' + String(n.body).slice(0, 1200)).join('\n\n---\n\n') || 'no notes yet';
  }
  async function generateAnswers(question, opts) {
    opts = opts || {};
    if (!isPro() && aiLimit && aiLimit.remaining() === 0) {
      return { ok: false, error: 'Free plan AI generations are used up this month (up to ~' + maxAI + '). Pro removes the limit.' };
    }
    const notes = await listNotes();
    if (!notes.length) return { ok: false, error: 'Add a few notes first, then ask a question.' };
    const q = String(question || '').trim() || 'Summarise these notes and group them into clusters.';
    const apiKey = (ctx.settings && ctx.settings.getKey()) || '';
    const r = await ctx.gemini.extract('Question: ' + q + '\n\nNotes:\n' + notesText(notes), { mock: !!opts.mock, apiKey, provider: 'gemini' });
    if (!r.ok) return { ok: false, error: r.error || 'AI request failed.' };
    if (!isPro() && aiLimit) aiLimit.recordUsage();
    return { ok: true, data: r.data };
  }

  /* ---------- Markdown export (Pro) ---------- */
  async function exportNotes() {
    if (!isPro()) return { ok: false, error: 'Note export is a Pro feature. Upgrade to Pro to export your notes.' };
    const notes = await listNotes();
    if (!notes.length) return { ok: false, error: 'Nothing to export yet.' };
    const md = notes.map((n) => '# ' + n.title + (n.tags && n.tags.length ? '\n\nTags: ' + n.tags.map((t) => '#' + t).join(' ') : '') + '\n\n' + n.body).join('\n\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'noteforge-notes.md';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { ok: true, count: notes.length, file: 'noteforge-notes.md' };
  }

  /* ---------- UI ---------- */
  async function render(el) {
    const api = el.__api;
    const notes = await listNotes();
    const tags = await tagList();
    const links = linkGraph(notes);
    const aiLeft = aiLimit ? aiLimit.remaining() : maxAI;

    const noteRows = notes.slice(0, 12).map((n) => {
      const editing = String(el.__editing) === String(n.id);
      return '<div class="item">' + (editing ?
        '<input data-edit="' + esc(n.id) + '" data-x-edit="title" value="' + esc(n.title) + '" style="width:160px" />' +
        '<textarea data-edit="' + esc(n.id) + '" data-x-edit="body" rows="3" style="width:100%">' + esc(n.body) + '</textarea>' :
        '<b>' + esc(n.title) + '</b> <span class="muted small">' + esc((n.tags || []).map((t) => '#' + t).join(' ')) + ' - ' + esc(String(n.body).slice(0, 90)) + '</span>') +
        '<span class="grow"></span>' +
        (editing ? '<button class="ghost" data-save="' + esc(n.id) + '">Save</button>' : '<button class="ghost" data-editbtn="' + esc(n.id) + '">Edit</button>') +
        '<button class="ghost" data-del="' + esc(n.id) + '">Delete</button></div>';
    }).join('');

    el.innerHTML =
      '<div class="panel"><h2>Add a note</h2>' +
      '<div class="grid">' +
      '<label><span>Title</span><input data-x="title" maxlength="80" placeholder="Meeting with the client" /></label>' +
      '<label><span>Tags (comma separated)</span><input data-x="tags" maxlength="120" placeholder="work, ideas" /></label>' +
      '</div>' +
      '<label><span>Body (Markdown, [[like-this]] to link notes)</span><textarea data-x="body" rows="6" placeholder="Write here..."></textarea></label>' +
      '<div class="row"><button class="primary" data-x="add">Add note</button><button class="ghost" data-x="exp">Export Markdown (Pro)</button></div>' +
      '<p class="muted small" data-x="notice"></p>' +
      '</div>' +
      '<div class="panel"><h2>Your notes</h2>' +
      '<div class="row"><input data-x="search" placeholder="Search text..." style="flex:1" />' +
      '<select data-x="tag"><option value="">All tags</option>' + tags.map((t) => '<option value="' + esc(t) + '">' + esc('#' + t) + '</option>').join('') + '</select></div>' +
      '<div class="list" data-x="notes">' + (noteRows || '<p class="muted">No notes yet. Add one above.</p>') + '</div>' +
      '<p class="muted small">Local only. Free plan: unlimited notes plus up to ~' + maxAI + ' AI generations per month. Pro unlocks unlimited AI and export. ' + links.length + ' note link' + (links.length === 1 ? '' : 's') + ' detected.</p>' +
      '</div>' +
      '<div class="panel"><h2>Ask your notes</h2>' +
      '<div class="row"><input data-x="q" placeholder="Ask a question about your notes..." style="flex:1" /><button class="ghost" data-x="ask">Ask</button><button class="ghost" data-x="askmock">Preview (offline demo)</button></div>' +
      '<p class="muted small">Uses your own Gemini key, sent directly from your browser to the provider. We are not in the middle. ' + (isPro() ? 'Pro: unlimited.' : 'Free: up to ~' + maxAI + ' per month, ' + aiLeft + ' left.') + '</p>' +
      '<div data-x="aiout" class="small"></div>' +
      '<p class="muted small">' + CAPTION + ' ' + SCOPE + '</p>' +
      '</div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');

    async function renderNotes() {
      const box = q('[data-x="notes"]');
      const res = await searchNotes(q('search').value, q('tag').value);
      if (!res.length) { box.innerHTML = '<p class="muted">No notes match.</p>'; return; }
      box.innerHTML = res.map((n) =>
        '<div class="item"><b>' + esc(n.title) + '</b> <span class="muted small">' + esc((n.tags || []).map((t) => '#' + t).join(' ')) + ' - ' + esc(String(n.body).slice(0, 90)) + '</span>' +
        '<span class="grow"></span><button class="ghost" data-editbtn="' + esc(n.id) + '">Edit</button>' +
        '<button class="ghost" data-del="' + esc(n.id) + '">Delete</button></div>').join('');
      bindNoteActions(box);
    }
    function bindNoteActions(box) {
      box.querySelectorAll('[data-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = Number(b.dataset.del);
          const n = (await listNotes()).find((x) => String(x.id) === String(id));
          if (n && window.confirm('Delete the note "' + n.title + '"?')) { await api.removeNote(id); await render(el); }
        });
      });
      box.querySelectorAll('[data-editbtn]').forEach((b) => {
        b.addEventListener('click', () => { el.__editing = b.dataset.editbtn; render(el); });
      });
      box.querySelectorAll('[data-save]').forEach((b) => {
        b.addEventListener('click', async () => {
          const id = Number(b.dataset.save);
          const titleEl = box.querySelector('[data-edit="' + id + '"][data-x-edit="title"]');
          const bodyEl = box.querySelector('[data-edit="' + id + '"][data-x-edit="body"]');
          const r = await api.updateNote(id, { title: titleEl.value, body: bodyEl.value, tags: '' });
          el.__editing = '';
          q('[data-x="notice"]').textContent = r.ok ? 'Note updated.' : r.error;
          await render(el);
        });
      });
    }

    function renderAi(data) {
      const clusters = (data.clusters || []).map((c) => '<li><b>' + esc(c.label) + '</b>: ' + esc((c.noteIds || []).join(', ')) + '</li>').join('');
      q('[data-x="aiout"]').innerHTML =
        '<p><b>' + esc(data.answer || data.summary || '') + '</b></p>' +
        (clusters ? '<p><b>Clusters:</b></p><ul>' + clusters + '</ul>' : '') +
        '<p class="muted small">' + CAPTION + '</p>';
    }

    q('[data-x="add"]').addEventListener('click', async () => {
      const r = await api.addNote({ title: q('title').value, tags: q('tags').value, body: q('body').value });
      q('[data-x="notice"]').textContent = r.ok ? 'Note added.' : r.error;
      if (r.ok) { q('title').value = ''; q('tags').value = ''; q('body').value = ''; }
      await render(el);
    });
    q('[data-x="exp"]').addEventListener('click', async () => {
      const r = await api.exportNotes();
      q('[data-x="notice"]').textContent = r.ok ? 'Exported ' + r.count + ' notes to ' + r.file + '.' : r.error;
    });
    q('[data-x="search"]').addEventListener('input', () => renderNotes());
    q('[data-x="tag"]').addEventListener('change', () => renderNotes());
    q('[data-x="ask"]').addEventListener('click', async () => {
      const r = await api.generateAnswers(q('q').value, {});
      if (r.ok) renderAi(r.data);
      else q('[data-x="aiout"]').innerHTML = '<p class="muted small">' + esc(r.error || 'Answers failed.') + '</p>';
    });
    q('[data-x="askmock"]').addEventListener('click', async () => {
      const r = await api.generateAnswers(q('q').value, { mock: true });
      if (r.ok) renderAi(r.data);
      else q('[data-x="aiout"]').innerHTML = '<p class="muted small">' + esc(r.error || 'Answers failed.') + '</p>';
    });
    bindNoteActions(q('[data-x="notes"]'));
  }

  return { listNotes, addNote, updateNote, removeNote, searchNotes, tagList, linkGraph, generateAnswers, exportNotes, render };
}