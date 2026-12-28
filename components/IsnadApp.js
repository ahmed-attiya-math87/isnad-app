'use client';
import { useEffect, useMemo, useState } from 'react';

const api = async params => { const r = await fetch('/api/isnad?' + new URLSearchParams(params)); if (!r.ok) throw new Error('خطأ في التحميل'); return r.json(); };
const BOOKS = [['all','الكتب الستة'],['bukhari','صحيح البخاري'],['muslim','صحيح مسلم'],['abudawud','سنن أبي داود'],['tirmidhi','جامع الترمذي'],['nasai','سنن النسائي'],['ibnmajah','سنن ابن ماجه']];

function Graph({ hadith, routes, onNarrator }) {
  const { nodes, edges } = useMemo(() => {
    const chains = [hadith, ...routes.slice(0, 5)].map(h => h.chain || []).filter(c => c.length);
    const names = [...new Set(chains.flat())].slice(0, 28);
    const depth = {};
    chains.forEach(c => c.forEach((n, i) => { depth[n] = Math.min(depth[n] ?? 99, i); }));
    const byDepth = {};
    names.forEach(n => { (byDepth[depth[n]] ||= []).push(n); });
    const W = 920, H = Math.max(320, Math.max(...Object.values(byDepth).map(a => a.length), 1) * 74);
    const pos = {};
    Object.entries(byDepth).forEach(([d, arr]) => arr.forEach((n, i) => {
      pos[n] = { x: W - 90 - (+d) * ((W - 180) / Math.max(1, Math.max(...Object.keys(byDepth).map(Number)))), y: (i + 1) * H / (arr.length + 1) };
    }));
    const es = [];
    chains.forEach(c => { for (let i = 0; i < c.length - 1; i++) if (pos[c[i]] && pos[c[i + 1]]) es.push([c[i], c[i + 1]]); });
    return { nodes: names.map(n => ({ name: n, ...pos[n] })), edges: es, W, H };
  }, [hadith, routes]);
  if (!nodes.length) return <p className="muted">لم يُستخرج سند واضح من نص هذا الحديث.</p>;
  const W = 920, H = Math.max(320, ...nodes.map(n => n.y + 50));
  return <div className="graphWrap"><svg viewBox={`0 0 ${W} ${H}`} className="graph" role="img" aria-label="شبكة الأسانيد">
    {edges.map(([a, b], i) => { const A = nodes.find(n => n.name === a), B = nodes.find(n => n.name === b); return <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} className="edge" />; })}
    {nodes.map(n => <g key={n.name} onClick={() => onNarrator(n.name)} className="node">
      <circle cx={n.x} cy={n.y} r="17" /><text x={n.x} y={n.y - 24} textAnchor="middle">{n.name.length > 26 ? n.name.slice(0, 26) + '…' : n.name}</text>
    </g>)}
  </svg><p className="muted small">من اليمين: راوي الكتاب ← شيوخه حتى الصحابي. اضغط أي راوٍ لعرض ملفه. الاستخراج آلي من نص السند وقد يحتاج مراجعة.</p></div>;
}

function Diff({ a, b }) {
  const A = a.split(/\s+/), B = new Set(b.split(/\s+/));
  return <p className="hadithText">{A.map((w, i) => <span key={i} className={B.has(w) ? '' : 'diff'}>{w} </span>)}</p>;
}

