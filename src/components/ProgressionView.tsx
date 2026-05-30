"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { POSES, getPose } from "@/lib/poseAnalysis";

export type PhotoItem = {
  id: string;
  pose: string;
  angleScore: number;
  angleOk: boolean;
  feedback: string;
  createdAt: string;
};

export default function ProgressionView({
  initialPhotos,
}: {
  initialPhotos: PhotoItem[];
}) {
  const [photos, setPhotos] = useState<PhotoItem[]>(initialPhotos);
  const [filter, setFilter] = useState<string>("all");
  const [active, setActive] = useState<PhotoItem | null>(null);

  // Group photos by pose, keeping chronological order within each group.
  const groups = useMemo(() => {
    const map = new Map<string, PhotoItem[]>();
    for (const p of photos) {
      if (!map.has(p.pose)) map.set(p.pose, []);
      map.get(p.pose)!.push(p);
    }
    return map;
  }, [photos]);

  const posesWithPhotos = POSES.filter((p) => groups.has(p.id));
  const visiblePoses =
    filter === "all" ? posesWithPhotos : posesWithPhotos.filter((p) => p.id === filter);

  const stats = useMemo(() => {
    const total = photos.length;
    const tracked = groups.size;
    const best = photos.reduce((m, p) => Math.max(m, p.angleScore), 0);
    const last = photos.reduce<string | null>(
      (m, p) => (!m || p.createdAt > m ? p.createdAt : m),
      null,
    );
    return { total, tracked, best, last };
  }, [photos, groups]);

  async function remove(id: string) {
    if (!confirm("ลบรูปนี้?")) return;
    const res = await fetch(`/api/photos/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      setActive(null);
    }
  }

  if (photos.length === 0) {
    return (
      <div className="card text-center">
        <div className="text-5xl">📷</div>
        <p className="mt-3 text-neutral-300">ยังไม่มีรูป</p>
        <p className="text-sm text-neutral-500">
          เริ่มถ่ายรูปแรกของคุณเพื่อดูพัฒนาการที่นี่
        </p>
        <Link href="/capture" className="btn-primary mt-4 inline-flex">
          ไปถ่ายรูป
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <Stat label="รูปทั้งหมด" value={String(stats.total)} />
        <Stat label="ท่าที่ติดตาม" value={String(stats.tracked)} />
        <Stat label="คะแนนมุมสูงสุด" value={`${stats.best}`} />
      </div>

      {/* Pose filter */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>
          ทั้งหมด
        </Chip>
        {posesWithPhotos.map((p) => (
          <Chip
            key={p.id}
            active={filter === p.id}
            onClick={() => setFilter(p.id)}
          >
            {p.emoji} {p.name}
          </Chip>
        ))}
      </div>

      {/* Pose groups */}
      {visiblePoses.map((pose) => {
        const items = groups.get(pose.id)!;
        return (
          <section key={pose.id}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold">
                {pose.emoji} {pose.name}
              </h2>
              <span className="text-sm text-neutral-500">
                {items.length} รูป
              </span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {items.map((photo) => (
                <button
                  key={photo.id}
                  onClick={() => setActive(photo)}
                  className="group relative shrink-0"
                >
                  <img
                    src={`/api/photos/${photo.id}/image`}
                    alt={pose.name}
                    loading="lazy"
                    className="h-44 w-32 rounded-xl object-cover ring-1 ring-neutral-800"
                  />
                  <span className="absolute left-1 top-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold">
                    {photo.angleOk ? "✓ " : ""}
                    {photo.angleScore}
                  </span>
                  <span className="absolute bottom-1 left-1 right-1 rounded-md bg-black/70 px-1 py-0.5 text-center text-[10px]">
                    {formatDate(photo.createdAt)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        );
      })}

      {/* Lightbox */}
      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActive(null)}
        >
          <div
            className="max-h-full w-full max-w-md overflow-hidden rounded-2xl bg-neutral-900"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={`/api/photos/${active.id}/image`}
              alt=""
              className="max-h-[60vh] w-full object-contain bg-black"
            />
            <div className="space-y-2 p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold">
                  {getPose(active.pose)?.emoji} {getPose(active.pose)?.name}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-sm font-semibold ${
                    active.angleOk
                      ? "bg-emerald-500/20 text-emerald-400"
                      : "bg-neutral-700 text-neutral-300"
                  }`}
                >
                  มุม {active.angleScore}/100
                </span>
              </div>
              <p className="text-sm text-neutral-400">{active.feedback}</p>
              <p className="text-xs text-neutral-500">
                {formatDateTime(active.createdAt)}
              </p>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setActive(null)}
                  className="btn-ghost flex-1"
                >
                  ปิด
                </button>
                <button
                  onClick={() => remove(active.id)}
                  className="btn flex-1 bg-red-500/90 text-white hover:bg-red-500"
                >
                  ลบรูป
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition ${
        active
          ? "border-brand bg-brand/20 text-white"
          : "border-neutral-700 bg-neutral-900 text-neutral-300"
      }`}
    >
      {children}
    </button>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("th-TH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
