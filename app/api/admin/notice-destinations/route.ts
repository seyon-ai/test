import { FieldPath } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { adminDb, apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const collections: Record<string, string> = {
  story: "articles",
  scheme: "schemes",
  community: "communities",
};

function displayName(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value && typeof value === "object") {
    const localized = value as Record<string, unknown>;
    if (typeof localized.en === "string" && localized.en.trim()) return localized.en.trim();
    if (typeof localized.bn === "string" && localized.bn.trim()) return localized.bn.trim();
  }
  return "Untitled content";
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const type = new URL(request.url).searchParams.get("type") ?? "";
    const collection = collections[type];
    if (!collection) return NextResponse.json({ error: "Choose a valid destination type." }, { status: 400 });
    const snapshot = await adminDb().collection(collection).orderBy(FieldPath.documentId()).limit(500).get();
    const items = snapshot.docs.map((document) => {
      const data = document.data();
      return { id: document.id, label: displayName(data.title ?? data.name) };
    });
    return NextResponse.json({ items });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
