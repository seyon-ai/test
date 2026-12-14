# Sarenga Admin Website

A private Next.js administration panel for the Sarenga Android app. It supports Firebase Google and Email/Password sign-in, and manages the Firestore collections `articles`, `schemes`, `communities`, and `notices`. Article-image uploads go through a server-only ImgBB API route.

## Deploy to Vercel

Vercel deploys through a connected Git repository or the Vercel CLI. This archive contains only the website, so after extracting it:

- If you put these files in their own GitHub repository, Vercel's **Root Directory** is the repository root (`.`).
- If you use the full Sarenga repository, set **Root Directory** to `web`.
- Framework: Next.js. Install: `npm ci`. Build: `npm run build`. Node.js: 20.9 or newer.

The included `vercel.json` pins the deployment framework to Next.js and intentionally does not set a static `outputDirectory`. This prevents treating the admin app and its API routes as a plain static `public` folder. Keep `package-lock.json` committed and use `npm ci`; it resolves Firebase Auth and Firebase App against one shared `@firebase/app` instance.

Before the first deployment:

1. In Firebase Console, register a **Web app** for the same Firebase project and enable **Authentication → Sign-in method → Google and Email/Password**.
2. Add the web app's public configuration to Vercel. Use the exact variable names from `.env.example`: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID`.
3. Add these **server-only** values to Vercel: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` from a Firebase service account, plus `IMGBB_API_KEY` from ImgBB. `FIREBASE_PROJECT_ID` must equal `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and the service account must belong to that same project. For `FIREBASE_PRIVATE_KEY`, paste only the JSON `private_key` value (not the JSON quotes). The app normalizes literal `\\n` sequences or real line breaks. Enable variables for the environment you deploy (Production or Preview), then redeploy. Do not prefix server values with `NEXT_PUBLIC_` and never commit their real values.
4. Add the deployed Vercel hostname (and any custom hostname) under Firebase Authentication **Authorized domains**.
5. Provision the first administrator. Create/sign in the intended Firebase Authentication account, copy its UID, then use Firebase Console or a trusted Firebase Admin SDK script to set `users/{uid}.role` to the exact string `Admin`. The website displays the UID when access is denied. Do not assign roles through the browser or Android app.
6. Redeploy after setting the environment variables.

Every protected API request verifies the Firebase ID token and checks the Firestore role. The Firebase Admin private key and ImgBB API key remain on the server. Article images accept JPEG, PNG, WebP, or GIF files up to 4 MB.

## Local checks

```sh
cp .env.example .env.local
# Fill in Firebase web, Firebase Admin, and ImgBB values in .env.local.
npm ci
npm run typecheck
npm run build
npm run dev
```

`.env.local` is ignored by Git. Use real credentials only in your local ignored environment or in Vercel's environment-variable settings. No Firebase/ImgBB credentials are included in this archive.

## Admin access model

The UI and server API are protected independently. Signing into Firebase is not sufficient: the Firebase Auth UID must have a Firestore document `users/{uid}` with `role` exactly `Admin`. Role assignment is intentionally not offered in this site. Admin SDK operations bypass Firestore rules, so keep the API's ID-token and Firestore-role checks enabled.
