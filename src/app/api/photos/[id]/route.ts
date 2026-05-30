import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { deleteImage } from "@/lib/storage";

// DELETE /api/photos/:id — remove a photo (and its file) owned by the user.
export async function DELETE(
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

  await prisma.photo.delete({ where: { id: params.id } });
  await deleteImage(photo.imagePath);

  return NextResponse.json({ ok: true });
}
