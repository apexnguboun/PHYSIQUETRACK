import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { readImage } from "@/lib/storage";

// GET /api/photos/:id/image — stream the image, only to its owner.
export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const photo = await prisma.photo.findUnique({
    where: { id: params.id },
    select: { userId: true, imagePath: true },
  });
  if (!photo || photo.userId !== user.id) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const file = await readImage(photo.imagePath);
  if (!file) return NextResponse.json({ error: "not found" }, { status: 404 });

  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
