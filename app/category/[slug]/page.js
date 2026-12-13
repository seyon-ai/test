import PostCard from '@/components/PostCard';
import Sidebar from '@/components/Sidebar';
import { getAllPosts, getPostsByCategory, getCategoryCounts } from '@/lib/posts';
import { CATEGORIES } from '@/lib/config';
import { catColor, toBn } from '@/lib/format';
import Link from 'next/link';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const slug = decodeURIComponent(params.slug);
  const name = CATEGORIES.find((c) => c.slug === slug)?.name || slug;
  return { title: `${name} — সংবাদ`, description: `${name} news from Gram Bangla.` };
}

export default async function CategoryPage({ params, searchParams }) {
  const slug = decodeURIComponent(params.slug);
  const all = await getAllPosts();
  const counts = getCategoryCounts(all);
  const posts = await getPostsByCategory(slug);
  const name = CATEGORIES.find((c) => c.slug === slug)?.name || slug;

  const page = Math.max(1, parseInt(searchParams?.page || '1', 10) || 1);
  const PER = 12;
  const totalPages = Math.max(1, Math.ceil(posts.length / PER));
  const sliced = posts.slice((page - 1) * PER, page * PER);

  return (
    <>
      
      <div className="wrap">
        {/* Category banner */}
        <div className="mt-6 flex items-center justify-between p-5 text-white" style={{ backgroundColor: catColor(slug) }}>
          <div>
            <h1 className="font-heading text-2xl font-extrabold uppercase tracking-wide">{name}</h1>
            <p className="mt-1 text-[13px] opacity-80">{toBn(posts.length)} টি সংবাদ</p>
          </div>
          <div className="hidden text-5xl font-black opacity-20">{name.slice(0, 1)}</div>
        </div>

        <div className="mt-8 flex flex-col gap-10 lg:flex-row">
          <div className="flex-1">
            {sliced.length === 0 ? (
              <p className="py-16 text-center text-ink-mute">এই বিভাগে এখনো কোনো খবর নেই।</p>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {sliced.map((p) => (
                  <PostCard key={p.slug} post={p} />
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <nav className="mt-10 flex items-center justify-center gap-2">
                {page > 1 && (
                  <Link
                    href={`/category/${params.slug}?page=${page - 1}`}
                    className="border border-neutral-200 px-4 py-2 text-[12.5px] font-bold uppercase text-brand hover:bg-paper"
                  >
                    ← Previous
                  </Link>
                )}
                <span className="px-3 text-[13px] font-semibold text-ink-soft">
                  {toBn(page)} / {toBn(totalPages)}
                </span>
                {page < totalPages && (
                  <Link
                    href={`/category/${params.slug}?page=${page + 1}`}
                    className="border border-neutral-200 px-4 py-2 text-[12.5px] font-bold uppercase text-brand hover:bg-paper"
                  >
                    Next →
                  </Link>
                )}
              </nav>
            )}
          </div>
          <Sidebar latest={all.slice(0, 6)} counts={counts} />
        </div>
      </div>
    </>
  );
}
