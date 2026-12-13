import { NextResponse } from 'next/server';
import { adminConfigured } from '@/lib/firebase-admin';
import { getAllPosts } from '@/lib/posts';

export async function GET() {
  const posts = await getAllPosts();
  return NextResponse.json({
    ok: true,
    time: new Date().toISOString(),
    firebaseAdmin: adminConfigured() ? 'configured' : 'not-configured (using bundled dataset)',
    postsAvailable: posts.length,
    newestPost: posts[0]?.date || null,
  });
}
