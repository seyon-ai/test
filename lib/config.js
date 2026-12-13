// Site configuration — edit these values, they are used across the whole app.
export const SITE = {
  name: 'Gram Bangla',
  nameBn: 'গ্রাম বাংলা',
  tagline: 'গ্রামের খবর, গ্রামের কথা',
  description:
    'Gram Bangla is a news & cultural website publishing daily news of West Bengal alongside rural folk culture, folk art and traditional art.',
  url: process.env.NEXT_PUBLIC_SITE_URL || 'https://grambangla.example.com',
  email: 'bankuragrambangla@gmail.com',
  address: 'At – Sarenga, Post & PS – Sarenga, Dist – Bankura, West Bengal, Pin – 722150, India',
  publisher: 'Gram Bangla Digital Media',
  social: {
    facebook: 'https://www.facebook.com/bankuragrambangla',
    youtube: 'https://www.youtube.com/@GRAMBANGLAWB',
    instagram: 'https://www.instagram.com/bankuragrambangla',
  },
};

// Secondary (category) navigation — mirrors the original site's red strip.
export const CATEGORIES = [
  { slug: 'খেলা', name: 'খেলা' },
  { slug: 'জেলা', name: 'জেলা' },
  { slug: 'দেশ', name: 'দেশ' },
  { slug: 'বিনোদন', name: 'বিনোদন' },
  { slug: 'বিবিধ', name: 'বিবিধ' },
  { slug: 'ভাইরাল', name: 'ভাইরাল' },
  { slug: 'রাজ্য', name: 'রাজ্য' },
  { slug: 'শিক্ষা', name: 'শিক্ষা' },
  { slug: 'স্বাস্থ্য', name: 'স্বাস্থ্য' },
  { slug: 'uncategorized', name: 'Uncategorized' },
];

// Primary menu — mirrors the original "Home / Blog / About Us / ..." bar.
export const PAGE_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About Us' },
  { href: '/terms-conditions', label: 'Terms & Conditions' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/contact', label: 'Contact' },
];

export const SITE_PAGES = {
  about: {
    title: 'About Us',
    updated: '12 April 2019',
    html: `<p>Gram Bangla is a news &amp; cultural website. We provide and publish information on rural folk cultures, folk art, traditional art &amp; culture beside daily news of West Bengal.</p>
<p>Published by <strong>Gram Bangla Digital Media</strong>, the portal is produced from Sarenga, Bankura — covering the districts of West Bengal with a special focus on rural communities, their people and their culture.</p>
<h3>Contact</h3>
<p><strong>Email:</strong> bankuragrambangla@gmail.com<br/><strong>Address:</strong> At – Sarenga, Post &amp; PS – Sarenga, Dist – Bankura, West Bengal, Pin – 722150, India</p>`,
  },
  contact: {
    title: 'Contact',
    updated: '',
    html: `<p><strong>Our email address</strong> – bankuragrambangla@gmail.com</p>
<p><strong>Address</strong> – At – Sarenga, Post &amp; PS – Sarenga, Dist – Bankura, West Bengal, Pin – 722150, India</p>
<p>For news tips, corrections, or advertising enquiries, write to the email above. Follow us on <a href="${SITE.social.facebook}" rel="noopener" target="_blank">Facebook</a>, <a href="${SITE.social.youtube}" rel="noopener" target="_blank">YouTube</a> and <a href="${SITE.social.instagram}" rel="noopener" target="_blank">Instagram</a>.</p>`,
  },
  disclaimer: {
    title: 'Disclaimer',
    updated: '',
    html: `<p>It is hereby declared that Gram Bangla Digital Media is not responsible for the various comments or opinions expressed in various news. Any comments or opinions expressed on political or other matters are solely the responsibility of the individuals who pass the comments.</p>`,
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    updated: '9 March 2023',
    html: `<p>Gram Bangla, accessible from our website, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that is collected and recorded by Gram Bangla and how we use it. If you have any additional queries or require more information about our Privacy Policy, feel free to contact us through email – bankuragrambangla@gmail.com</p>
<h3>Log Files</h3><p>Gram Bangla follows a standard procedure of using log files. These files log visitors when they visit websites. The information collected by log files includes internet protocol (IP) addresses, browser type, Internet Service Provider (ISP), date and time stamp, referring/exit pages, and possibly the number of clicks. These are not linked to any information that is personally identifiable.</p>
<h3>Cookies and Web Beacons</h3><p>Like any other website, Gram Bangla uses 'cookies'. These cookies are used to store information including visitors' preferences, and the pages on the website that the visitor accessed or visited. The information is used to optimise the users' experience by customising our web page content based on visitors' browser type and/or other information.</p>
<h3>Google DoubleClick DART Cookie</h3><p>Google is one of a third-party vendors on our site. It also uses cookies, known as DART cookies, to serve ads to our site visitors based upon their visits. However, visitors may choose to decline the use of DART cookies by visiting the Google ad and content network Privacy Policy at <a href="https://policies.google.com/technologies/ads" rel="noopener" target="_blank">https://policies.google.com/technologies/ads</a>.</p>
<h3>Children's Information</h3><p>Gram Bangla does not knowingly collect any Personal Identifiable Information from children under the age of 13. If you think that your child provided this kind of information on our website, we strongly encourage you to contact us immediately.</p>
<h3>Consent</h3><p>By using our website, you hereby consent to our Privacy Policy and agree to its Terms and Conditions.</p>`,
  },
  'terms-conditions': {
    title: 'Terms & Conditions',
    updated: '29 April 2023',
    html: `<p>Please read these terms and conditions carefully before using Our Service.</p>
<h3>Acknowledgment</h3><p>These are the Terms and Conditions governing the use of this Service and the agreement that operates between You and the Company. Your access to and use of the Service is conditioned on Your acceptance of and compliance with these Terms.</p>
<h3>Links to Other Websites</h3><p>Our Service may contain links to third-party web sites or services that are not owned or controlled by the Company. The Company has no control over, and assumes no responsibility for, the content, privacy policies, or practices of any third party web sites or services.</p>
<h3>Termination</h3><p>We may terminate or suspend Your access immediately, without prior notice or liability, for any reason whatsoever, including without limitation if You breach these Terms and Conditions.</p>
<h3>Limitation of Liability</h3><p>Notwithstanding any damages that You might incur, the entire liability of the Company and any of its suppliers shall be limited to the amount actually paid by You through the Service or 100 USD if You haven't purchased anything through the Service.</p>
<h3>Contact</h3><p>Company refers to Gram Bangla Digital Media, At + Post – Sarenga, Dist – Bankura, West Bengal, Postal Code – 722150, India.</p>`,
  },
};
