import { NextResponse } from "next/server";
import { AdminApiError, adminDb, adminRtdb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const validVisibility = new Set(["public", "invitationOnly"]);
const validPostingRules = new Set(["adminOnly", "selectedMembers", "everyone"]);

/** One-time migration for existing Firestore communities; each subsequent save syncs automatically. */
export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const communities = await adminDb().collection("communities").get();
    const policies: Record<string, { visibility: string; postingRule: string }> = {};
    let skipped = 0;

    for (const document of communities.docs) {
      const visibility = document.get("visibility");
      const postingRule = document.get("postingRule");
      if (
        /[.#$\[\]\/]/.test(document.id)
        || typeof visibility !== "string" || !validVisibility.has(visibility)
        || typeof postingRule !== "string" || !validPostingRules.has(postingRule)
      ) {
        skipped += 1;
        continue;
      }
      policies[document.id] = { visibility, postingRule };
    }

    const synced = Object.keys(policies).length;
    if (synced) {
      try {
        await adminRtdb().ref("communityPolicies").update(policies);
      } catch (error) {
        if (error instanceof AdminApiError) throw error;
        console.error("Bulk Realtime Database community-policy sync failed", error);
        throw new AdminApiError(
          "Could not sync community policies to Realtime Database. Verify FIREBASE_DATABASE_URL and the service account's Realtime Database access.",
          503,
        );
      }
    }
    return NextResponse.json({ synced, skipped });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
