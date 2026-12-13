import './globals.css';
import { SITE } from '@/lib/config';
import { getFlashItems, getSiteSettings, mergeSettings } from '@/lib/site-data';
import { getFlashPosts } from '@/lib/posts';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: {
    default: `${SITE.name} — বাংলা সংবাদ`,
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name }],
  generator: 'Next.js',
  keywords: ['Bengali news', 'West Bengal', 'Gram Bangla', 'গ্রাম বাংলা', 'বাংলা খবর', 'Bankura', 'সংবাদ'],
  openGraph: {
    type: 'website',
    locale: 'bn_IN',
    siteName: SITE.name,
    title: `${SITE.name} — বাংলা সংবাদ`,
    description: SITE.description,
    images: [{ url: '/uploads/logo.png', width: 565, height: 278, alt: SITE.name }],
  },
  twitter: { card: 'summary_large_image', title: SITE.name, description: SITE.description },
  icons: { icon: '/uploads/logo.png', apple: '/uploads/logo.png' },
  robots: { index: true, follow: true },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#BA1818',
};

export const revalidate = 60;

export default async function RootLayout({ children }) {
  const [rawFlash, rawSettings] = await Promise.all([getFlashItems(), getSiteSettings()]);
  let flash = rawFlash.map((f) => ({ id: f.id, text: f.text, link: f.link || null }));
  // Fallback: no admin flash items yet → show the latest headlines so the bar is never empty.
  if (!flash.length) {
    const latestPosts = await getFlashPosts(8);
    flash = latestPosts.map((p) => ({ id: p.slug, text: p.title, link: `/post/${p.slug}` }));
  }
  const settings = mergeSettings(rawSettings);

  return (
    <html lang="bn-IN">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400;0,600;0,700;1,400&family=Heebo:wght@400;500;700;800&family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'NewsMediaOrganization',
              name: settings.name,
              url: SITE.url,
              logo: `${SITE.url}/uploads/logo.png`,
              email: settings.email,
              address: { '@type': 'PostalAddress', addressLocality: 'Sarenga, Bankura', addressRegion: 'West Bengal', postalCode: '722150', addressCountry: 'IN' },
              sameAs: [settings.social.facebook, settings.social.youtube, settings.social.instagram],
            }),
          }}
        />
      </head>
      <body>
        <div id="page" className="site flex min-h-screen flex-col">
          <Header flash={flash} settings={settings} />
          <div id="content" className="site-content flex-1">
            {children}
          </div>
          <Footer settings={settings} />
        </div>
      </body>
    </html>
  );
}
