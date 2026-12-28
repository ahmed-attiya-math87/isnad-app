'use client';
import { useEffect, useMemo, useState } from 'react';
import InstallApp from './InstallApp';

const api = async params => { const r = await fetch('/api/isnad?' + new URLSearchParams(params)); if (!r.ok) throw new Error('خطأ في التحميل'); return r.json(); };
const BOOKS = [['all','الكتب الستة'],['bukhari','صحيح البخاري'],['muslim','صحيح مسلم'],['abudawud','سنن أبي داود'],['tirmidhi','جامع الترمذي'],['nasai','سنن النسائي'],['ibnmajah','سنن ابن ماجه']];
const num = n => (n ?? 0).toLocaleString('ar-EG');

/* الشبكة المركزية: النبي ﷺ في القلب، الصحابة حوله، ثم طبقات الرواة للخارج.
   مدار الإسناد = الراوي الأكثر تكرارًا في الطرق، يُبرز بالذهب. */
function Graph({ hadith, routes, onNarrator }) {
  const [mode, setMode] = useState('tree');
  const { nodes, edges, madar } = useMemo(() => {
    const chains = [hadith, ...routes.slice(0, 7)].map(h => h.chain || []).filter(c => c.length);
    const freq = {}; chains.flat().forEach(n => freq[n] = (freq[n] || 0) + 1);
    const madar = Object.entries(freq).sort((a, b) => b[1] - a[1])[0]?.[0];
    // العمق من جهة الصحابي: آخر السلسلة = الأقرب للنبي ﷺ
    const depth = {};
    chains.forEach(c => c.forEach((n, i) => { const d = c.length - i; depth[n] = Math.min(depth[n] ?? 99, d); }));
    const names = [...new Set(chains.flat())].slice(0, 34);
    const byDepth = {}; names.forEach(n => (byDepth[depth[n]] ||= []).push(n));
    const maxD = Math.max(1, ...Object.keys(byDepth).map(Number));
    const CX = 460, CY = 300, pos = {};
    Object.entries(byDepth).forEach(([d, arr]) => {
      const r = 78 + ((+d - 1) / Math.max(1, maxD - 1 || 1)) * 205;
      arr.forEach((n, i) => {
        const a = (i / arr.length) * Math.PI * 2 + (+d) * 0.55;
        pos[n] = { x: CX + Math.cos(a) * r * 1.32, y: CY + Math.sin(a) * r * 0.92 };
      });
    });
    const es = [], seen = new Set();
    chains.forEach(c => { for (let i = 0; i < c.length - 1; i++) {
      const k = c[i] + '|' + c[i + 1];
      if (pos[c[i]] && pos[c[i + 1]] && !seen.has(k)) { seen.add(k); es.push([c[i], c[i + 1]]); }
    }});
    // وصل الصحابة (آخر كل سلسلة) بالمركز
    chains.forEach(c => { const last = c[c.length - 1]; if (pos[last]) es.push([last, '__center__']); });
    return { nodes: names.map(n => ({ name: n, ...pos[n], madar: n === madar, freq: freq[n] })), edges: es, madar };
  }, [hadith, routes]);

  if (!nodes.length) return <p className="muted">لم يُستخرج سند واضح من نص هذا الحديث.</p>;
  const byName = Object.fromEntries(nodes.map(n => [n.name, n]));
  const CENTER = { x: 460, y: 300 };
  return <div className="graphCard">
    <div className="graphHead">
      <div className="seg">
        <button className={mode === 'tree' ? 'on' : ''} onClick={() => setMode('tree')}>🌳 شجرة</button>
        <button className={mode === 'net' ? 'on' : ''} onClick={() => setMode('net')}>شبكة</button>
        <button className={mode === 'chain' ? 'on' : ''} onClick={() => setMode('chain')}>سلسلة</button>
      </div>
      {madar && <span className="madarTag">مدار الإسناد: <b>{madar}</b></span>}
    </div>
    {mode === 'tree' ? <Tree hadith={hadith} routes={routes} onNarrator={onNarrator} madar={madar} />
    : mode === 'net' ? <div className="graphWrap"><svg viewBox="0 0 920 600" className="graph" role="img" aria-label="شبكة الأسانيد">
      {edges.map(([a, b], i) => { const A = byName[a], B = b === '__center__' ? CENTER : byName[b];
        return A && B ? <line key={i} x1={A.x} y1={A.y} x2={B.x} y2={B.y} className={b === '__center__' ? 'edge center' : 'edge'} /> : null; })}
      <g className="centerNode"><circle cx={CENTER.x} cy={CENTER.y} r="34" />
        <text x={CENTER.x} y={CENTER.y + 2} textAnchor="middle" className="centerTxt">النبي</text>
        <text x={CENTER.x} y={CENTER.y + 20} textAnchor="middle" className="centerTxt">ﷺ</text></g>
      {nodes.map(n => <g key={n.name} onClick={() => onNarrator(n.name)} className={'node' + (n.madar ? ' madar' : '')}>
        <circle cx={n.x} cy={n.y} r={n.madar ? 20 : 13 + Math.min(6, n.freq)} />
        <text x={n.x} y={n.y - (n.madar ? 27 : 21)} textAnchor="middle">{n.name.length > 24 ? n.name.slice(0, 24) + '…' : n.name}</text>
      </g>)}
    </svg></div>
    : <ol className="chainList">{[...(hadith.chain || [])].reverse().map((n, i) =>
        <li key={i}><button className="chainStep" onClick={() => onNarrator(n)}>{n}{n === madar && <em>مدار الإسناد</em>}</button></li>)}
        <li><span className="chainStep prophet">النبي ﷺ</span></li></ol>}
    <p className="muted small">اضغط أي راوٍ لعرض ورقته. الاستخراج آلي من نص السند وقد يحتاج مراجعة.</p>
  </div>;
}


