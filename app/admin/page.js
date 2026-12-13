import AdminApp from '@/components/AdminApp';

export const metadata = {
  title: 'Newsroom',
  robots: { index: false, follow: false, nocache: true },
};

// Never cache the admin shell; never leak it via referrers.
export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default function AdminPage() {
  return (
    <>
      <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
      <meta name="referrer" content="no-referrer" />
      <AdminApp />
    </>
  );
}
