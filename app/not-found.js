import Link from 'next/link';

export default function NotFound() {
  return (
    <>
      
      <div className="wrap flex flex-col items-center justify-center py-24 text-center">
        <div className="font-heading text-8xl font-black text-brand">৪০৪</div>
        <h1 className="mt-4 font-heading text-2xl font-bold text-ink">পৃষ্ঠাটি খুঁজে পাওয়া যায়নি</h1>
        <p className="mt-2 text-ink-soft">আপনি যে খবরটি খুঁজছেন সেটি সরানো হয়েছে বা কখনো ছিল না।</p>
        <Link href="/" className="mt-6 bg-brand px-6 py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-brand-dark">
          ← হোমপেজে ফিরুন
        </Link>
      </div>
    </>
  );
}
