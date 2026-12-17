import { NextResponse } from "next/server";
import { apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BYTES = 4 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
      console.error("Image upload is unavailable because the server key is not configured");
      return NextResponse.json({ error: "Image uploads aren’t available right now. Please try again later." }, { status: 503 });
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
    if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image." }, { status: 400 });
    if (file.size <= 0 || file.size > MAX_BYTES) return NextResponse.json({ error: "Image must be between 1 byte and 4 MB." }, { status: 400 });

    const upload = new FormData();
    upload.append("image", file, file.name);
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      body: upload,
      cache: "no-store",
    });
    const result = await response.json().catch(() => null) as { success?: boolean; data?: { display_url?: string; url?: string }; error?: { message?: string } } | null;
    const imageUrl = result?.data?.display_url ?? result?.data?.url;
    if (!response.ok || result?.success !== true || !imageUrl) {
      console.error("ImgBB upload failed", { status: response.status, message: result?.error?.message });
      return NextResponse.json({ error: "Couldn’t upload this image. Please try again later." }, { status: 502 });
    }
    return NextResponse.json({ url: imageUrl });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
