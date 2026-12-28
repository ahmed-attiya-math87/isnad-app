import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

export const BOOKS = [
  ['bukhari', 'صحيح البخاري'], ['muslim', 'صحيح مسلم'], ['abudawud', 'سنن أبي داود'],
  ['tirmidhi', 'جامع الترمذي'], ['nasai', 'سنن النسائي'], ['ibnmajah', 'سنن ابن ماجه'],
  ['nawawi', 'الأربعون النووية'],
];
const SIX = BOOKS.slice(0, 6).map(b => b[0]);

export function normalize(s = '') {
  return s.replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^\u0621-\u064A0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

const VERBS = /(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا|عن|سمعت|سمع|قال حدثنا|قال أخبرنا)/;
export function extractChain(text) {
  // Work on diacritic-stripped text (source is fully vocalized); heuristic, labelled in UI.
  let head = normalize(text).slice(0, 700);
  const cut = head.search(/قال سمعت رسول الله|قال رسول الله|قال النبي|ان رسول الله|عن النبي|سمعت رسول الله|يقول انما|قال صلي الله/);
  if (cut > 30) head = head.slice(0, cut);
  const parts = head.split(/(?:^| )(?:حدثنا|حدثني|اخبرنا|اخبرني|انبانا|عن|سمعت|سمع) /);
  const chain = [];
  for (let p of parts) {
    let name = p.replace(/(?:^| )(?:قال|يقول)(?: .*)?$/s, '')
      .replace(/\s*رضي الله (?:عنه|عنها|عنهم|عنهما).*$/s, '')
      .replace(/^(?:انه|انها|ان|ابي|ابا) /, m => m.startsWith('اب') ? m : '')
      .replace(/\s+(?:انه|انها)$/, '').trim();
    if (name.length >= 3 && name.length <= 60 && name.split(' ').length <= 7
      && !/رسول الله|النبي|قال|سمعت|صلي الله|رضي الله/.test(name)
      && !/^(?:ه|هما|هم|ها|ابي|ابيه|ابوه|اباها|امها|جده|عمه)$/.test(name)
      && chain[chain.length - 1] !== name) chain.push(name);
    if (chain.length >= 12) break;
  }
  return chain;
}

let cache = globalThis.__isnadCache;
export function load() {
  if (cache) return cache;
  const hadiths = [], byKey = new Map(), narrators = new Map(), tokenIndex = new Map();
  for (const [id, name] of BOOKS) {
    const raw = zlib.gunzipSync(fs.readFileSync(path.join(process.cwd(), 'data', `${id}.json.gz`))).toString('utf8');
    const data = JSON.parse(raw);
    for (const [n, text, grades, refBook] of data.hadiths) {
      const h = { book: id, bookName: name, n, text, grades: grades || [], refBook, norm: normalize(text), chain: id === 'nawawi' ? [] : extractChain(text) };
      h.key = `${id}:${n}`;
      hadiths.push(h); byKey.set(h.key, h);
      if (SIX.includes(id)) {
        const toks = new Set(h.norm.split(' ').filter(w => w.length > 3));
        h.toks = toks;
        for (const t of toks) { if (!tokenIndex.has(t)) tokenIndex.set(t, []); const a = tokenIndex.get(t); if (a.length < 400) a.push(h.key); }
        h.chain.forEach((nm, i) => {
          if (!narrators.has(nm)) narrators.set(nm, { name: nm, count: 0, books: {}, teachers: {}, students: {}, samples: [] });
          const r = narrators.get(nm); r.count++; r.books[name] = (r.books[name] || 0) + 1;
          if (r.samples.length < 8) r.samples.push(h.key);
          const teacher = h.chain[i + 1], student = h.chain[i - 1];
          if (teacher) r.teachers[teacher] = (r.teachers[teacher] || 0) + 1;
          if (student) r.students[student] = (r.students[student] || 0) + 1;
        });
      }
    }
  }
  cache = { hadiths, byKey, narrators, tokenIndex };
  globalThis.__isnadCache = cache;
  return cache;
}

export const pub = h => ({ key: h.key, book: h.book, bookName: h.bookName, n: h.n, text: h.text, grades: h.grades, refBook: h.refBook, chain: h.chain });

export function search(q, book, page = 1, per = 20) {
  const { hadiths } = load();
  const nq = normalize(q || '');
  const terms = nq.split(' ').filter(Boolean);
  let list = hadiths.filter(h => (!book || book === 'all' ? SIX.includes(h.book) : h.book === book));
  if (terms.length) list = list.filter(h => terms.every(t => h.norm.includes(t)));
  const total = list.length;
  return { total, page, pages: Math.max(1, Math.ceil(total / per)), results: list.slice((page - 1) * per, page * per).map(pub) };
}

export function similar(h, limit = 12) {
  const { byKey, tokenIndex } = load();
  const scores = new Map();
  for (const t of h.toks || []) for (const k of tokenIndex.get(t) || []) if (k !== h.key) scores.set(k, (scores.get(k) || 0) + 1);
  const out = [];
  for (const [k, shared] of scores) {
    const o = byKey.get(k); if (!o?.toks) continue;
    const jac = shared / (h.toks.size + o.toks.size - shared);
    if (jac > 0.12) out.push({ ...pub(o), score: Math.round(jac * 100) });
  }
  out.sort((a, b) => b.score - a.score);
  const picked = [], seenBook = new Set();
  for (const o of out) if (!seenBook.has(o.book)) { picked.push(o); seenBook.add(o.book); }
  for (const o of out) if (picked.length < limit && !picked.includes(o)) picked.push(o);
  return picked.slice(0, limit);
}

const top = (obj, n = 12) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
export function narratorList(q = '', limit = 60) {
  const { narrators } = load(); const nq = normalize(q);
  return [...narrators.values()].filter(r => r.count >= 3 && (!nq || normalize(r.name).includes(nq)))
    .sort((a, b) => b.count - a.count).slice(0, limit).map(r => ({ name: r.name, count: r.count, books: r.books }));
}
export function narratorProfile(name) {
  const { narrators, byKey } = load(); const r = narrators.get(name);
  if (!r) return null;
  return { name: r.name, count: r.count, books: r.books, teachers: top(r.teachers), students: top(r.students),
    samples: r.samples.map(k => pub(byKey.get(k))) };
}
