import { NextResponse } from "next/server";
import { adminDb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";
import { ContentValidationError } from "@/lib/content-validation";
import { asCollectionName, removeCommunityPolicy, serializeRecord, syncCommunityPolicy, validateAndConvert, validateReferences } from "@/lib/server-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ collection: string; id: string }> };

export async function GET(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw, id } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    const snapshot = await adminDb().collection(collection).doc(id).get();
    if (!snapshot.exists) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    const stored = snapshot.data() as Record<string, unknown>;
    return NextResponse.json({ item: serializeRecord(snapshot.id, stored, collection) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw, id } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
    const reference = adminDb().collection(collection).doc(id);
    const existing = await reference.get();
    if (!existing.exists) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    const data = validateAndConvert(collection, body);
    await validateReferences(collection, data);
    if (collection === "communities") {
      const previousData = existing.data() as Record<string, unknown>;
      const currentCount = previousData.memberCount;
      data.memberCount = typeof currentCount === "number" && Number.isInteger(currentCount) && currentCount >= 0 ? currentCount : 0;
      await syncCommunityPolicy(id, data);
      try {
        await reference.set(data);
      } catch (error) {
        try {
          await syncCommunityPolicy(id, previousData);
        } catch (rollbackError) {
          await removeCommunityPolicy(id).catch(() => undefined);
          console.error("Could not restore the previous community access settings after save failed", rollbackError);
        }
        throw error;
      }
    } else {
      await reference.set(data);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ContentValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw, id } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    const reference = adminDb().collection(collection).doc(id);
    const existing = await reference.get();
    if (!existing.exists) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    if (collection === "communities") {
      const previousData = existing.data() as Record<string, unknown>;
      await removeCommunityPolicy(id);
      try {
        await reference.delete();
      } catch (error) {
        await syncCommunityPolicy(id, previousData).catch((rollbackError) => {
          console.error("Could not restore community access settings after delete failed", rollbackError);
        });
        throw error;
      }
    } else {
      await reference.delete();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
