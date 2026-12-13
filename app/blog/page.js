import Link from 'next/link';
import PostCard from '@/components/PostCard';
import Sidebar from '@/components/Sidebar';
import { getAllPosts, getCategoryCounts } from '@/lib/posts';
import { toBn } from '@/lib/format';

export const revalidate = 60;
export const metadata = { title: 'Blog — সব খবর', description: 'All news from Gram Bangla, newest first.' };

const PER = 15;

export default async function BlogPage({ searchParams }) {
  const all = await getAllPosts();
  const page = Math.max(1, parseInt(searchParams?.page || '1', 10) || 1);
  const totalPages = Math.ceil(all.length / PER);
  const posts = all.slice((page - 1) * PER, page * PER);
  const counts = getCategoryCounts(all);

  return (
    <>
      
      <div className="wrap">
        <div className="mt-6 border-b-2 border-brand pb-2">
          <h1 className="font-heading text-2xl font-extrabold uppercase tracking-wide text-ink">
            Blog <span className="text-brand">/ সব খবর</span>
          </h1>
        </div>

        <div className="mt-8 flex flex-col gap-10 lg:flex-row">
          <div className="flex-1">
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {posts.map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>

            <nav className="mt-10 flex items-center justify-center gap-2">
              {page > 1 && (
                <Link href={`/blog?page=${page - 1}`} className="border border-neutral-200 px-4 py-2 text-[12.5px] font-bold uppercase text-brand hover:bg-paper">
                  ← Previous
                </Link>
              )}
              {Array.from({ length: Math.min(7, totalPages) }).map((_, i) => {
                const n = Math.max(1, page - 3) + i;
                if (n > totalPages) return null;
                return (
                  <Link
                    key={n}
                    href={`/blog?page=${n}`}
                    className={`h-9 w-9 border text-center text-[13px] font-bold leading-[34px] ${
                      n === page ? 'border-brand bg-brand text-white' : 'border-neutral-200 text-ink-soft hover:border-brand hover:text-brand'
                    }`}
                  >
                    {toBn(n)}
                  </Link>
                );
              })}
            </nav>
          </div>
          <Sidebar latest={all.slice(0, 6)} counts={counts} />
        </div>
      </div>
    </>
  );
}
