import { FieldPath } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { adminDb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";
import { ContentValidationError } from "@/lib/content-validation";
import { asCollectionName, serializeRecord, validateAndConvert, validateReferences } from "@/lib/server-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ collection: string }> };

export async function GET(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    const cursor = new URL(request.url).searchParams.get("cursor");
    let query = adminDb().collection(collection).orderBy(FieldPath.documentId());
    if (cursor) query = query.startAfter(cursor);
    const snapshot = await query.limit(101).get();
    const hasMore = snapshot.docs.length > 100;
    const page = hasMore ? snapshot.docs.slice(0, 100) : snapshot.docs;
    const items = page.map((doc) => serializeRecord(doc.id, doc.data() as Record<string, unknown>));
    const nextCursor = hasMore ? page.at(-1)?.id ?? null : null;
    return NextResponse.json({ items, nextCursor });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
    const data = validateAndConvert(collection, body);
    await validateReferences(collection, data);
    const reference = await adminDb().collection(collection).add(data);
    return NextResponse.json({ id: reference.id }, { status: 201 });
  } catch (error) {
    if (error instanceof ContentValidationError) return NextResponse.json({ error: error.message }, { status: 400 });
    return apiErrorResponse(error);
  }
}
