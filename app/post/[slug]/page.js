import Link from 'next/link';
import { notFound } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { CatLinks } from '@/components/PostCard';
import PostCard from '@/components/PostCard';
import { getAllPosts, getPostBySlug, relatedPosts, getCategoryCounts } from '@/lib/posts';
import { SITE } from '@/lib/config';
import { formatDate, plainText } from '@/lib/format';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const post = await getPostBySlug(params.slug);
  if (!post) return { title: 'খবর পাওয়া যায়নি' };
  const desc = post.excerpt || plainText(post.content, 160);
  return {
    title: post.title,
    description: desc,
    alternates: { canonical: `/post/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.title,
      description: desc,
      publishedTime: post.date,
      images: post.image ? [{ url: post.image }] : undefined,
    },
  };
}

export default async function PostPage({ params }) {
  const post = await getPostBySlug(params.slug);
  if (!post) notFound();

  const all = await getAllPosts();
  const related = await relatedPosts(post, 3);
  const latest = all.filter((p) => p.slug !== post.slug).slice(0, 6);
  const counts = getCategoryCounts(all);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    datePublished: post.date,
    dateModified: post.date,
    author: { '@type': 'Organization', name: SITE.name },
    publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: `${SITE.url}/uploads/logo.png` } },
    image: post.image ? [post.image] : undefined,
    mainEntityOfPage: `${SITE.url}/post/${post.slug}`,
  };

  return (
    <>
      
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="wrap">
        {/* breadcrumbs */}
        <nav className="mt-4 text-[12.5px] text-ink-mute" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-brand">
            Home
          </Link>
          <span className="mx-1.5">/</span>
          {post.categories[0] && (
            <>
              <Link href={`/category/${encodeURIComponent(post.categories[0])}`} className="hover:text-brand">
                {post.categories[0]}
              </Link>
              <span className="mx-1.5">/</span>
            </>
          )}
          <span className="text-ink-soft">{plainText(post.title, 60)}</span>
        </nav>

        <div className="mt-6 flex flex-col gap-10 lg:flex-row">
          {/* Article */}
          <article className="min-w-0 flex-1">
            <header className="border-b border-neutral-200 pb-5">
              <CatLinks categories={post.categories} className="mb-3" />
              <h1 className="font-heading text-[26px] font-extrabold leading-snug text-ink sm:text-[34px]">{post.title}</h1>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-[13px] text-ink-mute">
                <span className="flex items-center gap-1.5 capitalize">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-neutral-400">
                    <path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5z" />
                  </svg>
                  {post.author}
                </span>
                <span className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-neutral-400">
                    <path d="M7 2v2H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2h-2V2h-2v2H9V2H7zm12 8v10H5V10h14z" />
                  </svg>
                  {formatDate(post.date)}
                </span>
                <span className="flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-neutral-400">
                    <path d="M12 5c-7 0-10 7-10 7s3 7 10 7 10-7 10-7-3-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8z" />
                  </svg>
                  {post.views || 0} views
                </span>
              </div>
            </header>

            {post.image && (
              <figure className="mt-6">
                <img src={post.image} alt={post.title} className="w-full object-cover" />
              </figure>
            )}

            <div
              className="article-body mt-7 font-body"
              dangerouslySetInnerHTML={{ __html: post.content }}
            />

            {post.tags?.length > 0 && (
              <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-5">
                <span className="text-[12px] font-bold uppercase tracking-wide text-ink-mute">Tags:</span>
                {post.tags.slice(0, 8).map((t) => (
                  <Link
                    key={t}
                    href={`/search?q=${encodeURIComponent(t)}`}
                    className="rounded-sm bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink-soft transition hover:bg-brand hover:text-white"
                  >
                    #{t}
                  </Link>
                ))}
              </div>
            )}

            {/* Share */}
            <div className="mt-6 flex items-center gap-3 border-t border-neutral-200 pt-5">
              <span className="text-[12px] font-bold uppercase tracking-wide text-ink-mute">Share:</span>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SITE.url}/post/${post.slug}`)}`}
                target="_blank"
                rel="noopener"
                className="rounded-sm bg-[#3b5999] px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-90"
              >
                Facebook
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${SITE.url}/post/${post.slug}`)}`}
                target="_blank"
                rel="noopener"
                className="rounded-sm bg-[#25d366] px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-90"
              >
                WhatsApp
              </a>
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(`${SITE.url}/post/${post.slug}`)}&text=${encodeURIComponent(post.title)}`}
                target="_blank"
                rel="noopener"
                className="rounded-sm bg-[#111] px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-90"
              >
                X
              </a>
            </div>

            {/* Related */}
            {related.length > 0 && (
              <section className="mt-12">
                <div className="mb-5 border-b-2 border-brand pb-2">
                  <h2 className="font-heading text-lg font-extrabold uppercase tracking-wide text-ink">সম্পর্কিত খবর</h2>
                </div>
                <div className="grid gap-5 sm:grid-cols-3">
                  {related.map((p) => (
                    <PostCard key={p.slug} post={p} excerpt={false} />
                  ))}
                </div>
              </section>
            )}
          </article>

          <Sidebar latest={latest} counts={counts} />
        </div>
      </div>
    </>
  );
}