/* شجرة الأسانيد بفروعها: النبي ﷺ في الأعلى، وكل طريق فرع يتفرع منه الرواة طبقة بعد طبقة */
function Tree({ hadith, routes, onNarrator, madar }) {
  const { nodes, links, width, height } = useMemo(() => {
    const chains = [hadith, ...routes.slice(0, 9)].map(h => [...(h.chain || [])].reverse()).filter(c => c.length);
    const root = { name: 'النبي ﷺ', children: new Map(), depth: 0 };
    chains.forEach(c => { let cur = root; c.forEach(n => {
      if (!cur.children.has(n)) cur.children.set(n, { name: n, children: new Map(), depth: cur.depth + 1 });
      cur = cur.children.get(n);
    });});
    const DX = 168, DY = 96; let leaf = 0; const nodes = [], links = [];
    const walk = (node, parent) => {
      const kids = [...node.children.values()];
      let x;
      if (!kids.length) { x = leaf++ * DX + DX / 2; }
      else { const xs = kids.map(k => walk(k, node)); x = (xs[0] + xs[xs.length - 1]) / 2; }
      const me = { name: node.name, x, y: 52 + node.depth * DY, depth: node.depth };
      nodes.push(me);
      if (parent) links.push({ from: parent, to: me });
      node._me = me;
      return x;
    };
    // روابط تحتاج إحداثيات الأب بعد حساب الأبناء: إعادة بناء من الشجرة
    walk(root, null);
    links.length = 0;
    const relink = node => { node.children.forEach(k => { links.push({ from: node._me, to: k._me }); relink(k); }); };
    relink(root);
    const width = Math.max(760, leaf * DX + 30);
    const height = 52 + (Math.max(...nodes.map(n => n.depth)) + 1) * DY;
    return { nodes, links, width, height };
  }, [hadith, routes]);
  if (!nodes.length) return null;
  return <div className="graphWrap treeWrap"><svg viewBox={`0 0 ${width} ${height}`} className="graph tree" style={{ minWidth: Math.min(width, 1100) }} role="img" aria-label="شجرة أسانيد الحديث بفروعها">
    {links.map((l, i) => <path key={i} className="branch"
      d={`M ${l.from.x} ${l.from.y + 20} C ${l.from.x} ${l.from.y + 58}, ${l.to.x} ${l.to.y - 58}, ${l.to.x} ${l.to.y - 20}`} />)}
    {nodes.map((n, i) => n.depth === 0
      ? <g key={i} className="centerNode"><circle cx={n.x} cy={n.y} r="34" />
          <text x={n.x} y={n.y + 2} textAnchor="middle" className="centerTxt">النبي</text>
          <text x={n.x} y={n.y + 20} textAnchor="middle" className="centerTxt">ﷺ</text></g>
      : <g key={i} onClick={() => onNarrator(n.name)} className={'node treeNode' + (n.name === madar ? ' madar' : '')}>
          <circle cx={n.x} cy={n.y} r={n.name === madar ? 17 : 12} />
          <text x={n.x} y={n.y + 34} textAnchor="middle">{n.name.length > 26 ? n.name.slice(0, 26) + '…' : n.name}</text>
          {n.name === madar && <text x={n.x} y={n.y + 50} textAnchor="middle" className="madarLbl">مدار الإسناد</text>}
        </g>)}
  </svg></div>;
}

function Diff({ a, b }) {
  const B = new Set(b.split(/\s+/));
  return <p className="hadithText">{a.split(/\s+/).map((w, i) => <span key={i} className={B.has(w) ? '' : 'diff'}>{w} </span>)}</p>;
}

