'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SITE } from '@/lib/config';
import { formatClock, formatDayDate } from '@/lib/format';

const SOCIAL_PATHS = {
  facebook: (
    <path d="M13.5 21v-7h2.4l.4-2.8h-2.8V9.4c0-.8.2-1.3 1.3-1.3h1.6V5.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.7v2H8v2.8h2.5v7h3z" />
  ),
  youtube: (
    <path d="M21.6 7.2c-.2-1-1-1.7-1.9-1.9C18 5 12 5 12 5s-6 0-7.7.3c-.9.2-1.7.9-1.9 1.9C2.1 8.9 2.1 12 2.1 12s0 3.1.3 4.8c.2 1 1 1.7 1.9 1.9C6 19 12 19 12 19s6 0 7.7-.3c.9-.2 1.7-.9 1.9-1.9.3-1.7.3-4.8.3-4.8s0-3.1-.3-4.8zM10 15.2V8.8L15.5 12 10 15.2z" />
  ),
  instagram: (
    <path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.2-.1 1.6-.1 4.8-.1zm0 3.9a5.9 5.9 0 100 11.8 5.9 5.9 0 000-11.8zm0 9.7a3.8 3.8 0 110-7.6 3.8 3.8 0 010 7.6zm7.4-10a1.4 1.4 0 11-2.8 0 1.4 1.4 0 012.8 0z" />
  ),
};

/**
 * Header — simplified for mobile-first:
 *  • No page links up top (Home/Blog/About… live in the footer only)
 *  • Category strip + search
 *  • Brand row (logo + Gram Bangla)
 *  • FLASH NEWS marquee directly UNDER the logo (admin-editable)
 */
