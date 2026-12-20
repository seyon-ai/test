import { NextResponse } from "next/server";
import { AdminApiError, adminDb, adminRtdb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; uid: string }> };

export async function DELETE(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { id, uid } = await context.params;
    if (!id || /[.#$\[\]\/]/.test(id) || !uid || /[.#$\[\]\/]/.test(uid)) {
      return NextResponse.json({ error: "Community or member ID is invalid." }, { status: 400 });
    }
    const community = await adminDb().collection("communities").doc(id).get();
    if (!community.exists) return NextResponse.json({ error: "Community not found." }, { status: 404 });
    const member = adminRtdb().ref(`communities/${id}/members/${uid}`);
    if (!(await member.get()).exists()) return NextResponse.json({ error: "Member not found." }, { status: 404 });
    await member.remove();
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not remove community member", error);
    return apiErrorResponse(new AdminApiError("Could not remove this member. Please try again.", 503));
  }
}
