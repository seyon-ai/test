import { SITE } from '@/lib/config';

// Keep the newsroom out of every crawler, including Googlebot-News.
export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] },
      { userAgent: 'Googlebot', allow: '/', disallow: ['/admin', '/api/'] },
      { userAgent: 'Googlebot-News', allow: '/', disallow: ['/admin', '/api/'] },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
