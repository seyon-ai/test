import { NextResponse } from 'next/server';

// Defense-in-depth for the newsroom route:
//  • X-Robots-Tag: noindex on both the HTML and any errors
//  • no-store so no shared cache ever holds a signed-in page
//  • no-referrer so the /admin URL never leaks to third parties
// Real authorization happens in two layers beyond this file:
//  1) UI gate — AdminApp verifies the Firebase custom claim (editor/admin)
//  2) Database — Firestore/Storage rules reject writes without the claim

export function middleware(req) {
  const res = NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/admin')) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.headers.set('Cache-Control', 'no-store, max-age=0, must-revalidate');
    res.headers.set('Referrer-Policy', 'no-referrer');
  }
  return res;
}

export const config = { matcher: ['/admin', '/admin/:path*'] };
