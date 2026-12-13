import Link from 'next/link';
import HeroSlider from '@/components/HeroSlider';
import PostCard, { CatLinks, Meta, PostRow, PostTextRow } from '@/components/PostCard';
import Sidebar from '@/components/Sidebar';
import { getAllPosts, getCategoryCounts } from '@/lib/posts';
import { CATEGORIES } from '@/lib/config';
import { formatDate, plainText, toBn } from '@/lib/format';

export const revalidate = 60;

const PAGE_SIZE = 12;

export default async function HomePage({ searchParams }) {
  const all = await getAllPosts();
  const page = Math.max(1, parseInt(searchParams?.page || '1', 10) || 1);

  const slides = all.slice(0, 5);
  const flash = all.slice(0, 8).map((p) => ({ slug: p.slug, title: p.title }));
  const lead = all[5]; // left highlighted
  const sideList = all.slice(6, 10); // right column list
  const gridPosts = all.slice(10, 10 + PAGE_SIZE);
  const counts = getCategoryCounts(all);
  const latestSide = all.slice(0, 6);

  // Most-read block (by views field; falls back to recent)
  const popular = [...all].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 5);

  const totalPages = Math.min(150, Math.ceil((all.length - 10) / PAGE_SIZE));

  return (
    <>
      

      <div className="wrap">
        {/* ===== HERO BAND: highlighted | slider | list ===== */}
        <section className="mt-6 grid gap-4 lg:grid-cols-12">
          {/* Left highlighted article */}
          {lead && (
            <Link href={`/post/${lead.slug}`} className="group relative block overflow-hidden lg:col-span-3">
              <div className="card-img relative aspect-[16/11] w-full bg-ink sm:aspect-[4/3] lg:h-full lg:aspect-auto lg:min-h-[420px]">
                {lead.image ? (
                  <img src={lead.image} alt={lead.title} />
                ) : (
                  <div className="h-full w-full bg-neutral-800" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <CatLinks categories={lead.categories} />
                  <h3 className="mt-1 font-heading text-[16px] font-bold leading-snug text-white">{lead.title}</h3>
                  <p className="mt-2 hidden text-[12.5px] leading-snug text-neutral-300 sm:line-clamp-2">
                    {lead.excerpt || plainText(lead.content, 110)}
                  </p>
                </div>
              </div>
            </Link>
          )}

          {/* Center slider */}
          <div className="lg:col-span-6">
            <HeroSlider slides={slides} />
          </div>

          {/* Right list */}
          <div className="border border-neutral-200 bg-white lg:col-span-3">
            <div className="bg-ink px-3 py-2 font-heading text-[14px] font-bold uppercase tracking-wide text-white">
              আলোচিত খবর
            </div>
            <ul className="divide-y divide-dashed divide-neutral-200 px-3">
              {sideList.map((p) => (
                <PostTextRow key={p.slug} post={p} index={<span className="text-[12px]">●</span>} />
              ))}
            </ul>
          </div>
        </section>

        {/* ===== MAIN: posts + sidebar ===== */}
        <div className="mt-10 flex flex-col gap-10 lg:flex-row">
          <div className="min-w-0 flex-1">
            {/* section heading */}
            <div className="mb-6 flex items-center justify-between border-b-2 border-brand pb-2">
              <h2 className="font-heading text-xl font-extrabold uppercase tracking-wide text-ink">
                সর্বশেষ <span className="text-brand">খবর</span>
              </h2>
              <Link href="/blog" className="text-[12.5px] font-bold uppercase tracking-wide text-brand hover:underline">
                সব খবর →
              </Link>
            </div>

            {/* Latest strip: 4 highlighted horizontal cards */}
            {page === 1 && (
              <div className="mb-8 grid gap-4 sm:grid-cols-2">
                {all.slice(10, 12).map((p) => (
                  <Link key={p.slug} href={`/post/${p.slug}`} className="group flex gap-3 border border-neutral-200 bg-white p-3">
                    {p.image && (
                      <div className="card-img h-[92px] w-[120px] shrink-0">
                        <img src={p.image} alt={p.title} loading="lazy" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <CatLinks categories={p.categories.slice(0, 1)} />
                      <h3 className="line-clamp-3 font-heading text-[14.5px] font-bold leading-snug group-hover:text-brand">
                        {p.title}
                      </h3>
                      <div className="mt-1 text-[11.5px] text-ink-mute">{formatDate(p.date)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {/* Grid */}
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {(page === 1 ? gridPosts.slice(0, PAGE_SIZE) : all.slice(10 + (page - 1) * PAGE_SIZE, 10 + page * PAGE_SIZE)).map((p) => (
                <PostCard key={p.slug} post={p} />
              ))}
            </div>

            {/* Pagination */}
            <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
              {page > 1 && (
                <Link
                  href={`/?page=${page - 1}`}
                  className="border border-neutral-200 px-4 py-2 text-[12.5px] font-bold uppercase tracking-wide text-brand transition hover:bg-paper"
                >
                  ← Previous
                </Link>
              )}
              <span className="px-3 text-[13px] font-semibold text-ink-soft">
                Page {toBn(page)} of {toBn(totalPages)}
              </span>
              {page < totalPages && (
                <Link
                  href={`/?page=${page + 1}`}
                  className="border border-neutral-200 px-4 py-2 text-[12.5px] font-bold uppercase tracking-wide text-brand transition hover:bg-paper"
                >
                  Next →
                </Link>
              )}
            </nav>
          </div>

          <Sidebar latest={latestSide} counts={counts} />
        </div>

        {/* ===== CATEGORY RAILS ===== */}
        <div className="mt-14 space-y-10 pb-4">
          {CATEGORIES.slice(0, 4).map((cat) => {
            const posts = all.filter((p) => p.categories.includes(cat.slug)).slice(0, 4);
            if (!posts.length) return null;
            return (
              <section key={cat.slug}>
                <div className="mb-5 flex items-center justify-between border-b border-neutral-200 pb-2">
                  <h2 className="relative inline-block font-heading text-lg font-extrabold uppercase tracking-wide text-ink after:absolute after:-bottom-2 after:left-0 after:h-[3px] after:w-[105%] after:bg-gradient-to-r after:from-brand after:to-transparent">
                    {cat.name}
                  </h2>
                  <Link
                    href={`/category/${encodeURIComponent(cat.slug)}`}
                    className="text-[12px] font-bold uppercase text-brand hover:underline"
                  >
                    আরও →
                  </Link>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {posts.map((p) => (
                    <PostCard key={p.slug} post={p} excerpt={false} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
