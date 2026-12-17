import { NextResponse } from "next/server";
import { apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    return NextResponse.json({ email: admin.email, role: "Admin" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
