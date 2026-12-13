# 🔐 Hardened Firebase Security Rules — Gram Bangla

These are **not** the beginner "any signed-in user can write" rules. They're modelled on how newsrooms gate publishing:

- **Custom claims** (`editor` / `admin`) — a valid login alone grants nothing
- **Schema validation** on every write — unknown fields, bad categories, wrong types, giant payloads all rejected
- **Draft protection** — drafts are invisible to the public (even via list queries)
- **Field-level immutability** — `author`/`createdAt` can't be hijacked
- **Server-timestamp enforcement** — clients can't fake update times
- **Admin-only deletes** — editors can publish, but never mass-wipe
- **Images via ImgBB** — uploads require a verified editor token; API key never reaches the browser

✅ **Verified: 18/18 automated security tests pass** against the official Firestore emulator (`npm run test:rules`).

---

## 1 · Firestore — `firestore.rules`

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Identity comes from custom claims, not mere sign-in.
    function isSignedIn() { return request.auth != null; }
    function isAdmin()    { return isSignedIn() && request.auth.token.get('admin', false) == true; }
    function isEditor()   { return isSignedIn() &&
        (request.auth.token.get('editor', false) == true || isAdmin()); }

    function validSlug() {
      let s = request.resource.data.slug;
      return s is string && s.size() >= 3 && s.size() <= 120
        && !s.matches('.* .*') && !s.matches('.*[/?#].*');
    }

    function validPost() {
      let d = request.resource.data;
      return d.keys().hasOnly(['id','title','slug','date','excerpt','content','categories',
                               'tags','author','image','views','status','createdAt','updatedAt',
                               'migratedFrom','seededAt'])
        && d.keys().hasAll(['title','slug','date','content','categories','status'])
        && d.title is string && d.title.size() >= 3 && d.title.size() <= 300
        && d.excerpt is string && d.excerpt.size() <= 600
        && d.content is string && d.content.size() <= 300000
        && d.date is string && d.date.size() >= 10 && d.date.size() <= 40
        && d.status in ['published','draft']
        && d.categories is list && d.categories.size() >= 1 && d.categories.size() <= 5
        && d.categories.hasOnly(['খেলা','জেলা','দেশ','বিনোদন','বিবিধ',
                                 'ভাইরাল','রাজ্য','শিক্ষা','স্বাস্থ্য','uncategorized'])
        && (!d.keys().hasAny(['tags'])  || (d.tags is list && d.tags.size() <= 10))
        && (!d.keys().hasAny(['image']) || (d.image is string && d.image.size() <= 2048))
        && (!d.keys().hasAny(['views']) || (d.views is int && d.views >= 0))
        && (!d.keys().hasAny(['author'])|| (d.author is string && d.author.size() <= 60))
        && validSlug();
    }

    match /posts/{postId} {
      allow get:  if resource.data.status != 'draft' || isEditor();
      allow list: if isEditor();                       // closes draft-leak via queries
      allow create: if isEditor() && validPost()
        && (!request.resource.data.keys().hasAny(['updatedAt'])
            || request.resource.data.updatedAt == request.time);
      allow update: if isEditor() && validPost()
        && request.resource.data.updatedAt == request.time
        && !request.resource.data.diff(resource.data).affectedKeys()
             .hasAny(['author','createdAt']);
      allow delete: if isAdmin();                      // editor cannot mass-delete
    }

    match /{document=**} { allow read, write: if false; }   // hard deny the rest
  }
}
```

### What the test suite proves

| Attack / mistake | Result |
|---|---|
| Anonymous visitor lists posts (draft leak) | ❌ denied |
| Anonymous reads a published post | ✅ allowed |
| Anonymous reads a **draft** | ❌ denied |
| Anonymous writes anything | ❌ denied |
| Signed-in user **without** editor claim writes | ❌ denied |
| Editor tries to **delete** a post | ❌ denied (admin only) |
| Editor writes a category not in the whitelist | ❌ denied |
| Editor writes `status: "PUBLISHED"` or nonsense status | ❌ denied |
| Editor injects unknown field (e.g. `isAdmin: true`) | ❌ denied |
| Editor writes a slug with spaces / URL chars | ❌ denied |
| Editor sends a 300 KB+ content payload (over limit) | ❌ denied |
| Editor tries to overwrite `author` | ❌ denied |
| Editor updates with a **fake** timestamp | ❌ denied |
| Editor updates with a proper server timestamp | ✅ allowed |
| Admin deletes a post | ✅ allowed |
| Anyone writes to `/claims` from a client | ❌ denied |
| Client writes to any other collection | ❌ denied |

---

## 1a · The users collection (roles)

Roles are stored per account in `users/{uid}` — **this is the access switch**:

| role | Can do |
|---|---|
| `pending` | signed in only — nothing else (default for every new account) |
| `editor` | create/edit posts & flash items, upload images |
| `admin` | everything + delete posts, change roles, edit site settings |

```js
allow create: if isSignedIn() && request.auth.uid == uid
  && request.resource.data.role == 'pending'          // no self-promotion on signup
  && request.resource.data.email == request.auth.token.email;
allow update: if isAdmin() || (
  request.auth.uid == uid
  && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role','email'])
);                                                     // users can never change their own role
allow list: if isAdmin();
```

## 1b · Additional collections

```js
match /flash/{itemId} {
  allow get, list: if true;                       // marquee is public
  allow create, update: if isEditor()
    && request.resource.data.text is string
    && request.resource.data.text.size() >= 2 && request.resource.data.text.size() <= 300
    && request.resource.data.keys().hasOnly(['text','link','order','active','createdAt','updatedAt']);
  allow delete: if isAdmin();
}
match /settings/{docId} {
  allow get: if true;                             // header/footer read it
  allow list: if isEditor();
  allow create, update: if isAdmin();             // owner-only changes
  allow delete: if false;
}
```

## 2 · Images — ImgBB, not Firebase Storage

**Firebase Storage is not used at all.** Featured images are uploaded through the app's protected route
`/api/upload`, which:
- requires a signed-in **editor/admin** Firebase ID token (verified server-side with the Admin SDK),
- caps files at **5 MB** and restricts to JPG/PNG/WEBP/GIF,
- forwards the image to **ImgBB** using `IMGBB_API_KEY` (kept secret on Vercel),
- returns `https://i.ibb.co/...` — **only that URL is saved in Firestore**.

So the database rules above are the complete client-side security surface. There is no bucket,
no storage rules to deploy, and no Storage costs.

## 3 · Granting editorial access (the missing piece)

Because the rules require **custom claims**, do this once per staff member:

```bash
# user must already exist: Firebase Console → Authentication → Users → Add user
node scripts/set-claims.mjs editor  reporter@example.com
node scripts/set-claims.mjs admin   owner@example.com
node scripts/set-claims.mjs revoke  exreporter@example.com
```

The script sets the claim via the Admin SDK and revokes refresh tokens, so the change is immediate on next sign-in.
A user who signs in **without** a claim sees a clean "Access denied" screen in `/admin` — not an error loop.
Claims can never be set from the browser (default-deny on everything outside `posts`).

> Note: the app's own public pages read Firestore through the Admin SDK on the server (Vercel), which bypasses client rules by design. Clients only get what the rules allow.

---

## 4 · Deploy

**Console:** Firestore → Rules → paste → Publish

**CLI:**
```bash
firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
```

**Run the security tests yourself:**
```bash
npm i
npm run test:rules      # needs Java for the emulator
```
