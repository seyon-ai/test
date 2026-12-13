// Bengali formatting helpers (Bengali numerals + dates), mirroring the original site's UI.

const BN_DIGITS = { '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪', '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯' };

export function toBn(input) {
  return String(input ?? '').replace(/[0-9]/g, (d) => BN_DIGITS[d] ?? d);
}

const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const BN_DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${toBn(d.getDate())} ${BN_MONTHS[d.getMonth()]}, ${toBn(d.getFullYear())}`;
}

export function formatDayDate(d = new Date()) {
  return `${BN_DAYS[d.getDay()]}, ${toBn(d.getDate())} ${BN_MONTHS[d.getMonth()]} ${toBn(d.getFullYear())}`;
}

export function formatClock(d = new Date()) {
  const h24 = d.getHours();
  const h = h24 % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  const ampm = h24 < 12 ? 'AM' : 'PM';
  return `${toBn(h)}:${toBn(m)}:${toBn(s)} ${ampm}`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${toBn(Math.max(m, 1))} মিনিট আগে`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toBn(h)} ঘণ্টা আগে`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${toBn(d)} দিন আগে`;
  return formatDate(iso);
}

// Plain-text excerpt from HTML
export function plainText(htmlStr = '', max = 160) {
  const t = String(htmlStr)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#\d+;/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= max) return t;
  return t.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

export function slugify(input) {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/['"“”‘’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || `post-${Date.now()}`;
}

// Category palette — deterministic accent per category slug (like WP category colors).
const CAT_COLORS = {
  'জেলা': '#BA1818',
  'রাজ্য': '#c2410c',
  'দেশ': '#0f766e',
  'খেলা': '#1d4ed8',
  'বিনোদন': '#7c3aed',
  'বিবিধ': '#475569',
  'ভাইরাল': '#db2777',
  'শিক্ষা': '#b45309',
  'স্বাস্থ্য': '#15803d',
  uncategorized: '#333333',
};
export function catColor(name) {
  return CAT_COLORS[name] || '#BA1818';
}