export default function Header({ flash = [], settings = SITE }) {
  const [clock, setClock] = useState('');
  const [today, setToday] = useState('');
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    const tick = () => {
      setClock(formatClock(new Date()));
      setToday(formatDayDate(new Date()));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const items = flash.length ? flash : [];

  return (
    <header id="masthead" className="site-header">
      {/* ===== Category strip (red) ===== */}
      <div className="bg-brand">
        <div className="wrap flex h-11 items-center justify-between">
          <ul className="no-scrollbar flex items-center gap-1 overflow-x-auto text-[15px] font-semibold text-white">
            <li className="shrink-0">
              <Link href="/" className="rounded-sm px-2.5 py-1.5 transition hover:bg-white/15">
                Home
              </Link>
            </li>
            {[
              ['খেলা', 'খেলা'],
              ['জেলা', 'জেলা'],
              ['দেশ', 'দেশ'],
              ['বিনোদন', 'বিনোদন'],
              ['বিবিধ', 'বিবিধ'],
              ['ভাইরাল', 'ভাইরাল'],
              ['রাজ্য', 'রাজ্য'],
              ['শিক্ষা', 'শিক্ষা'],
              ['স্বাস্থ্য', 'স্বাস্থ্য'],
            ].map(([slug, label]) => (
              <li key={slug} className="shrink-0">
                <Link href={`/category/${encodeURIComponent(slug)}`} className="rounded-sm px-2.5 py-1.5 transition hover:bg-white/15">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <button
            aria-label="Search"
            onClick={() => setSearch((s) => !s)}
            className="ml-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-white" fill="none" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {search && (
          <div className="border-t border-white/20 bg-brand-dark py-3">
            <form action="/search" className="wrap flex gap-2">
              <input
                name="q"
                autoFocus
                placeholder="খবর খুঁজুন…"
                className="w-full rounded-sm px-3 py-2 text-sm text-ink outline-none"
              />
              <button className="rounded-sm bg-black/25 px-4 text-sm font-bold text-white hover:bg-black/40">Search</button>
            </form>
          </div>
        )}
      </div>

      {/* ===== Brand row ===== */}
      <div className="border-b border-neutral-200 bg-white">
        <div className="wrap flex items-center justify-between gap-4 py-3 sm:py-4">
          <Link href="/" className="flex items-center gap-3">
            <img src="/uploads/logo.png" alt="Gram Bangla" className="h-12 w-auto object-contain sm:h-16" />
            <span className="flex flex-col">
              <span className="font-heading text-xl font-extrabold uppercase tracking-[0.1em] text-ink sm:text-2xl">
                {settings.name || 'Gram Bangla'}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-brand sm:text-[12px]">
                {settings.tagline}
              </span>
            </span>
          </Link>
          <div className="hidden items-center gap-3 sm:flex">
            <div className="text-right text-[11.5px] leading-tight text-ink-mute tabular-nums">
              <div>{today}</div>
              <div className="font-semibold text-ink-soft">{clock}</div>
            </div>
            <div className="flex gap-1.5">
              {Object.entries(SOCIAL_PATHS).map(([k, p]) => (
                <a
                  key={k}
                  href={settings.social?.[k]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={k}
                  className="flex h-7 w-7 items-center justify-center rounded-sm bg-neutral-100 transition hover:bg-brand"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-ink-soft transition group-hover:fill-white">
                    {p}
                  </svg>
                </a>
              ))}
            </div>
          </div>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-neutral-300 sm:hidden"
            aria-label="Menu"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-ink" fill="none" strokeWidth="2">
              <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 6h16M4 12h16M4 18h16'} strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Mobile dropdown — categories + socials (page links are in footer only) */}
        {open && (
          <nav className="border-t border-neutral-200 bg-white sm:hidden">
            <div className="wrap py-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-mute">Sections</p>
              <div className="flex flex-wrap gap-1.5">
                {['খেলা', 'জেলা', 'দেশ', 'বিনোদন', 'বিবিধ', 'ভাইরাল', 'রাজ্য', 'শিক্ষা', 'স্বাস্থ্য', 'uncategorized'].map((c) => (
                  <Link
                    key={c}
                    href={`/category/${encodeURIComponent(c)}`}
                    onClick={() => setOpen(false)}
                    className="rounded-sm bg-paper px-3 py-1.5 text-[13px] font-semibold text-ink"
                  >
                    {c === 'uncategorized' ? 'বিবিধ' : c}
                  </Link>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-3">
                {Object.keys(SOCIAL_PATHS).map((k) => (
                  <a
                    key={k}
                    href={settings.social?.[k]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-8 w-8 items-center justify-center rounded-sm bg-neutral-100"
                    aria-label={k}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-ink-soft">
                      {SOCIAL_PATHS[k]}
                    </svg>
                  </a>
                ))}
                <span className="ml-auto text-[12px] text-ink-mute">{today}</span>
              </div>
            </div>
          </nav>
        )}
      </div>

      {/* ===== Flash news — UNDER THE LOGO (admin editable) ===== */}
      <div className="border-b-4 border-brand bg-white">
        <div className="wrap flex h-[38px] items-stretch">
          <div className="flash-header z-10 flex shrink-0 items-center px-3">
            <span className="text-[12px] font-bold uppercase tracking-wide text-white drop-shadow sm:text-[13px]">Flash News</span>
          </div>
          <div className="relative flex-1 overflow-hidden">
            {items.length > 0 ? (
              <div className="marquee-track flex h-full w-max items-center whitespace-nowrap">
                {[...items, ...items].map((item, i) => (
                  <Link
                    key={i}
                    href={item.link || (item.postSlug ? `/post/${item.postSlug}` : item.slug ? `/post/${item.slug}` : '#')}
                    className="mr-8 flex items-center gap-2 text-[13px] font-semibold text-ink hover:text-brand sm:text-[14px]"
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-brand">
                      <path d="M4 12l8-8v5h8v6h-8v5z" />
                    </svg>
                    {item.text || item.title}
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex h-full items-center px-3 text-[13px] text-ink-mute">ফ্ল্যাশ নিউজ এডিট করুন অ্যাডমিন প্যানেল থেকে…</div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
