import { createHash, randomBytes } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { AdminApiError, adminDb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

function validCommunityId(id: string) {
  return Boolean(id) && !/[.#$\[\]\/]/.test(id);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: Request, context: Context) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    if (!validCommunityId(id)) return NextResponse.json({ error: "Community ID is invalid." }, { status: 400 });
    const db = adminDb();
    const communityRef = db.collection("communities").doc(id);
    const community = await communityRef.get();
    if (!community.exists) return NextResponse.json({ error: "Community not found." }, { status: 404 });
    if (community.get("visibility") !== "invitationOnly") {
      return NextResponse.json({ error: "Invitation links are only available for private communities." }, { status: 400 });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const inviteRef = db.collection("communityInvites").doc(tokenHash);
    const currentRef = communityRef.collection("inviteLinks").doc("current");
    const createdAt = Timestamp.now();
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(currentRef);
      const oldHash = current.get("tokenHash");
      let previousRef;
      if (typeof oldHash === "string" && oldHash !== tokenHash) {
        previousRef = db.collection("communityInvites").doc(oldHash);
        await transaction.get(previousRef);
      }
      if (previousRef) transaction.set(previousRef, { active: false, revokedAt: createdAt }, { merge: true });
      transaction.set(inviteRef, { communityId: id, active: true, createdAt, createdBy: admin.uid });
      transaction.set(currentRef, { tokenHash, active: true, createdAt, createdBy: admin.uid });
    });

    const url = new URL(`/invite/${token}`, request.url).toString();
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not create a community invitation link", error);
    return apiErrorResponse(new AdminApiError("Could not create an invitation link. Please try again.", 503));
  }
}

export async function DELETE(request: Request, context: Context) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await context.params;
    if (!validCommunityId(id)) return NextResponse.json({ error: "Community ID is invalid." }, { status: 400 });
    const db = adminDb();
    const communityRef = db.collection("communities").doc(id);
    if (!(await communityRef.get()).exists) return NextResponse.json({ error: "Community not found." }, { status: 404 });
    const currentRef = communityRef.collection("inviteLinks").doc("current");
    const revokedAt = Timestamp.now();
    await db.runTransaction(async (transaction) => {
      const current = await transaction.get(currentRef);
      const tokenHash = current.get("tokenHash");
      let tokenRef;
      if (typeof tokenHash === "string") {
        tokenRef = db.collection("communityInvites").doc(tokenHash);
        await transaction.get(tokenRef);
      }
      if (tokenRef) transaction.set(tokenRef, { active: false, revokedAt, revokedBy: admin.uid }, { merge: true });
      transaction.set(currentRef, { active: false, revokedAt, revokedBy: admin.uid }, { merge: true });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not revoke a community invitation link", error);
    return apiErrorResponse(new AdminApiError("Could not revoke this invitation link. Please try again.", 503));
  }
}
