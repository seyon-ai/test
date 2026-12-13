import Link from 'next/link';
import { catColor, formatDate, plainText } from '@/lib/format';

export function CatLinks({ categories = [], linkToCategory = true, className = '' }) {
  return (
    <span className={`inline-flex flex-wrap ${className}`}>
      {categories.slice(0, 3).map((c) => {
        const label = c === 'uncategorized' ? 'Uncategorized' : c;
        const pill = (
          <span className="cat-pill" style={{ backgroundColor: catColor(c) }}>
            {label}
          </span>
        );
        return linkToCategory ? (
          <Link key={c} href={`/category/${encodeURIComponent(c)}`}>
            {pill}
          </Link>
        ) : (
          <span key={c}>{pill}</span>
        );
      })}
    </span>
  );
}

export function Meta({ post, className = '' }) {
  return (
    <div className={`flex items-center gap-2 text-[13px] text-ink-mute ${className}`}>
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current">
        <path d="M12 12a4 4 0 100-8 4 4 0 000 8zm0 2c-3.3 0-8 1.7-8 5v1h16v-1c0-3.3-4.7-5-8-5z" />
      </svg>
      <span className="capitalize">{post.author}</span>
      <span>·</span>
      <time dateTime={post.date}>{formatDate(post.date)}</time>
    </div>
  );
}

/** Main grid card (used on home + archives) — mirrors the original .post entry card */
export default function PostCard({ post, excerpt = true }) {
  return (
    <article className="entry group flex h-full flex-col border border-neutral-200 bg-white">
      {post.image ? (
        <Link href={`/post/${post.slug}`} className="card-img block aspect-[16/10] w-full" aria-hidden tabIndex={-1}>
          <img src={post.image} alt={post.title} loading="lazy" />
        </Link>
      ) : (
        <div className="flex aspect-[16/10] w-full items-center justify-center bg-paper text-4xl font-black text-neutral-300">GB</div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <CatLinks categories={post.categories} className="mb-2" />
        <h2 className="font-heading text-[17px] font-bold leading-snug text-ink">
          <Link href={`/post/${post.slug}`} className="transition hover:text-brand">
            {post.title}
          </Link>
        </h2>
        <Meta post={post} className="mt-2" />
        {excerpt && (
          <p className="mt-3 line-clamp-3 text-[14px] leading-relaxed text-ink-soft">
            {post.excerpt || plainText(post.content, 140)}
          </p>
        )}
        <div className="mt-auto pt-3">
          <Link href={`/post/${post.slug}`} className="text-[13px] font-bold uppercase tracking-wide text-brand hover:underline">
            Read More →
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Compact horizontal card (sidebar latest / related) */
export function PostRow({ post }) {
  return (
    <article className="group flex gap-3 border-b border-neutral-100 pb-3 last:border-0">
      {post.image && (
        <Link href={`/post/${post.slug}`} className="card-img block h-[74px] w-[90px] shrink-0">
          <img src={post.image} alt={post.title} loading="lazy" />
        </Link>
      )}
      <div className="min-w-0">
        <h3 className="line-clamp-3 font-heading text-[14px] font-bold leading-snug">
          <Link href={`/post/${post.slug}`} className="transition hover:text-brand">
            {post.title}
          </Link>
        </h3>
        <div className="mt-1 text-[12px] text-ink-mute">{formatDate(post.date)}</div>
      </div>
    </article>
  );
}

/** Text-only ticker row (lists like "সর্বশেষ") */
export function PostTextRow({ post, index }) {
  return (
    <li className="group flex items-start gap-3 border-b border-dashed border-neutral-200 py-3 last:border-0">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-paper text-[12px] font-bold text-brand">
        {index}
      </span>
      <Link href={`/post/${post.slug}`} className="text-[14.5px] font-semibold leading-snug text-ink transition group-hover:text-brand">
        {post.title}
      </Link>
    </li>
  );
}