export default function IsnadApp() {
  const [tab, setTab] = useState('search');
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('إنما الأعمال بالنيات'); const [book, setBook] = useState('all');
  const [res, setRes] = useState(null); const [page, setPage] = useState(1);
  const [sel, setSel] = useState(null); const [routes, setRoutes] = useState([]);
  const [compare, setCompare] = useState([]);
  const [nawawi, setNawawi] = useState([]);
  const [nq, setNq] = useState(''); const [narrators, setNarrators] = useState([]);
  const [profile, setProfile] = useState(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  const run = async fn => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };
  const doSearch = (p = 1) => run(async () => { setPage(p); setRes(await api({ action: 'search', q, book, page: p })); });
  const open = h => run(async () => { const d = await api({ action: 'hadith', key: h.key }); setSel(d.hadith); setRoutes(d.routes); setCompare([]); setTab('detail'); window.scrollTo(0, 0); });
  const openNarrator = name => run(async () => { setProfile(await api({ action: 'narrator', name })); setTab('narrators'); window.scrollTo(0, 0); });

  useEffect(() => { api({ action: 'stats' }).then(setStats).catch(() => {}); doSearch(1); }, []); // eslint-disable-line
  useEffect(() => { if (tab === 'nawawi' && !nawawi.length) run(async () => setNawawi((await api({ action: 'nawawi' })).results)); }, [tab]); // eslint-disable-line
  useEffect(() => { if (tab === 'narrators' && !narrators.length) run(async () => setNarrators((await api({ action: 'narrators', q: '' })).results)); }, [tab]); // eslint-disable-line

  const toggleCompare = h => setCompare(c => c.find(x => x.key === h.key) ? c.filter(x => x.key !== h.key) : [...c.slice(-1), h]);

  return <main>
    <header className="hero">
      <div className="logo">ﷺ</div>
      <h1>شبكة الأسانيد</h1>
      <p>الكتب الستة والأربعون النووية — بحث، أسانيد بصرية، علم الرجال، ومقارنة الروايات</p>
      {stats && <div className="stats">
        <span><b>{stats.total.toLocaleString('ar-EG')}</b> حديث</span>
        <span><b>{stats.narrators.toLocaleString('ar-EG')}</b> راوٍ مستخرج</span>
        <span><b>{stats.nawawi}</b> في الأربعين النووية</span>
      </div>}
    </header>

    <nav className="tabs">
      {[['search','🔎 البحث'],['nawawi','📿 الأربعون النووية'],['narrators','👥 علم الرجال'],['sources','📚 المصادر']].map(([id, label]) =>
        <button key={id} className={tab === id || (id === 'search' && tab === 'detail') ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
    </nav>
    {err && <p className="err">{err}</p>}{busy && <p className="muted center">جارٍ التحميل…</p>}

    {tab === 'search' && <section>
      <form className="searchbar" onSubmit={e => { e.preventDefault(); doSearch(1); }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث بلفظ الحديث… مثال: من كذب علي متعمدا" />
        <select value={book} onChange={e => setBook(e.target.value)}>{BOOKS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
        <button className="primary">بحث</button>
      </form>
      {res && <p className="muted">{res.total.toLocaleString('ar-EG')} نتيجة — صفحة {res.page} من {res.pages}</p>}
      {res?.results.map(h => <article key={h.key} className="card" onClick={() => open(h)}>
        <div className="meta"><span className="badge">{h.bookName}</span><span>رقم {h.n}</span>
        {h.grades?.map((g, i) => <span key={i} className="grade">{g.grade} — {g.name}</span>)}</div>
        <p className="hadithText clamp">{h.text}</p>
        {h.chain?.length > 0 && <p className="chain">{h.chain.join(' ← ')}</p>}
      </article>)}
      {res && res.pages > 1 && <div className="pager">
        <button disabled={page <= 1} onClick={() => doSearch(page - 1)}>السابق</button>
        <button disabled={page >= res.pages} onClick={() => doSearch(page + 1)}>التالي</button>
      </div>}
    </section>}

    {tab === 'detail' && sel && <section>
      <button onClick={() => setTab('search')}>→ عودة للنتائج</button>
      <article className="card big">
        <div className="meta"><span className="badge">{sel.bookName}</span><span>رقم {sel.n}</span>
        {sel.grades?.map((g, i) => <span key={i} className="grade">{g.grade} — {g.name}</span>)}</div>
        <p className="hadithText">{sel.text}</p>
        {sel.chain?.length > 0 && <p className="chain">السند المستخرج: {sel.chain.join(' ← ')}</p>}
      </article>
      <h2>شبكة الطرق</h2>
      <Graph hadith={sel} routes={routes} onNarrator={openNarrator} />
      <h2>طرق وروايات مشابهة في الكتب الستة ({routes.length})</h2>
      <p className="muted small">اختر روايتين للمقارنة جنبًا إلى جنب مع تظليل الألفاظ المختلفة.</p>
      {routes.map(h => <article key={h.key} className="card">
        <div className="meta"><span className="badge">{h.bookName}</span><span>رقم {h.n}</span><span className="grade">تشابه {h.score}٪</span>
          <label className="cmp"><input type="checkbox" checked={!!compare.find(x => x.key === h.key)} onChange={() => toggleCompare(h)} /> قارن</label>
          <button className="link" onClick={() => open(h)}>افتح</button></div>
        <p className="hadithText clamp">{h.text}</p>
        {h.chain?.length > 0 && <p className="chain">{h.chain.join(' ← ')}</p>}
      </article>)}
      {compare.length === 2 && <div className="compare">
        {compare.map((h, i) => <article key={h.key} className="card"><h3>{h.bookName} — {h.n}</h3>
          <Diff a={h.text} b={compare[1 - i].text} /></article>)}
      </div>}
    </section>}

    {tab === 'nawawi' && <section>
      <h2>الأربعون النووية ({nawawi.length} حديثًا)</h2>
      {nawawi.map(h => <article key={h.key} className="card">
        <div className="meta"><span className="badge">الحديث {h.n}</span></div>
        <p className="hadithText">{h.text}</p>
      </article>)}
    </section>}

    {tab === 'narrators' && <section>
      <form className="searchbar" onSubmit={e => { e.preventDefault(); run(async () => setNarrators((await api({ action: 'narrators', q: nq })).results)); }}>
        <input value={nq} onChange={e => setNq(e.target.value)} placeholder="ابحث عن راوٍ… مثال: أبو هريرة" />
        <button className="primary">بحث</button>
      </form>
      {profile && <article className="card big">
        <h2>{profile.name}</h2>
        <p className="muted">ظهر في {profile.count.toLocaleString('ar-EG')} سندًا مستخرجًا — {Object.entries(profile.books).map(([b, c]) => `${b}: ${c}`).join('، ')}</p>
        <div className="cols">
          <div><h3>شيوخه (روى عنهم)</h3>{profile.teachers.map(t => <button key={t.name} className="chip" onClick={() => openNarrator(t.name)}>{t.name} ({t.count})</button>)}</div>
          <div><h3>تلاميذه (رووا عنه)</h3>{profile.students.map(t => <button key={t.name} className="chip" onClick={() => openNarrator(t.name)}>{t.name} ({t.count})</button>)}</div>
        </div>
        <h3>نماذج من رواياته</h3>
        {profile.samples.map(h => <div key={h.key} className="sample" onClick={() => open(h)}>
          <span className="badge">{h.bookName} {h.n}</span><p className="hadithText clamp">{h.text}</p></div>)}
      </article>}
      <div className="grid">
        {narrators.map(r => <button key={r.name} className="narrator" onClick={() => openNarrator(r.name)}>
          <b>{r.name}</b><span>{r.count.toLocaleString('ar-EG')} رواية</span></button>)}
      </div>
    </section>}

    {tab === 'sources' && <section className="card big sources">
      <h2>المصادر وطريقة العمل</h2>
      <ul>
        <li>نصوص الكتب الستة والأربعين النووية من مشروع <b>hadith-api</b> العام (fawazahmed0) عبر jsDelivr، ومضمّنة في التطبيق كملفات بذرة مضغوطة — لا يحتاج التطبيق قاعدة بيانات.</li>
        <li>درجات الأحاديث في السنن كما وردت في المصدر بأسماء أصحابها، ولا يصحّح التطبيق ولا يضعّف بنفسه.</li>
        <li>أسماء الرواة والشبكة مستخرجة آليًا من نص السند؛ قد تقع أخطاء في الفصل بين الأسماء، فلا يُعتمد عليها وحدها في الحكم، وراجع المصدر الأصلي.</li>
        <li>الروايات المشابهة تُكتشف بتشابه الألفاظ آليًا، وليست تخريجًا محققًا.</li>
        <li>هذا عمل تجريبي للتقريب والبحث، وليس بديلًا عن مراجعة المتخصصين وكتب الرجال المعتمدة كتقريب التهذيب وتهذيب الكمال.</li>
      </ul>
      {stats && <table><tbody>{stats.books.map(b => <tr key={b.id}><td>{b.name}</td><td>{b.count.toLocaleString('ar-EG')} حديث</td></tr>)}</tbody></table>}
    </section>}

    <footer>شبكة الأسانيد — صدقة جارية، ادعُ لمن جمعها ونشرها</footer>
  </main>;
}
