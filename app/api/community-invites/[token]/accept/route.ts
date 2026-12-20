import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { AdminApiError, adminAuth, adminDb, adminRtdb, apiErrorResponse, requireSignedInUser } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ token: string }> };

export async function GET(_request: Request, context: Context) {
  try {
    const { token } = await context.params;
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const invite = await adminDb().collection("communityInvites").doc(tokenHash).get();
    if (!invite.exists || invite.get("active") !== true) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const communityId = invite.get("communityId");
    if (typeof communityId !== "string" || !communityId || /[.#$\[\]\/]/.test(communityId)) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const community = await adminDb().collection("communities").doc(communityId).get();
    if (!community.exists || community.get("visibility") !== "invitationOnly") {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    return NextResponse.json({ community: { name: community.get("name") } }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not validate a private community invitation", error);
    return apiErrorResponse(new AdminApiError("Could not validate this invitation. Please try again.", 503));
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const identity = await requireSignedInUser(request);
    const { token } = await context.params;
    if (!/^[A-Za-z0-9_-]{40,50}$/.test(token)) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const db = adminDb();
    const invite = await db.collection("communityInvites").doc(tokenHash).get();
    if (!invite.exists || invite.get("active") !== true) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const communityId = invite.get("communityId");
    if (typeof communityId !== "string" || !communityId || /[.#$\[\]\/]/.test(communityId)) {
      return NextResponse.json({ error: "This invitation link is invalid or has been revoked." }, { status: 404 });
    }
    const communityRef = db.collection("communities").doc(communityId);
    const community = await communityRef.get();
    if (!community.exists || community.get("visibility") !== "invitationOnly") {
      return NextResponse.json({ error: "This invitation link is invalid or the community is no longer private." }, { status: 404 });
    }

    const user = await adminAuth().getUser(identity.uid);
    const profileRef = db.collection("users").doc(identity.uid);
    const profile = await profileRef.get();
    const profileEmail = profile.get("email");
    const email = (typeof profileEmail === "string" && profileEmail.trim() ? profileEmail.trim() : null)
      ?? user.email
      ?? identity.email;
    if (!email) return NextResponse.json({ error: "Add an email address to your Sarenga account before joining." }, { status: 400 });
    const profileName = profile.get("displayName");
    const displayName = (typeof profileName === "string" ? profileName.trim() : "")
      || user.displayName?.trim()
      || email.split("@")[0]
      || "Member";
    const profileUsername = profile.get("username");
    const username = (typeof profileUsername === "string" ? profileUsername.trim() : "")
      || email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 32)
      || `u${identity.uid.slice(0, 20)}`;
    const photo = profile.get("photoUrl");
    const photoUrl = typeof photo === "string" && photo.startsWith("https://")
      ? photo
      : user.photoURL?.startsWith("https://") ? user.photoURL : null;
    if (!profile.exists) {
      await profileRef.set({
        displayName: displayName.slice(0, 100),
        username: username.length >= 2 ? username : `u${identity.uid.slice(0, 20)}`,
        email,
        photoUrl,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    const memberRef = adminRtdb().ref(`communities/${communityId}/members/${identity.uid}`);
    const existing = await memberRef.get();
    if (!existing.exists()) {
      const member: Record<string, unknown> = {
        uid: identity.uid,
        displayName: displayName.slice(0, 100),
        role: "member",
        joinedAt: Date.now(),
      };
      if (photoUrl) member.photoUrl = photoUrl;
      await memberRef.set(member);
    }
    return NextResponse.json({
      joined: true,
      alreadyJoined: existing.exists(),
      community: { id: communityId, name: community.get("name") },
    });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not accept a private community invitation", error);
    return apiErrorResponse(new AdminApiError("Could not join this community. Please try again.", 503));
  }
}
