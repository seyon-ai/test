import { NextResponse } from "next/server";
import { adminDb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";
import { ContentValidationError } from "@/lib/content-validation";
import { asCollectionName, validateAndConvert, validateReferences } from "@/lib/server-content";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ collection: string; id: string }> };

export async function PATCH(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { collection: raw, id } = await context.params;
    const collection = asCollectionName(raw);
    if (!collection) return NextResponse.json({ error: "Unknown content collection." }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 }); }
    const reference = adminDb().collection(collection).doc(id);
    if (!(await reference.get()).exists) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    const data = validateAndConvert(collection, body);
    await validateReferences(collection, data);
    await reference.set(data);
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
    if (!(await reference.get()).exists) return NextResponse.json({ error: "Record not found." }, { status: 404 });
    await reference.delete();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
