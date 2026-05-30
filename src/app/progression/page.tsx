import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Nav from "@/components/Nav";
import ProgressionView, {
  type PhotoItem,
} from "@/components/ProgressionView";

export const dynamic = "force-dynamic";

export default async function ProgressionPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const rows = await prisma.photo.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      pose: true,
      angleScore: true,
      angleOk: true,
      feedback: true,
      createdAt: true,
    },
  });

  const photos: PhotoItem[] = rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <>
      <Nav userName={user.name} />
      <main className="mx-auto max-w-3xl px-4 py-5">
        <h1 className="mb-1 text-xl font-bold">ความก้าวหน้า</h1>
        <p className="mb-4 text-sm text-neutral-400">
          รูปทั้งหมดของคุณ จัดกลุ่มตามท่า เรียงตามเวลาเพื่อดูพัฒนาการ
        </p>
        <ProgressionView initialPhotos={photos} />
      </main>
    </>
  );
}
