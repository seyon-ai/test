import { NextResponse } from "next/server";
import { apiErrorResponse, requireAdmin } from "@/lib/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const MAX_BYTES = 4 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const apiKey = process.env.IMGBB_API_KEY?.trim();
    if (!apiKey) {
      console.error("Image upload is unavailable because IMGBB_API_KEY is not configured on the server");
      return NextResponse.json(
        { error: "Image hosting is not configured. Set the server-only IMGBB_API_KEY in Vercel and redeploy." },
        { status: 503 },
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
    if (!allowedTypes.has(file.type)) return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or GIF image." }, { status: 400 });
    if (file.size <= 0 || file.size > MAX_BYTES) return NextResponse.json({ error: "Image must be between 1 byte and 4 MB." }, { status: 400 });

    const upload = new FormData();
    upload.append("image", file, file.name);
    let response: Response;
    try {
      response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        body: upload,
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      console.error("Could not reach ImgBB", error);
      return NextResponse.json({ error: "Could not reach ImgBB. Check the server connection and try again." }, { status: 502 });
    }

    const result = await response.json().catch(() => null) as {
      success?: boolean;
      data?: { display_url?: string; url?: string };
      error?: { message?: string };
    } | null;
    const imageUrl = result?.data?.display_url ?? result?.data?.url;
    if (!response.ok || result?.success !== true || !imageUrl) {
      const upstreamMessage = result?.error?.message ?? "";
      const keyRejected = [401, 403].includes(response.status) || /unauthori[sz]ed|forbidden|invalid.*key|key.*invalid|api.?key/i.test(upstreamMessage);
      console.error("ImgBB upload failed", { status: response.status, message: upstreamMessage });
      return NextResponse.json(
        { error: keyRejected
          ? "ImgBB rejected the configured API key. Check the server-only IMGBB_API_KEY in Vercel and redeploy."
          : "ImgBB did not accept this image. Check the file and the Vercel function logs." },
        { status: 502 },
      );
    }
    return NextResponse.json({ url: imageUrl });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
