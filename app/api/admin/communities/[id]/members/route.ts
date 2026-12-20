import { NextResponse } from "next/server";
import { AdminApiError, adminAuth, adminDb, adminRtdb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

function validCommunityId(id: string) {
  return Boolean(id) && !/[.#$\[\]\/]/.test(id);
}

function communityName(value: unknown) {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const fields = value as Record<string, unknown>;
    if (typeof fields.en === "string" && fields.en.trim()) return fields.en.trim();
    if (typeof fields.bn === "string" && fields.bn.trim()) return fields.bn.trim();
  }
  return "Community";
}

export async function GET(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    if (!validCommunityId(id)) return NextResponse.json({ error: "Community ID is invalid." }, { status: 400 });
    const reference = adminDb().collection("communities").doc(id);
    const community = await reference.get();
    if (!community.exists) return NextResponse.json({ error: "Community not found." }, { status: 404 });
    const [snapshot, activeInvite] = await Promise.all([
      adminRtdb().ref(`communities/${id}/members`).get(),
      reference.collection("inviteLinks").doc("current").get(),
    ]);
    const raw = snapshot.val() as Record<string, Record<string, unknown>> | null;
    const members = Object.entries(raw ?? {}).map(([uid, data]) => ({
      uid,
      displayName: typeof data.displayName === "string" ? data.displayName : "Member",
      role: data.role === "contributor" || data.role === "admin" ? data.role : "member",
      photoUrl: typeof data.photoUrl === "string" && data.photoUrl.startsWith("https://") ? data.photoUrl : null,
    })).sort((a, b) => a.displayName.localeCompare(b.displayName));
    return NextResponse.json({
      community: { id, name: communityName(community.get("name")), visibility: community.get("visibility") },
      members,
      inviteActive: activeInvite.get("active") === true,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    await requireAdmin(request);
    const { id } = await context.params;
    if (!validCommunityId(id)) return NextResponse.json({ error: "Community ID is invalid." }, { status: 400 });
    const community = await adminDb().collection("communities").doc(id).get();
    if (!community.exists) return NextResponse.json({ error: "Community not found." }, { status: 404 });
    const body = await request.json().catch(() => null) as { email?: unknown; role?: unknown } | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const role = body?.role === "contributor" ? "contributor" : "member";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Enter the email address of an existing Sarenga account." }, { status: 400 });
    }

    let user;
    try {
      user = await adminAuth().getUserByEmail(email);
    } catch (error) {
      if ((error as { code?: string })?.code === "auth/user-not-found") {
        return NextResponse.json({ error: "No signed-up Firebase account was found for this email." }, { status: 404 });
      }
      throw error;
    }
    if (!user.uid || !validCommunityId(user.uid)) {
      return NextResponse.json({ error: "This account cannot be added because its identifier is invalid." }, { status: 400 });
    }
    const profile = await adminDb().collection("users").doc(user.uid).get();
    const profileName = profile.get("displayName");
    const displayName = (typeof profileName === "string" ? profileName.trim() : "")
      || user.displayName?.trim()
      || email.split("@")[0]
      || "Member";
    const safeDisplayName = displayName.slice(0, 100);
    const profilePhoto = profile.get("photoUrl");
    const photoUrl = typeof profilePhoto === "string" && profilePhoto.startsWith("https://")
      ? profilePhoto
      : user.photoURL?.startsWith("https://") ? user.photoURL : null;
    const memberRef = adminRtdb().ref(`communities/${id}/members/${user.uid}`);
    if ((await memberRef.get()).exists()) return NextResponse.json({ error: "This account is already a member." }, { status: 409 });

    const member: Record<string, unknown> = {
      uid: user.uid,
      displayName: safeDisplayName,
      role,
      joinedAt: Date.now(),
    };
    if (photoUrl) member.photoUrl = photoUrl;
    await memberRef.set(member);
    return NextResponse.json({ member: { uid: user.uid, displayName: safeDisplayName, email: user.email, role, photoUrl } }, { status: 201 });
  } catch (error) {
    if (error instanceof AdminApiError) return apiErrorResponse(error);
    console.error("Could not add community member", error);
    return apiErrorResponse(new AdminApiError("Could not add this community member. Please try again.", 503));
  }
}
