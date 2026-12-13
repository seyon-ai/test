import Link from 'next/link';
import { PAGE_LINKS, SITE } from '@/lib/config';

/**
 * Footer — now the ONLY place page links live (Home, Blog, About Us,
 * Terms, Privacy, Disclaimer, Contact), plus sections and contact info.
 */
export default function Footer({ settings = SITE }) {
  return (
    <footer id="colophon" className="site-footer mt-10 border-t-4 border-brand bg-[#161616] text-neutral-300">
      <div className="wrap grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:py-12">
        {/* About */}
        <div>
          <div className="mb-4 flex items-center gap-3">
            <img src="/uploads/logo.png" alt="Gram Bangla" className="h-12 w-auto rounded-sm bg-white p-1" />
            <span className="font-heading text-lg font-extrabold uppercase tracking-wide text-white">Gram Bangla</span>
          </div>
          <p className="text-[13.5px] leading-relaxed text-neutral-400">
            Gram Bangla is a news &amp; cultural website. We publish daily news of West Bengal alongside rural folk
            cultures, folk art and traditional art &amp; culture.
          </p>
          <p className="mt-3 text-[12.5px] text-neutral-500">{settings.address}</p>
        </div>

        {/* Pages — moved here from the top navbar */}
        <div>
          <h3 className="relative mb-6 inline-block font-heading text-[15px] font-bold uppercase tracking-wide text-white after:absolute after:-bottom-2.5 after:left-0 after:h-[2px] after:w-[105%] after:bg-gradient-to-r after:from-brand after:to-transparent">
            Pages
          </h3>
          <ul className="space-y-2 text-[13.5px]">
            {PAGE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-neutral-400 transition hover:text-brand-light">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Sections */}
        <div>
          <h3 className="relative mb-6 inline-block font-heading text-[15px] font-bold uppercase tracking-wide text-white after:absolute after:-bottom-2.5 after:left-0 after:h-[2px] after:w-[105%] after:bg-gradient-to-r after:from-brand after:to-transparent">
            Sections
          </h3>
          <ul className="grid grid-cols-2 gap-2 text-[13.5px]">
            {['জেলা', 'রাজ্য', 'দেশ', 'খেলা', 'বিনোদন', 'ভাইরাল', 'শিক্ষা', 'স্বাস্থ্য', 'বিবিধ'].map((c) => (
              <li key={c}>
                <Link href={`/category/${encodeURIComponent(c)}`} className="text-neutral-400 transition hover:text-brand-light">
                  {c}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Contact */}
        <div>
          <h3 className="relative mb-6 inline-block font-heading text-[15px] font-bold uppercase tracking-wide text-white after:absolute after:-bottom-2.5 after:left-0 after:h-[2px] after:w-[105%] after:bg-gradient-to-r after:from-brand after:to-transparent">
            Contact
          </h3>
          <ul className="space-y-2 text-[13.5px] text-neutral-400">
            <li>
              <span className="text-neutral-500">Email: </span>
              <a href={`mailto:${settings.email}`} className="break-all hover:text-brand-light">
                {settings.email}
              </a>
            </li>
            <li>
              <span className="text-neutral-500">Publisher: </span>
              {SITE.publisher}
            </li>
          </ul>
          <div className="mt-5 flex gap-2">
            {Object.entries(settings.social).map(([k, url]) => (
              <a
                key={k}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-sm bg-white/10 text-[11px] font-bold uppercase text-white transition hover:bg-brand"
                aria-label={k}
              >
                {k[0]}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10 bg-black/40">
        <div className="wrap flex flex-col items-center justify-between gap-2 py-4 text-center text-[12.5px] text-neutral-500 sm:flex-row sm:text-left">
          <div>
            © {new Date().getFullYear()}{' '}
            <a href="https://grambangla.in" className="text-neutral-300 hover:text-white" target="_blank" rel="noopener">
              Gram Bangla
            </a>{' '}
            — All rights reserved.
          </div>
          <div className="flex gap-4">
            <Link href="/privacy-policy" className="hover:text-brand-light">
              Privacy Policy
            </Link>
            <Link href="/terms-conditions" className="hover:text-brand-light">
              Terms
            </Link>
            <Link href="/disclaimer" className="hover:text-brand-light">
              Disclaimer
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
