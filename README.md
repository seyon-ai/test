# Sarenga admin website

A private Next.js administration site for the Sarenga Android app. It manages articles, schemes, communities, and notices, and includes the public invitation landing page at `/invite/{token}`. The admin workspace itself has no self-registration; every admin API call verifies Firebase Authentication and the matching Firestore `users/{uid}.role == "Admin"` record.

## Scheme content and map locations

The scheme editor requires a description and collects a localized place address. Budget, eligibility, benefits, required documents, application instructions, office name, and office location are optional; each supports English and Bengali independently. Admins can assign a scheme to one or more of the six Sarenga Block Gram Panchayats or all six. The app's scheme directory shows a single-select GP filter below search; **All** is selected initially and shows the newest schemes first. Admins may turn on **Show a map in the app** and set an exact pin by clicking or tapping the OpenFreeMap map, then dragging the pin to fine-tune it. Coordinates are set from the pointer; manual latitude/longitude inputs are intentionally omitted. If the map toggle is off, the address still appears in the app, but no map is shown. No map API key is required.

Newly created public articles, schemes, and notices are configured to send localized Android push alerts to users who opted in. The Firebase Functions are source-only until deployed; edits, deletions, and community messages do not trigger a broadcast. See the repository's `docs/INTEGRATION.md` for the opt-in behavior and explicit deployment command.

## Community access and membership

- Create/edit community visibility and posting rules in the community editor. The server synchronizes these policies to Realtime Database.
- For existing records, **Communities → Repair community access** refreshes policies and backfills Firestore member counts from current RTDB membership records.
- Open **Members** on a community row to add an existing Firebase account by email (member or contributor), remove members, and inspect current members.
- Invitation-only communities can have one reusable link. Creating a replacement invalidates the previous link; revoking it prevents further acceptance. Links are bearer credentials, so share them only with intended invitees.
- Invitees can sign in with Google or Email/Password, or create an account from the invitation page, then explicitly accept the invite. Accepted membership is written by the authenticated server API. The same account can then find the community under Joined communities in Android.
- Active invite tokens are random 256-bit values. Firestore stores a SHA-256 hash, not the URL token. The full URL is shown once when generated; if it is lost, create a replacement.
- Community `memberCount` is read-only in the editor and maintained by the member-count Firebase Functions in the repository's `functions/` directory. Deploy the named non-upload triggers below before relying on automatic counts. The admin repair action also performs an initial count backfill.

## Deploy to Vercel

Vercel deploys through a connected Git repository or the Vercel CLI. If you use the full repository, set **Root Directory** to `web`. If you use the website-only archive, use its root directory (`.`). Framework: Next.js; install: `npm ci`; build: `npm run build`; Node.js: 20.9 or newer.

Before deployment:

1. Register a Firebase **Web app** for the same project and enable Google and Email/Password under **Authentication → Sign-in method**.
2. Add the web app values using the exact names in `.env.example`: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, and `NEXT_PUBLIC_FIREBASE_APP_ID`. Leave `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` unset for the default setup: the browser uses the current site host and `next.config.ts` proxies Firebase's `/__/auth/*` and `/__/firebase/init.json` helpers to Firebase Hosting. If you intentionally set a custom auth domain, configure its matching same-origin proxy as well.
3. Add server-only Firebase Admin variables. Use either `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` or the accepted `FIREBASE_ADMIN_*` aliases. They must come from one service account, and its project must match the public web project. Paste only the JSON `private_key` value, not the surrounding quotes. Set `FIREBASE_DATABASE_URL` to the matching RTDB URL when not using the supplied project. The service account needs Firestore, Auth, and RTDB access.
4. Add `IMGBB_API_KEY` to Vercel for the website's **article-image upload** endpoint. It is server-only; never prefix it with `NEXT_PUBLIC_`. Android profile pictures come from Google sign-in and do not use ImgBB.
5. The current Vercel production host is `test-ibhj.vercel.app`. Add it to Firebase Authentication **Authorized domains** and add `https://test-ibhj.vercel.app/__/auth/handler` to the Google OAuth web client’s authorized redirect URIs. If the production domain changes, update both entries. The login page and `/invite/{token}` page return to their original URL; the invite path/token is not rewritten. Preview domains need their own Firebase/Google authorization if you test redirect sign-in there.
6. Provision the first admin through a trusted operator: set the matching `users/{uid}.role` field to the exact string `Admin`. Do not add a client-side role editor.
7. Deploy the website and reviewed Firestore/RTDB rules. If automatic member counts/photo propagation or Android push notifications are needed, deploy the non-upload Firebase Functions listed below; do not deploy all Functions unless you intentionally configure the retained legacy profile-upload callable's secret. Then open **Communities → Repair community access** once to synchronize existing policies and backfill counts.

