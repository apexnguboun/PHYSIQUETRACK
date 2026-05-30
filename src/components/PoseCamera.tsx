"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Pose } from "@tensorflow-models/pose-detection";
import {
  analyzePose,
  POSES,
  type AnalysisResult,
  type Keypoint,
} from "@/lib/poseAnalysis";

// Skeleton connections (MoveNet / COCO keypoint names).
const CONNECTIONS: [string, string][] = [
  ["left_shoulder", "right_shoulder"],
  ["left_shoulder", "left_elbow"],
  ["left_elbow", "left_wrist"],
  ["right_shoulder", "right_elbow"],
  ["right_elbow", "right_wrist"],
  ["left_shoulder", "left_hip"],
  ["right_shoulder", "right_hip"],
  ["left_hip", "right_hip"],
  ["left_hip", "left_knee"],
  ["left_knee", "left_ankle"],
  ["right_hip", "right_knee"],
  ["right_knee", "right_ankle"],
  ["nose", "left_shoulder"],
  ["nose", "right_shoulder"],
];

type Status = "loading" | "ready" | "no-model" | "error";

export default function PoseCamera() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const detectorRef = useRef<unknown>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resultRef = useRef<AnalysisResult | null>(null);

  const [status, setStatus] = useState<Status>("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [poseId, setPoseId] = useState(POSES[0].id);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [timerSec, setTimerSec] = useState(3);
  const [countdown, setCountdown] = useState<number | null>(null);

  const poseIdRef = useRef(poseId);
  poseIdRef.current = poseId;
  const mirrored = facing === "user";
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;

  // ---- Load the MoveNet model once (best-effort) -------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const tf = await import("@tensorflow/tfjs-core");
        await import("@tensorflow/tfjs-backend-webgl");
        const poseDetection = await import(
          "@tensorflow-models/pose-detection"
        );
        await tf.ready();
        const detector = await poseDetection.createDetector(
          poseDetection.SupportedModels.MoveNet,
          {
            modelType:
              poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
          },
        );
        if (cancelled) {
          detector.dispose();
          return;
        }
        detectorRef.current = detector;
      } catch (err) {
        console.error("model load failed", err);
        // The app still works for capturing — just without live analysis.
        if (!cancelled) setStatus((s) => (s === "loading" ? "no-model" : s));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- Start / restart the camera when facing changes --------------------
  useEffect(() => {
    let cancelled = false;
    async function start() {
      stopStream();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        setStatus((s) => (s === "no-model" ? "no-model" : "ready"));
      } catch (err) {
        console.error("camera error", err);
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(
            "ไม่สามารถเข้าถึงกล้องได้ — กรุณาอนุญาตการใช้กล้อง และเปิดผ่าน HTTPS",
          );
        }
      }
    }
    start();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing]);

  // ---- Detection + draw loop --------------------------------------------
  useEffect(() => {
    const loop = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const detector = detectorRef.current as {
        estimatePoses: (v: HTMLVideoElement) => Promise<Pose[]>;
      } | null;

      if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (canvas.width !== vw || canvas.height !== vh) {
          canvas.width = vw;
          canvas.height = vh;
        }

        let keypoints: Keypoint[] | null = null;
        if (detector) {
          try {
            const poses = await detector.estimatePoses(video);
            if (poses[0]) {
              keypoints = poses[0].keypoints.map((k) => ({
                x: mirroredRef.current ? vw - k.x : k.x,
                y: k.y,
                score: k.score,
                name: k.name,
              }));
            }
          } catch {
            // transient inference error — skip this frame
          }
          const res = analyzePose(keypoints, vw, vh, poseIdRef.current);
          resultRef.current = res;
          setResult(res);
        }

        draw(canvas, keypoints, resultRef.current);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      stopStream();
      const d = detectorRef.current as { dispose?: () => void } | null;
      d?.dispose?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    setSaving(true);
    setSaved(false);
    try {
      const c = document.createElement("canvas");
      c.width = video.videoWidth;
      c.height = video.videoHeight;
      const ctx = c.getContext("2d")!;
      if (mirrored) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(video, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/jpeg", 0.85);

      const res = resultRef.current;
      const r = await fetch("/api/photos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pose: poseIdRef.current,
          image: dataUrl,
          angleScore: res?.score ?? 0,
          angleOk: res?.ok ?? false,
          feedback: res?.feedback ?? "ไม่ได้วิเคราะห์มุม",
          metrics: res?.metrics ?? null,
        }),
      });
      if (!r.ok) throw new Error("save failed");
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      console.error(err);
      setErrorMsg("บันทึกรูปไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  }, [mirrored]);

  const startCapture = useCallback(() => {
    if (saving || countdown !== null) return;
    if (timerSec <= 0) {
      capture();
      return;
    }
    let n = timerSec;
    setCountdown(n);
    const tick = () => {
      n -= 1;
      if (n <= 0) {
        setCountdown(null);
        capture();
      } else {
        setCountdown(n);
        setTimeout(tick, 1000);
      }
    };
    setTimeout(tick, 1000);
  }, [saving, countdown, timerSec, capture]);

  const score = result?.score ?? 0;
  const isOk = result?.ok ?? false;
  const barColor =
    score >= 80 ? "bg-emerald-500" : score >= 55 ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="space-y-4">
      {/* Pose selector */}
      <div>
        <label className="mb-1 block text-sm text-neutral-400">เลือกท่า</label>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {POSES.map((p) => (
            <button
              key={p.id}
              onClick={() => setPoseId(p.id)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-sm transition ${
                poseId === p.id
                  ? "border-brand bg-brand/20 text-white"
                  : "border-neutral-700 bg-neutral-900 text-neutral-300"
              }`}
            >
              <span className="mr-1">{p.emoji}</span>
              {p.name}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-neutral-500">
          💡 {POSES.find((p) => p.id === poseId)?.tip}
        </p>
      </div>

      {/* Camera viewport */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full object-cover"
          style={{ transform: mirrored ? "scaleX(-1)" : undefined }}
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />

        {/* Live feedback banner */}
        {status === "ready" && result && (
          <div
            className={`absolute left-3 right-3 top-3 rounded-xl px-3 py-2 text-center text-sm font-semibold backdrop-blur ${
              isOk
                ? "bg-emerald-500/85 text-white"
                : "bg-black/60 text-neutral-100"
            }`}
          >
            {result.feedback}
          </div>
        )}

        {/* Loading / error overlays */}
        {status === "loading" && (
          <Overlay>
            <Spinner />
            <p className="mt-3">กำลังเตรียมกล้องและตัวช่วยวิเคราะห์มุม...</p>
          </Overlay>
        )}
        {status === "error" && (
          <Overlay>
            <p className="text-red-300">{errorMsg}</p>
          </Overlay>
        )}
        {status === "no-model" && (
          <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-amber-500/90 px-3 py-2 text-center text-xs font-medium text-black">
            โหลดตัววิเคราะห์มุมไม่สำเร็จ — ยังถ่ายและบันทึกได้ตามปกติ
          </div>
        )}

        {/* Countdown */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <span className="text-8xl font-extrabold text-white drop-shadow-lg">
              {countdown}
            </span>
          </div>
        )}

        {/* Saved flash */}
        {saved && (
          <div className="absolute inset-0 flex items-center justify-center bg-emerald-500/20">
            <span className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-white">
              ✓ บันทึกแล้ว
            </span>
          </div>
        )}

        {/* Switch camera */}
        <button
          onClick={() =>
            setFacing((f) => (f === "environment" ? "user" : "environment"))
          }
          className="absolute bottom-3 right-3 rounded-full bg-black/60 p-3 text-lg backdrop-blur active:scale-95"
          title="สลับกล้องหน้า/หลัง"
        >
          🔄
        </button>
      </div>

      {/* Angle score meter */}
      {status === "ready" && (
        <div className="card">
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="text-neutral-400">คะแนนความเหมาะสมของมุม</span>
            <span className="font-bold">{score}/100</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-800">
            <div
              className={`h-full rounded-full transition-all ${barColor}`}
              style={{ width: `${score}%` }}
            />
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex items-center gap-3">
        <select
          value={timerSec}
          onChange={(e) => setTimerSec(Number(e.target.value))}
          className="input w-auto"
          title="ตั้งเวลาถ่าย"
        >
          <option value={0}>ไม่ตั้งเวลา</option>
          <option value={3}>3 วินาที</option>
          <option value={5}>5 วินาที</option>
          <option value={10}>10 วินาที</option>
        </select>

        <button
          onClick={startCapture}
          disabled={saving || countdown !== null || status === "loading"}
          className={`flex-1 ${isOk ? "btn-primary" : "btn-ghost"}`}
        >
          {saving
            ? "กำลังบันทึก..."
            : countdown !== null
              ? `${countdown}...`
              : isOk
                ? "📸 ถ่ายเลย (มุมเหมาะสม)"
                : "📸 ถ่ายรูป"}
        </button>
      </div>

      <p className="text-center text-sm text-neutral-500">
        ถ่ายแล้วดูพัฒนาการได้ที่{" "}
        <button
          onClick={() => router.push("/progression")}
          className="font-semibold text-brand underline"
        >
          หน้าความก้าวหน้า
        </button>
      </p>
    </div>
  );
}

// ---- Helpers -------------------------------------------------------------

function draw(
  canvas: HTMLCanvasElement,
  keypoints: Keypoint[] | null,
  result: AnalysisResult | null,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!keypoints) return;

  const color =
    result?.ok
      ? "#10b981"
      : (result?.score ?? 0) >= 55
        ? "#f59e0b"
        : "#ef4444";

  const byName: Record<string, Keypoint> = {};
  for (const k of keypoints) if (k.name) byName[k.name] = k;

  ctx.lineWidth = Math.max(2, canvas.width / 250);
  ctx.strokeStyle = color;
  for (const [a, b] of CONNECTIONS) {
    const ka = byName[a];
    const kb = byName[b];
    if (ka && kb && (ka.score ?? 0) > 0.3 && (kb.score ?? 0) > 0.3) {
      ctx.beginPath();
      ctx.moveTo(ka.x, ka.y);
      ctx.lineTo(kb.x, kb.y);
      ctx.stroke();
    }
  }

  const r = Math.max(3, canvas.width / 180);
  ctx.fillStyle = color;
  for (const k of keypoints) {
    if ((k.score ?? 0) > 0.3) {
      ctx.beginPath();
      ctx.arc(k.x, k.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 px-6 text-center text-sm text-neutral-200">
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-600 border-t-brand" />
  );
}
