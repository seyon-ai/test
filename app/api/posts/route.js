import { NextResponse } from 'next/server';
import { getAllPosts, getPostsByCategory } from '@/lib/posts';

export const revalidate = 30;

/**
 * Public read-only JSON API.
 * GET /api/posts?category=জেলা&limit=20&page=1
 */
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get('category');
  const limit = Math.min(parseInt(searchParams.get('limit') || '20', 10) || 20, 100);
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const source = category ? await getPostsByCategory(category) : await getAllPosts();
  const items = source.slice((page - 1) * limit, page * limit).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    date: p.date,
    excerpt: p.excerpt,
    image: p.image,
    categories: p.categories,
    tags: p.tags,
  }));

  return NextResponse.json(
    { total: source.length, page, limit, items },
    { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } }
  );
}
