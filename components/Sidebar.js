import Link from 'next/link';
import { PostRow } from './PostCard';
import { CATEGORIES } from '@/lib/config';
import { toBn } from '@/lib/format';

function WidgetTitle({ children }) {
  return (
    <h2 className="mb-6 bg-brand px-3 py-2 text-center font-heading text-[17px] font-bold uppercase tracking-wide text-white">
      {children}
    </h2>
  );
}

export default function Sidebar({ latest = [], categories = [], counts = {} }) {
  return (
    <aside id="secondary" className="w-full space-y-8 lg:w-[320px] lg:shrink-0">
      {/* Search widget */}
      <section className="border border-neutral-200 bg-white p-4">
        <WidgetTitle>Search</WidgetTitle>
        <form action="/search" className="flex">
          <input
            name="q"
            placeholder="খবর খুঁজুন…"
            className="w-full border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <button className="bg-brand px-4 text-sm font-bold text-white transition hover:bg-brand-dark" aria-label="Search">
            🔍
          </button>
        </form>
      </section>

      {/* Latest posts widget — matches "World News / widget-latest-posts" */}
      <section className="border border-neutral-200 bg-white p-4">
        <WidgetTitle>সর্বশেষ খবর</WidgetTitle>
        <div className="space-y-3">
          {latest.slice(0, 6).map((p) => (
            <PostRow key={p.slug} post={p} />
          ))}
        </div>
      </section>

      {/* Categories widget */}
      <section className="border border-neutral-200 bg-white p-4">
        <WidgetTitle>Categories</WidgetTitle>
        <ul className="divide-y divide-neutral-100">
          {CATEGORIES.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/category/${encodeURIComponent(c.slug)}`}
                className="flex items-center justify-between py-2.5 text-[14px] font-semibold text-ink transition hover:text-brand"
              >
                <span>{c.name}</span>
                <span className="rounded-sm bg-paper px-2 py-0.5 text-[12px] font-bold text-ink-mute">{toBn(counts[c.slug] || 0)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Ad slot placeholder (AdSense-ready) */}
      <section className="flex h-[250px] items-center justify-center border border-dashed border-neutral-300 bg-paper text-center text-[12px] uppercase tracking-widest text-neutral-400">
        Advertisement · 300×250
      </section>

      {/* Facebook / social block */}
      <section className="border border-neutral-200 bg-white p-4">
        <WidgetTitle>Follow Us</WidgetTitle>
        <div className="grid grid-cols-3 gap-2">
          {[
            ['Facebook', 'https://www.facebook.com/bankuragrambangla', 'bg-[#3b5999]'],
            ['YouTube', 'https://www.youtube.com/@GRAMBANGLAWB', 'bg-[#cd201f]'],
            ['Instagram', 'https://www.instagram.com/bankuragrambangla', 'bg-gradient-to-br from-[#d6249f] to-[#fd5949]'],
          ].map(([label, href, color]) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`${color} flex flex-col items-center justify-center rounded-sm py-3 text-[11px] font-bold uppercase tracking-wide text-white transition hover:opacity-90`}
            >
              <svg viewBox="0 0 24 24" className="mb-1 h-5 w-5 fill-white">
                <circle cx="12" cy="12" r="9" fill="rgba(255,255,255,.2)" />
              </svg>
              {label}
            </a>
          ))}
        </div>
      </section>
    </aside>
  );
}
