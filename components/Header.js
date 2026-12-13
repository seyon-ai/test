'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PAGE_LINKS, SITE } from '@/lib/config';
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

export default function Header({ flash = [] }) {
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

  const flashItems = flash.length
    ? flash
    : [
        { slug: '#', title: 'বিশেষ প্রতিবেদন — তাঁতিদের দুর্গা; সীমান্ত এলাকার একমাত্র পূজো।' },
        { slug: '#', title: 'এশিয়ান গেমসের ফাইনালে পিংলার প্রণতি।' },
        { slug: '#', title: 'ফের বুলডোজার তৃণমূল কার্যালয়ে; এবার সালকিয়ায়।' },
        { slug: '#', title: 'বড়সড় সাফল্য, ২৭৫ কেজি গাঁজা উদ্ধার বাঁকুড়া জেলা পুলিশের।' },
      ];

  return (
    <header id="masthead" className="site-header">
      {/* ===== Primary menu (dark bar) ===== */}
      <div className="hidden bg-[#111] text-white md:block">
        <div className="wrap flex h-10 items-center justify-between">
          <nav aria-label="Primary Menu">
            <ul className="flex items-center gap-5 text-[13px] font-semibold uppercase tracking-wide">
              {PAGE_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-neutral-300 transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/admin" className="text-brand-light transition hover:text-white">
                  Admin
                </Link>
              </li>
            </ul>
          </nav>
          <div className="flex items-center gap-3">
            <div className="text-[12px] text-neutral-400 tabular-nums">
              {today} <span className="mx-1 text-neutral-600">|</span> {clock}
            </div>
            <div className="flex gap-1.5">
              {Object.entries(SOCIAL_PATHS).map(([k, p]) => (
                <a
                  key={k}
                  href={SITE.social[k]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={k}
                  className="flex h-6 w-6 items-center justify-center rounded-sm bg-white/10 transition hover:bg-brand"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-white">
                    {p}
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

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
            className="ml-3 hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/90 transition hover:bg-white/15 sm:flex"
          >
            <svg viewBox="0 0 24 24" className="h-4.5 w-4.5 h-5 w-5 stroke-white" fill="none" strokeWidth="2">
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

      {/* ===== Flash news marquee ===== */}
      <div className="border-b border-neutral-200 bg-white">
        <div className="wrap flex h-[38px] items-stretch">
          <div className="flash-header z-10 flex shrink-0 items-center px-3">
            <span className="text-[13px] font-bold uppercase tracking-wide text-white drop-shadow">Flash News</span>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <div className="marquee-track flex h-full w-max items-center whitespace-nowrap">
              {[...flashItems, ...flashItems].map((item, i) => (
                <Link
                  key={i}
                  href={item.slug === '#' ? '#' : `/post/${item.slug}`}
                  className="mr-8 flex items-center gap-2 text-[14px] font-semibold text-ink hover:text-brand"
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-brand">
                    <path d="M4 12l8-8v5h8v6h-8v5z" />
                  </svg>
                  {item.title}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ===== Brand bar ===== */}
      <div className="border-b-4 border-brand bg-white">
        <div className="wrap flex items-center justify-between gap-4 py-4">
          <Link href="/" className="flex items-center gap-3">
            <img src="/uploads/logo.png" alt="Gram Bangla" className="h-14 w-auto object-contain sm:h-16" />
            <span className="hidden flex-col sm:flex">
              <span className="font-heading text-2xl font-extrabold uppercase tracking-[0.1em] text-ink">Gram Bangla</span>
              <span className="text-[12px] font-semibold uppercase tracking-wide text-brand">গ্রামের খবর, গ্রামের কথা</span>
            </span>
          </Link>
          <div className="hidden items-center gap-4 lg:flex">
            <img src="/uploads/header-banner.png" alt="Gram Bangla Digital Media" className="h-[52px] w-auto object-contain" />
          </div>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-sm border border-neutral-300 md:hidden"
            aria-label="Menu"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 stroke-ink" fill="none" strokeWidth="2">
              <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {open && (
          <nav className="border-t border-neutral-200 bg-white md:hidden">
            <div className="wrap flex flex-col gap-1 py-3 text-sm">
              {PAGE_LINKS.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded px-2 py-2 font-semibold text-ink hover:bg-paper">
                  {l.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
