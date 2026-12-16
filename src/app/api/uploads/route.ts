import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { PACKAGES } from "@/lib/constants";
import { checkRateLimit, tooManyRequests } from "@/lib/rate-limit";
import {
  saveListingImage,
  saveListingVideo,
  saveReceiptImage,
  saveStoreLogo,
} from "@/lib/uploads";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (user.role === "buyer") {
      return NextResponse.json({ error: "Only sellers can upload listing media." }, { status: 403 });
    }

    const limit = checkRateLimit(`upload:user:${user.id}`, 40, 60 * 60 * 1000);
    if (!limit.allowed) {
      return tooManyRequests(limit.retryAfterSeconds, "Too many uploads. Please try again later.");
    }

    const pkg = PACKAGES[user.packageTier];

    const formData = await req.formData();
    const logoFile = formData.get("logo");
    if (logoFile instanceof File) {
      const logoUrl = await saveStoreLogo(logoFile);
      return NextResponse.json({ logoUrl }, { status: 201 });
    }

    const receiptFile = formData.get("receipt");
    if (receiptFile instanceof File) {
      const receiptUrl = await saveReceiptImage(receiptFile);
      return NextResponse.json({ receiptUrl }, { status: 201 });
    }

    const videoFile = formData.get("video");
    if (videoFile instanceof File) {
      if (!pkg.videoAllowed) {
        return NextResponse.json(
          {
            error:
              "Video upload is available on Pro Seller and Business Elite packages. Upgrade your package to add a product video.",
          },
          { status: 403 }
        );
      }
      const videoUrl = await saveListingVideo(videoFile);
      return NextResponse.json({ videoUrl }, { status: 201 });
    }

    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) {
      return NextResponse.json({ error: "No media files received." }, { status: 400 });
    }
    if (files.length > pkg.maxImages) {
      return NextResponse.json(
        {
          error: `Your ${pkg.name} package allows up to ${pkg.maxImages} photo${pkg.maxImages === 1 ? "" : "s"} per listing.`,
        },
        { status: 400 }
      );
    }

    const urls: string[] = [];
    for (const file of files) {
      urls.push(await saveListingImage(file));
    }

    return NextResponse.json({ urls }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed." },
      { status: 400 }
    );
  }
}
