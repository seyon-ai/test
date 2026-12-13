'use client';

import Link from 'next/link';
import { useEffect, useState, useCallback } from 'react';
import { CatLinks, Meta } from './PostCard';
import { plainText } from '@/lib/format';

/**
 * Banner-list slider (mirrors the FreeNews .main-banner / .slide markup):
 * big image, gradient overlay, category pills + headline.
 */
export default function HeroSlider({ slides = [] }) {
  const [active, setActive] = useState(0);

  const next = useCallback(() => setActive((i) => (i + 1) % Math.max(slides.length, 1)), [slides.length]);
  const prev = () => setActive((i) => (i - 1 + slides.length) % Math.max(slides.length, 1));

  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(next, 6500);
    return () => clearInterval(t);
  }, [next, slides.length]);

  if (!slides.length) return null;

  return (
    <div className="relative">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink sm:aspect-[16/8]">
        {slides.map((s, i) => (
          <Link
            key={s.slug}
            href={`/post/${s.slug}`}
            className={`absolute inset-0 transition-opacity duration-700 ${i === active ? 'z-10 opacity-100' : 'opacity-0'}`}
            aria-hidden={i !== active}
          >
            {s.image ? (
              <img src={s.image} alt={s.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-neutral-800 to-neutral-600" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-8">
              <CatLinks categories={s.categories} />
              <h2 className="mt-1 font-heading text-lg font-bold leading-snug text-white sm:text-2xl lg:text-3xl">
                {s.title}
              </h2>
              <p className="mt-2 hidden max-w-3xl text-sm leading-relaxed text-neutral-200 sm:line-clamp-2">
                {s.excerpt || plainText(s.content, 180)}
              </p>
              <div className="mt-2 flex items-center gap-2 text-[12px] text-neutral-300">
                <time>{new Date(s.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</time>
              </div>
            </div>
          </Link>
        ))}

        {/* Arrows */}
        {slides.length > 1 && (
          <>
            <button
              onClick={prev}
              aria-label="Previous"
              className="absolute left-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-brand sm:flex"
            >
              ‹
            </button>
            <button
              onClick={next}
              aria-label="Next"
              className="absolute right-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur transition hover:bg-brand sm:flex"
            >
              ›
            </button>
          </>
        )}
      </div>

      {/* Dots */}
      {slides.length > 1 && (
        <div className="absolute bottom-2 right-3 z-20 flex gap-1.5">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-2 rounded-full transition-all ${i === active ? 'w-5 bg-brand' : 'w-2 bg-white/70 hover:bg-white'}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
