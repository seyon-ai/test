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

    const realtime = adminRtdb();
    if (synced) {
      try {
        await realtime.ref().update(updates);
      } catch (error) {
        if (error instanceof AdminApiError) throw error;
        console.error("Bulk community access sync failed", error);
        throw new AdminApiError("Could not refresh community access settings. Please try again or ask the site owner for help.", 503);
      }
    }

    let countsUpdated = 0;
    try {
      for (let start = 0; start < communities.docs.length; start += 20) {
        const page = communities.docs.slice(start, start + 20);
        const counts = await Promise.all(page.map(async (document) => {
          const members = await realtime.ref(`communities/${document.id}/members`).get();
          return { document, count: members.numChildren() };
        }));
        const batch = adminDb().batch();
        let batchHasWrites = false;
        for (const { document, count } of counts) {
          if (document.get("memberCount") !== count) {
            batch.update(document.ref, { memberCount: count });
            countsUpdated += 1;
            batchHasWrites = true;
          }
        }
        if (batchHasWrites) await batch.commit();
      }
    } catch (error) {
      if (error instanceof AdminApiError) throw error;
      console.error("Community member-count backfill failed", error);
      throw new AdminApiError("Access settings refreshed, but member counts could not be updated. Please retry the repair.", 503);
    }
    return NextResponse.json({ synced, skipped, countsUpdated });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
