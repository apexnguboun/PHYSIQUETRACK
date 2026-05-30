import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { parseDataUrl, saveImage } from "@/lib/storage";
import { getPose } from "@/lib/poseAnalysis";

// GET /api/photos[?pose=...] — list the signed-in user's photos (metadata only).
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const pose = searchParams.get("pose") ?? undefined;

  const photos = await prisma.photo.findMany({
    where: { userId: user.id, ...(pose ? { pose } : {}) },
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

  return NextResponse.json({ photos });
}

// POST /api/photos — save a captured photo for the signed-in user.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: {
    pose?: string;
    image?: string;
    angleScore?: number;
    angleOk?: boolean;
    feedback?: string;
    metrics?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "คำขอไม่ถูกต้อง" }, { status: 400 });
  }

  if (!body.pose || !getPose(body.pose)) {
    return NextResponse.json({ error: "ไม่พบท่าที่เลือก" }, { status: 400 });
  }

  const parsed = body.image ? parseDataUrl(body.image) : null;
  if (!parsed) {
    return NextResponse.json({ error: "รูปภาพไม่ถูกต้อง" }, { status: 400 });
  }

  const id = randomUUID();
  const imagePath = await saveImage(user.id, id, parsed);

  const photo = await prisma.photo.create({
    data: {
      id,
      userId: user.id,
      pose: body.pose,
      imagePath,
      angleScore: clampScore(body.angleScore),
      angleOk: Boolean(body.angleOk),
      feedback: (body.feedback ?? "").slice(0, 300),
      metrics: body.metrics ? JSON.stringify(body.metrics).slice(0, 2000) : null,
    },
    select: {
      id: true,
      pose: true,
      angleScore: true,
      angleOk: true,
      feedback: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ photo }, { status: 201 });
}

function clampScore(n: unknown): number {
  const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : 0;
  return Math.max(0, Math.min(100, v));
}