function Meta({ h }) {
  return <div className="meta"><span className="badge">{h.bookName}</span><span>رقم {num(h.n)}</span>
    {h.grades?.map((g, i) => <span key={i} className="grade">{g.grade} — {g.name}</span>)}</div>;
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
  const [sheet, setSheet] = useState(null); // ورقة الراوي
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');

  const run = async fn => { setBusy(true); setErr(''); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };
  const doSearch = (p = 1, b = book) => run(async () => { setPage(p); setRes(await api({ action: 'search', q, book: b, page: p })); });
  const open = h => run(async () => { const d = await api({ action: 'hadith', key: h.key }); setSel(d.hadith); setRoutes(d.routes); setCompare([]); setSheet(null); setTab('detail'); window.scrollTo(0, 0); });
  const openNarrator = name => run(async () => setSheet(await api({ action: 'narrator', name })));

  useEffect(() => { api({ action: 'stats' }).then(setStats).catch(() => {}); doSearch(1); }, []); // eslint-disable-line
  useEffect(() => { if (tab === 'nawawi' && !nawawi.length) run(async () => setNawawi((await api({ action: 'nawawi' })).results)); }, [tab]); // eslint-disable-line
  useEffect(() => { if (tab === 'narrators' && !narrators.length) run(async () => setNarrators((await api({ action: 'narrators', q: '' })).results)); }, [tab]); // eslint-disable-line

  const toggleCompare = h => setCompare(c => c.find(x => x.key === h.key) ? c.filter(x => x.key !== h.key) : [...c.slice(-1), h]);
  const TABS = [['search','البحث'],['nawawi','الأربعون النووية'],['narrators','علم الرجال'],['sources','المصادر']];

  return <main>
    <header className="hero">
      <div className="ornament">۞</div>
      <h1>شبكة الأسانيد</h1>
      <p className="sub">الكتب الستة والأربعون النووية</p>
      <p className="tag">بحثٌ بلفظ الحديث، وشبكة بصرية لطرقه، وورقة لكل راوٍ، ومقارنة بين الروايات — بمصادرها.</p>
      {stats && <div className="stats">
        <span><b>{num(stats.total)}</b> حديث</span>
        <span><b>{num(stats.narrators)}</b> راوٍ</span>
        <span><b>{num(stats.nawawi)}</b> في الأربعين</span>
      </div>}
      <div style={{ marginTop: 16 }}><InstallApp appName="شبكة الأسانيد" /></div>
    </header>

    <nav className="tabs">{TABS.map(([id, label]) =>
      <button key={id} className={tab === id || (id === 'search' && tab === 'detail') ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
    </nav>
    {err && <p className="err">{err}</p>}{busy && <p className="muted center">جارٍ التحميل…</p>}

    {tab === 'search' && <section>
      <form className="searchbar" onSubmit={e => { e.preventDefault(); doSearch(1); }}>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="ابحث بلفظ الحديث… مثال: من كذب عليّ متعمدًا" />
        <button className="primary">بحث</button>
      </form>
      <div className="chips">{BOOKS.map(([id, n]) =>
        <button key={id} className={'chip' + (book === id ? ' on' : '')} onClick={() => { setBook(id); doSearch(1, id); }}>{n}</button>)}</div>
      {res && <p className="muted">{num(res.total)} نتيجة — صفحة {num(res.page)} من {num(res.pages)}</p>}
      {res?.results.map(h => <article key={h.key} className="card clickable" onClick={() => open(h)}>
        <Meta h={h} /><p className="hadithText clamp">{h.text}</p>
        {h.chain?.length > 0 && <p className="chain">{h.chain.join(' ← ')}</p>}
      </article>)}
      {res && res.pages > 1 && <div className="pager">
        <button disabled={page <= 1} onClick={() => doSearch(page - 1)}>السابق</button>
        <button disabled={page >= res.pages} onClick={() => doSearch(page + 1)}>التالي</button>
      </div>}
    </section>}

    {tab === 'detail' && sel && <section>
      <button className="back" onClick={() => setTab('search')}>→ عودة للنتائج</button>
      <h2 className="secTitle">🌳 شجرة أسانيد الحديث وفروع طرقه</h2>
      <Graph hadith={sel} routes={routes} onNarrator={openNarrator} />
      <article className="card big"><Meta h={sel} />
        <p className="hadithText">{sel.text}</p>
        {sel.chain?.length > 0 && <p className="chain">السند المستخرج: {sel.chain.join(' ← ')}</p>}
      </article>
      <h2 className="secTitle">طرق وروايات مشابهة في الكتب الستة ({num(routes.length)})</h2>
      <p className="muted small">اختر روايتين للمقارنة جنبًا إلى جنب مع تظليل الألفاظ المختلفة.</p>
      {compare.length === 2 && <div className="compare">
        {compare.map((h, i) => <article key={h.key} className="card"><h3>{h.bookName} — {num(h.n)}</h3>
          <Diff a={h.text} b={compare[1 - i].text} /></article>)}
      </div>}
      {routes.map(h => <article key={h.key} className="card">
        <div className="meta"><span className="badge">{h.bookName}</span><span>رقم {num(h.n)}</span>
          <span className="grade">تشابه {num(h.score)}٪</span>
          <label className="cmp"><input type="checkbox" checked={!!compare.find(x => x.key === h.key)} onChange={() => toggleCompare(h)} /> قارن</label>
          <button className="link" onClick={() => open(h)}>افتح</button></div>
        <p className="hadithText clamp">{h.text}</p>
        {h.chain?.length > 0 && <p className="chain">{h.chain.join(' ← ')}</p>}
      </article>)}
    </section>}

    {tab === 'nawawi' && <section>
      <h2 className="secTitle">الأربعون النووية ({num(nawawi.length)} حديثًا)</h2>
      {nawawi.map(h => <article key={h.key} className="card">
        <div className="meta"><span className="badge">الحديث {num(h.n)}</span></div>
        <p className="hadithText">{h.text}</p>
      </article>)}
    </section>}

    {tab === 'narrators' && <section>
      <form className="searchbar" onSubmit={e => { e.preventDefault(); run(async () => setNarrators((await api({ action: 'narrators', q: nq })).results)); }}>
        <input value={nq} onChange={e => setNq(e.target.value)} placeholder="ابحث عن راوٍ… مثال: أبو هريرة" />
        <button className="primary">بحث</button>
      </form>
      <div className="grid">{narrators.map(r =>
        <button key={r.name} className="narrator" onClick={() => openNarrator(r.name)}>
          <b>{r.name}</b><span>{num(r.count)} رواية</span></button>)}</div>
    </section>}

    {tab === 'sources' && <section className="card big sources">
      <h2 className="secTitle">المصادر وطريقة العمل</h2>
      <ul>
        <li>نصوص الكتب الستة والأربعين النووية من مشروع <b>hadith-api</b> العام (fawazahmed0) عبر jsDelivr، مضمّنة في التطبيق — متاحة للجميع من غير حساب أو تسجيل دخول.</li>
        <li>درجات الأحاديث في السنن كما وردت في المصدر بأسماء أصحابها؛ التطبيق لا يصحّح ولا يضعّف بنفسه.</li>
        <li>أسماء الرواة والشبكة ومدار الإسناد مستخرجة آليًا من نص السند؛ قد تقع أخطاء فصل بين الأسماء، فلا يُعتمد عليها وحدها في الحكم، وراجع المصدر الأصلي.</li>
        <li>الروايات المشابهة تُكتشف بتشابه الألفاظ آليًا، وليست تخريجًا محققًا.</li>
        <li>عمل تجريبي للتقريب والبحث، ليس بديلًا عن كتب الرجال المعتمدة كتقريب التهذيب وتهذيب الكمال ولا عن مراجعة المتخصصين.</li>
      </ul>
      {stats && <table><tbody>{stats.books.map(b => <tr key={b.id}><td>{b.name}</td><td>{num(b.count)} حديث</td></tr>)}</tbody></table>}
    </section>}

    {sheet && <div className="sheetWrap" onClick={() => setSheet(null)}>
      <div className="sheet" onClick={e => e.stopPropagation()}>
        <div className="grab" />
        <button className="close" onClick={() => setSheet(null)} aria-label="إغلاق">✕</button>
        <h2>{sheet.name}</h2>
        <p className="muted">ظهر في {num(sheet.count)} سندًا مستخرجًا — {Object.entries(sheet.books).map(([b, c]) => `${b}: ${num(c)}`).join('، ')}</p>
        <div className="cols">
          <div><h3>شيوخه (روى عنهم)</h3>{sheet.teachers.map(t =>
            <button key={t.name} className="chip" onClick={() => openNarrator(t.name)}>{t.name} ({num(t.count)})</button>)}</div>
          <div><h3>تلاميذه (رووا عنه)</h3>{sheet.students.map(t =>
            <button key={t.name} className="chip" onClick={() => openNarrator(t.name)}>{t.name} ({num(t.count)})</button>)}</div>
        </div>
        <h3>نماذج من رواياته</h3>
        {sheet.samples.map(h => <div key={h.key} className="sample" onClick={() => open(h)}>
          <span className="badge">{h.bookName} {num(h.n)}</span><p className="hadithText clamp">{h.text}</p></div>)}
      </div>
    </div>}

    <footer>شبكة الأسانيد — صدقة جارية، ادعُ لمن جمعها ونشرها</footer>
  </main>;
}
