import { SITE, SITE_PAGES } from '@/lib/config';
import { getAllPosts } from '@/lib/posts';
import { notFound } from 'next/navigation';

export const revalidate = 300;

// Static CMS pages: about, contact, privacy-policy, terms-conditions, disclaimer
export function generateStaticParams() {
  return Object.keys(SITE_PAGES).map((page) => ({ page }));
}

export async function generateMetadata({ params }) {
  const p = SITE_PAGES[params.page];
  if (!p) return {};
  return { title: p.title, description: `${p.title} — ${SITE.name}` };
}

export default async function StaticPage({ params }) {
  const page = SITE_PAGES[params.page];
  if (!page) notFound();
  const all = await getAllPosts();

  return (
    <>
      
      <div className="wrap">
        <div className="mx-auto max-w-[860px] py-10">
          <div className="border-b-2 border-brand pb-3">
            <h1 className="font-heading text-3xl font-extrabold text-ink">{page.title}</h1>
            {page.updated && <p className="mt-1 text-[12.5px] text-ink-mute">Last updated: {page.updated}</p>}
          </div>
          <div className="page-body mt-8 text-[15.5px] leading-relaxed text-ink-soft" dangerouslySetInnerHTML={{ __html: page.html }} />
        </div>
      </div>
    </>
  );
}
