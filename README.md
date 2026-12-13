# Gram Bangla — Next.js + Firebase + Vercel

Bengali news portal rebuilt on **Next.js 14** with a **Firebase** backend and a built-in **admin panel (newsroom)**. Design mirrors grambangla.in exactly — red `#BA1818`, Heebo/Arimo type, flash marquee, hero band, 3-column cards.

Runs instantly with zero config (1,469 posts + 1,200 images bundled). Add Firebase env vars to switch to live database.

---

## 1 · Local run

```bash
npm install
npm run dev            # http://localhost:3000
```

| Route | Purpose |
|---|---|
| `/` | Homepage |
| `/post/[slug]` | Article |
| `/category/জেলা` | Category |
| `/blog` | All news |
| `/search?q=হাওড়া` | Search |
| **`/admin`** | **Admin panel (newsroom)** |
| `/api/posts` | Public JSON API |
| `/api/health` | Status |

---

## 2 · Deploy to Vercel (5 minutes)

### Step A — Push the project to GitHub

Unzip and push (this ZIP excludes `node_modules`):

```bash
cd grambangla-next
git init
git add .
git commit -m "Gram Bangla Next.js"
git branch -M main
git remote add origin https://github.com/YOURNAME/grambangla-next.git
git push -u origin main
```

### Step B — Import in Vercel

1. [vercel.com/new](https://vercel.com/new) → **Import** your repo.
2. Framework is auto-detected as **Next.js** — leave all build settings default.
3. Click **Deploy**. Done — the site works immediately with bundled content.

`vercel.json` is included (region `bom1` Mumbai, long-cache headers for `/uploads`).

---

## 3 · Enable Firebase (admin panel + live database)

### 3.1 Create the project
1. [console.firebase.google.com](https://console.firebase.google.com) → **Add project**.
2. **Firestore Database** → Create → **Production mode** → region `asia-south1`.
3. **Authentication** → Get started → enable **Email/Password** → **Users → Add user** (this is your editor login).

**Roles live in Firestore → `users`.** The first time an account signs in at `/admin`, a
`users/{uid}` document is created automatically with `role: "pending"`. Open that document and
change `role` to `editor` or `admin` — then reload `/admin`. (Admins can also change roles from
the 👥 Users tab in the panel.)
4. **ImgBB** (for image uploads — **Firebase Storage is NOT used**): sign in at [api.imgbb.com](https://api.imgbb.com/) → **Get API key** → add it as `IMGBB_API_KEY` on Vercel.

### 3.2 Get credentials
- **Web config:** Project settings → Your apps → Web app `</>` →
  `apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`
- **Admin key:** Project settings → **Service accounts** → Generate new private key → copy the whole JSON to one line.

### 3.3 Add Vercel environment variables
Vercel → your project → **Settings → Environment Variables** — add all of these (for Production + Preview):

```
NEXT_PUBLIC_FB_API_KEY=AIza...
NEXT_PUBLIC_FB_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FB_PROJECT_ID=your-project
NEXT_PUBLIC_FB_SENDER_ID=...
NEXT_PUBLIC_FB_APP_ID=1:...
IMGBB_API_KEY=your-imgbb-key
FIREBASE_SERVICE_ACCOUNT={"type":"service_account","project_id":"your-project",...}
NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app
```

Then **Redeploy** (Deployments → ⋯ → Redeploy).

### 3.4 Import the 1,469 posts into Firestore (once, from your computer)
```bash
cp .env.example .env.local     # fill in FIREBASE_SERVICE_ACCOUNT
npm install
npm run seed
```

### 3.5 Authorize your Vercel domain
Firebase Console → **Authentication → Settings → Authorized domains** → **Add domain** → `your-app.vercel.app`
(without this, login from the deployed site is blocked).

### 3.6 Deploy security rules (once)
```bash
npm i -g firebase-tools
firebase login
firebase deploy --only firestore:rules --project your-project
```

**How it switches on:** the data layer (`lib/posts.js`) reads Firestore when `FIREBASE_SERVICE_ACCOUNT` is present, otherwise uses bundled data. No code changes needed.

---

## 4 · Using the admin panel

Open **`https://your-app.vercel.app/admin`**

1. Sign in with the Firebase Auth user you created (email + password).
   The panel has three tabs: **📰 Posts · 📢 Flash News · ⚙️ Site Settings**.
2. **+ নতুন খবর** → write headline, slug (auto), excerpt, HTML content, pick categories, tags, status (draft/published), upload/paste a featured image.
3. **Publish** → appears on the homepage within ~60 s (ISR) or instantly after a refresh of the post page. Featured images are uploaded to **ImgBB** and only the URL is stored in Firestore.
4. Edit / Delete / View from the list, which also shows totals and search.
5. **📢 Flash News** — add / edit / reorder / hide the ticker items shown under the logo (Firestore `flash`). If empty, the bar auto-shows your latest headlines.
6. **⚙️ Site Settings** — site name, Bengali tagline, contact email, address and social URLs (Firestore `settings/site`).

Security: Firestore rules allow public read of published posts and writes only for signed-in editors; `noindex` on `/admin`; not linked in the public menu.

---

## 5 · Project structure

```
app/
  layout.js · page.js          # shell + homepage
  post/[slug]/                 # article page
  category/[slug]/ · blog/ · search/
  [page]/                      # about, contact, privacy, terms, disclaimer
  admin/                       # 🔐 newsroom
  api/posts · api/health
components/  Header · HeroSlider · PostCard · Sidebar · Footer · AdminApp
lib/         config · format · posts (data layer) · firebase-client · firebase-admin
data/        posts.json (1,469) · artwork.json
public/uploads/               # 1,200+ images, logo, banner
scripts/seed-firestore.mjs
firestore.rules · firebase.json · vercel.json · .env.example
```

## 6 · After going live
- Set `NEXT_PUBLIC_SITE_URL` to your real domain (sitemap + share links).
- Submit `/sitemap.xml` in Google Search Console.
- Add custom domain in Vercel → then add it to Firebase Authorized domains too.
