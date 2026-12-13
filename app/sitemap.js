import { getAllPosts } from '@/lib/posts';
import { SITE } from '@/lib/config';

export default async function sitemap() {
  const posts = await getAllPosts();
  const postUrls = posts.slice(0, 500).map((p) => ({
    url: `${SITE.url}/post/${p.slug}`,
    lastModified: new Date(p.date),
    changeFrequency: 'daily',
    priority: 0.8,
  }));
  const pages = ['', '/blog', '/about', '/contact', '/privacy-policy', '/terms-conditions', '/disclaimer'].map((p) => ({
    url: `${SITE.url}${p}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: p === '' ? 1 : 0.5,
  }));
  return [...pages, ...postUrls];
}
