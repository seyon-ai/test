import { NextResponse } from "next/server";
import { AdminApiError, adminDb, adminRtdb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";
import { ContentValidationError } from "@/lib/content-validation";
import { communityPolicyUpdate } from "@/lib/server-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Backfills community join and posting policies for existing communities. */
export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const communities = await adminDb().collection("communities").get();
    const updates: Record<string, unknown> = {};
    let synced = 0;
    let skipped = 0;

    for (const document of communities.docs) {
      const data = {
        visibility: document.get("visibility"),
        postingRule: document.get("postingRule"),
      };
      try {
        Object.assign(updates, communityPolicyUpdate(document.id, data));
        synced += 1;
      } catch (error) {
        if (error instanceof AdminApiError) throw error;
        if (!(error instanceof ContentValidationError)) throw error;
        console.warn("Skipping community with invalid access settings during sync", { id: document.id, error });
        skipped += 1;
      }
    }

    if (synced) {
      try {
        await adminRtdb().ref().update(updates);
      } catch (error) {
        if (error instanceof AdminApiError) throw error;
        console.error("Bulk community access sync failed", error);
        throw new AdminApiError("Could not refresh community access settings. Please try again or ask the site owner for help.", 503);
      }
    }
    return NextResponse.json({ synced, skipped });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