## Firebase Functions

The Android app uses the Google/Firebase Auth profile photo and has no custom profile-photo upload control. ImgBB is not needed as a Firebase secret for Android profile pictures. Firebase Functions synchronize membership counts, copy a user's Google photo URL from Firestore to existing RTDB membership records, and send topic-based Android pushes when new public articles, schemes, or notices are created.

The legacy `uploadProfilePhoto` callable remains in the Functions source, but the Android app no longer calls it. It was not changed or deployed as part of removing the Android UI. No Firebase ImgBB secret is needed for Android profile pictures. To deploy member-count/photo propagation and push notifications without enabling that callable, install the Functions dependencies and target only these triggers from the repository root:

```sh
cd functions
npm ci
cd ..
firebase deploy --project testpro-80599 --only functions:syncCommunityMemberCount,functions:initializeCommunityMemberCount,functions:syncCommunityMemberProfile,functions:notifyNewArticle,functions:notifyNewScheme,functions:notifyNewNotice
```

The three notification triggers must be deployed for Android pushes to be sent; failed sends are retried. Do not deploy all Functions unless intentionally enabling the retained callable, which requires `IMGBB_API_KEY`. The Cloud Functions use the `testpro-80599-default-rtdb` instance configured in `functions/index.js`; update the instance name and URL before deploying to another Firebase project. Functions deployment may require a Firebase billing-enabled plan. The website's article-image upload still uses a separate server-only `IMGBB_API_KEY` configured in Vercel.

The RTDB membership trigger recalculates `communities/{id}.memberCount`; the Firestore community trigger initializes/backfills counts on document creation/content edits. The editor prevents manual count changes. The member-count handler ignores count-only writes to avoid a trigger loop.

## Local checks

```sh
cp .env.example .env.local
# Fill in the web and Firebase Admin values in this ignored file.
npm ci
npm run typecheck
npm run test:content-validation
npm run build
npm run dev
```

From the full repository root, run the Realtime Database security-rule regression suite with Firebase CLI:

```sh
firebase emulators:exec --project demo-sarenga --only database --non-interactive "npm --prefix web run test:community-rules"
```

The test suite covers public joins, private-join denial, posting policies, profile-photo/message-photo fields, typing presence, and denied member/policy writes. Emulator tests do not deploy or verify the live rules. The route-level invitation and member-management flows still require a configured Firebase project to verify end-to-end.

## Security notes

- Firebase Web configuration is public client metadata; Firebase Admin service-account credentials and ImgBB keys are server-only.
- Invitation links grant access to anyone who possesses them until revoked/replaced. Invite tokens are hashed in Firestore; never log or publicly post a full invitation URL.
- Firestore rules default-deny invite metadata and private collections. Server APIs use the Admin SDK (which bypasses rules) and must keep their token and role checks enabled.
- The retained legacy Firebase photo-upload callable needs a Firebase Functions Secret separate from Vercel, but Android does not call it. Do not configure or deploy that callable unless intentionally re-enabling custom photo uploads. The website's article uploader uses its own Vercel secret.
- `.env.local` is ignored by Git. Do not commit real Firebase or ImgBB credentials. No live deployment or ImgBB upload has been performed from this workspace.
