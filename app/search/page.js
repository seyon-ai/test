import PostCard from '@/components/PostCard';
import { getAllPosts, searchPosts } from '@/lib/posts';
import { toBn } from '@/lib/format';

export const metadata = { title: 'Search', robots: { index: false } };

export default async function SearchPage({ searchParams }) {
  const q = (searchParams?.q || '').toString();
  const all = await getAllPosts();
  const results = q ? await searchPosts(q) : [];

  return (
    <>
      
      <div className="wrap">
        <div className="mt-6 border-b-2 border-brand pb-2">
          <h1 className="font-heading text-xl font-extrabold uppercase tracking-wide text-ink">
            Search: <span className="text-brand">{q || '—'}</span>
          </h1>
        </div>

        <form action="/search" className="mt-6 flex max-w-2xl gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="খবর খুঁজুন… (e.g. হাওড়া, দুর্ঘটনা)"
            className="w-full border border-neutral-300 px-4 py-3 text-sm outline-none focus:border-brand"
          />
          <button className="bg-brand px-6 text-sm font-bold uppercase text-white transition hover:bg-brand-dark">Search</button>
        </form>

        {q && (
          <p className="mt-4 text-[13.5px] text-ink-soft">
            {toBn(results.length)} টি ফলাফল পাওয়া গেছে — &ldquo;{q}&rdquo;
          </p>
        )}

        {results.length > 0 ? (
          <div className="mb-10 mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {results.slice(0, 24).map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        ) : (
          q && <p className="mb-10 mt-10 text-center text-ink-mute">কোনো খবর পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।</p>
        )}
      </div>
    </>
  );
}
