# Sarenga Admin Website

A private Next.js administration panel for the Sarenga Android app. It supports Google and email/password sign-in and manages articles, schemes, communities, and notices. The create/edit form opens on a dedicated, vertically scrollable page. Community editing keeps join and posting access settings in sync; if an existing public community still shows an access-settings message in the app, open **Communities** and choose **Repair community access** to backfill the RTDB policy. Deploy the reviewed `database.rules.json` to the same Firebase project as well. In **Notices**, use **Post a notice** to publish an announcement, government notice, or community update. Article-image uploads are handled securely by the server.

## Deploy to Vercel

Vercel deploys through a connected Git repository or the Vercel CLI. This archive contains only the website, so after extracting it:

- If you put these files in their own GitHub repository, Vercel's **Root Directory** is the repository root (`.`).
- If you use the full Sarenga repository, set **Root Directory** to `web`.
- Framework: Next.js. Install: `npm ci`. Build: `npm run build`. Node.js: 20.9 or newer.

The included `vercel.json` pins the deployment framework to Next.js and intentionally does not set a static `outputDirectory`. This prevents treating the admin app and its API routes as a plain static `public` folder. Keep `package-lock.json` committed and use `npm ci`; it resolves Firebase Auth and Firebase App against one shared `@firebase/app` instance.

Before the first deployment:

1. In Firebase Console, register a **Web app** for the same Firebase project and enable **Authentication → Sign-in method → Google and Email/Password**.
2. Add the web app's public configuration to Vercel. Use the exact variable names from `.env.example`: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID`.
3. Realtime Database URL is not a secret. The supplied project URL is in `.env.example` and is the code fallback for project `testpro-80599`. If you deploy against a different project/database instance, set `FIREBASE_DATABASE_URL` to its exact Firebase Console Realtime Database URL. The server service account must have Realtime Database access.
4. Add the Firebase Admin service-account variables and `IMGBB_API_KEY` to Vercel. The app accepts either the canonical names `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, or the aliases `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, `FIREBASE_ADMIN_PRIVATE_KEY` (canonical values take precedence if both are set). These values must come from the same service account, and its project ID must equal `NEXT_PUBLIC_FIREBASE_PROJECT_ID`. For the private key, paste only the JSON `private_key` value (not the JSON quotes); literal `\\n` sequences and real line breaks are normalized. Enable variables for the environment you deploy (Production or Preview), then redeploy. Never prefix server secrets with `NEXT_PUBLIC_` or commit them.
5. Add the deployed Vercel hostname (and any custom hostname) under Firebase Authentication **Authorized domains**.
6. Provision the first administrator. Create/sign in the intended account, find its UID in the trusted account-management console, then use Firebase Console or a trusted Admin SDK script to set `users/{uid}.role` to the exact string `Admin`. Do not assign roles through the browser or Android app.
7. Deploy the reviewed `database.rules.json` to the intended Firebase project, then redeploy the website after setting environment variables. After signing in, open **Communities** and click **Repair community access** once for existing communities. New and edited community access settings sync automatically.

Every protected API request verifies the signed-in account and administrator access. The service-account private key and image-upload key remain on the server. Article images accept JPEG, PNG, WebP, or GIF files up to 4 MB.

## Image uploads and community repair

- ImgBB uploads require the server-only `IMGBB_API_KEY` in the local server environment or Vercel. The Firebase web API key is not an ImgBB key. If the ImgBB variable is absent or rejected, the editor now shows an actionable message; do not add the ImgBB key to `NEXT_PUBLIC_*` variables or source control.
- Community repair requires the Firebase Admin service-account variables and a `FIREBASE_DATABASE_URL` for the same Firebase project. The public Firebase web configuration is not an Admin SDK credential. After configuring the server variables and deploying, open **Communities → Repair community access**, then ensure `database.rules.json` is deployed to that project.

## Community access synchronization

Communities use a single main chat in the Android app. Admins manage whether each community is public or invitation-only and who may post. The website syncs those join and posting policies to Realtime Database on create/edit; **Repair community access** backfills policies for existing records. The chat rules enforce membership and posting access in Realtime Database. The checked-in RTDB rules have an emulator regression test; this does not deploy rules or verify the live Firebase project.

## Local checks

```sh
cp .env.example .env.local
# Fill in Firebase web, Firebase Admin, and ImgBB values in .env.local.
npm ci
npm run typecheck
npm run build
npm run dev
```

To run the RTDB rules regression test from the repository root (Firebase CLI required):

```sh
firebase emulators:exec --project demo-sarenga --only database --non-interactive "npm --prefix web run test:community-rules"
```

`.env.local` is ignored by Git. Use real credentials only in your local ignored environment or in Vercel's environment-variable settings. No Firebase/ImgBB credentials are included in this archive.

## Admin access model

The UI and server API are protected independently. Signing into Firebase is not sufficient: the Firebase Auth UID must have a Firestore document `users/{uid}` with `role` exactly `Admin`. Role assignment is intentionally not offered in this site. Admin SDK operations bypass Firestore rules, so keep the API's ID-token and Firestore-role checks enabled.
