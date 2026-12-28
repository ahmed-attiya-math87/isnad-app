import { NextResponse } from 'next/server';
import { load, search, similar, pub, narratorList, narratorProfile, BOOKS } from '../../../lib/data';

export const runtime = 'nodejs';
export const maxDuration = 60;

export function GET(req) {
  const u = new URL(req.url), a = u.searchParams.get('action') || 'stats';
  try {
    const { hadiths, byKey, narrators } = load();
    if (a === 'stats') return NextResponse.json({
      total: hadiths.filter(h => h.book !== 'nawawi').length,
      nawawi: hadiths.filter(h => h.book === 'nawawi').length,
      narrators: [...narrators.values()].filter(r => r.count >= 3).length,
      books: BOOKS.map(([id, name]) => ({ id, name, count: hadiths.filter(h => h.book === id).length })),
    });
    if (a === 'search') return NextResponse.json(search(u.searchParams.get('q'), u.searchParams.get('book'), +(u.searchParams.get('page') || 1)));
    if (a === 'nawawi') return NextResponse.json({ results: hadiths.filter(h => h.book === 'nawawi').map(pub) });
    if (a === 'hadith') {
      const h = byKey.get(u.searchParams.get('key'));
      if (!h) return NextResponse.json({ error: 'غير موجود' }, { status: 404 });
      return NextResponse.json({ hadith: pub(h), routes: similar(h) });
    }
    if (a === 'narrators') return NextResponse.json({ results: narratorList(u.searchParams.get('q') || '') });
    if (a === 'narrator') {
      const p = narratorProfile(u.searchParams.get('name'));
      return p ? NextResponse.json(p) : NextResponse.json({ error: 'غير موجود' }, { status: 404 });
    }
    return NextResponse.json({ error: 'action غير معروف' }, { status: 400 });
  } catch (e) { return NextResponse.json({ error: String(e.message || e) }, { status: 500 }); }
}
