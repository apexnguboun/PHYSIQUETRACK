// Camera-angle analysis for physique photos.
// Pure functions over keypoints so this runs live in the browser (during camera
// preview) and could also run server-side. No TensorFlow types leak in here.

export type Keypoint = { x: number; y: number; score?: number; name?: string };

export type PoseOrientation = "front" | "back" | "side";

export type PoseDef = {
  id: string;
  name: string; // Thai display name
  emoji: string;
  orientation: PoseOrientation;
  tip: string; // Thai how-to tip
};

// The classic bodybuilding poses users will track over time.
export const POSES: PoseDef[] = [
  {
    id: "front_relaxed",
    name: "หน้าตรง (ผ่อนคลาย)",
    emoji: "🧍",
    orientation: "front",
    tip: "ยืนตรง หันหน้าเข้ากล้อง ปล่อยแขนข้างลำตัว",
  },
  {
    id: "front_double_biceps",
    name: "หน้าตรง เกร็งไบเซ็ปคู่",
    emoji: "💪",
    orientation: "front",
    tip: "ยกแขนทั้งสองข้าง เกร็งไบเซ็ป หันหน้าเข้ากล้อง",
  },
  {
    id: "front_lat_spread",
    name: "หน้าตรง กางปีก (Lat Spread)",
    emoji: "🦅",
    orientation: "front",
    tip: "กางหลังให้กว้าง มือเท้าเอว หันหน้าเข้ากล้อง",
  },
  {
    id: "side_chest",
    name: "ด้านข้าง เกร็งอก",
    emoji: "🫷",
    orientation: "side",
    tip: "หันด้านข้างเข้ากล้อง เกร็งอกและแขน",
  },
  {
    id: "side_triceps",
    name: "ด้านข้าง ไตรเซ็ป",
    emoji: "🤙",
    orientation: "side",
    tip: "หันด้านข้าง เกร็งไตรเซ็ปแขนหลัง",
  },
  {
    id: "back_double_biceps",
    name: "ด้านหลัง ไบเซ็ปคู่",
    emoji: "🔙",
    orientation: "back",
    tip: "หันหลังให้กล้อง ยกแขนเกร็งไบเซ็ป",
  },
  {
    id: "back_lat_spread",
    name: "ด้านหลัง กางปีก",
    emoji: "🦋",
    orientation: "back",
    tip: "หันหลังให้กล้อง กางปีกหลังให้กว้าง",
  },
  {
    id: "abs_thighs",
    name: "หน้าท้องและต้นขา",
    emoji: "🔥",
    orientation: "front",
    tip: "หันหน้าเข้ากล้อง เกร็งหน้าท้องและต้นขา",
  },
];

export function getPose(id: string): PoseDef | undefined {
  return POSES.find((p) => p.id === id);
}

export type AnalysisResult = {
  score: number; // 0-100 overall angle quality
  ok: boolean; // whether the angle is appropriate enough to capture
  feedback: string; // primary, most important message (Thai)
  details: string[]; // every active message
  metrics: Record<string, number | boolean>;
};

const MIN_KP = 0.3; // minimum keypoint confidence to trust a landmark

function kpMap(keypoints: Keypoint[]): Record<string, Keypoint> {
  const m: Record<string, Keypoint> = {};
  for (const k of keypoints) if (k.name) m[k.name] = k;
  return m;
}

function ok(k?: Keypoint): k is Keypoint {
  return !!k && (k.score ?? 0) >= MIN_KP;
}

function midpoint(a: Keypoint, b: Keypoint) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Analyze a single detected person against the requirements of `poseId`.
 * `width`/`height` are the pixel dimensions of the analysed video frame.
 */
export function analyzePose(
  keypoints: Keypoint[] | null | undefined,
  width: number,
  height: number,
  poseId: string,
): AnalysisResult {
  const pose = getPose(poseId);
  const expected: PoseOrientation = pose?.orientation ?? "front";
  const details: string[] = [];
  const metrics: Record<string, number | boolean> = {};

  if (!keypoints || keypoints.length === 0 || width === 0 || height === 0) {
    return {
      score: 0,
      ok: false,
      feedback: "ไม่พบตัวคุณในเฟรม — ถอยออกให้เห็นทั้งตัว",
      details: ["ไม่พบตัวคุณในเฟรม"],
      metrics,
    };
  }

  const kp = kpMap(keypoints);
  const lSh = kp["left_shoulder"];
  const rSh = kp["right_shoulder"];
  const lHip = kp["left_hip"];
  const rHip = kp["right_hip"];
  const nose = kp["nose"];

  // --- Core detection: we need at least one shoulder and one hip ---------
  const haveShoulder = ok(lSh) || ok(rSh);
  const haveHip = ok(lHip) || ok(rHip);
  if (!haveShoulder || !haveHip) {
    return {
      score: 15,
      ok: false,
      feedback: "มองไม่เห็นลำตัวชัด — ยืนให้เต็มตัวในแสงที่พอเพียง",
      details: ["ตรวจจับร่างกายได้ไม่ครบ"],
      metrics,
    };
  }

  // Collect confident points to compute the body bounding box.
  const confident = keypoints.filter((k) => (k.score ?? 0) >= MIN_KP);
  const xs = confident.map((k) => k.x);
  const ys = confident.map((k) => k.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const bodyCenterX = (minX + maxX) / 2;
  const fillV = (maxY - minY) / height; // vertical fraction of frame the body fills
  const offsetX = (bodyCenterX - width / 2) / width; // -0.5..0.5, 0 = centered

  metrics.fillV = round(fillV);
  metrics.offsetX = round(offsetX);

  // Orientation estimate from shoulder width vs torso height.
  const shoulderWidth =
    ok(lSh) && ok(rSh) ? Math.abs(lSh.x - rSh.x) : 0;
  let torsoH = 0;
  if (ok(lSh) && ok(lHip)) torsoH = Math.abs(lSh.y - lHip.y);
  if (ok(rSh) && ok(rHip)) {
    const r = Math.abs(rSh.y - rHip.y);
    torsoH = torsoH ? (torsoH + r) / 2 : r;
  }
  const widthRatio = torsoH > 0 ? shoulderWidth / torsoH : 0;
  const faceVisible =
    ok(nose) && (ok(kp["left_eye"]) || ok(kp["right_eye"]));

  let detected: PoseOrientation;
  if (widthRatio > 0 && widthRatio < 0.45) detected = "side";
  else detected = faceVisible ? "front" : "back";
  metrics.widthRatio = round(widthRatio);
  metrics.detectedOrientation = detected === expected ? 1 : 0;

  // --- Scored checks ------------------------------------------------------
  let score = 0;

  // 1) Body fully inside frame horizontally (20)
  const sideMargin = 0.03;
  const insideX =
    minX > sideMargin * width && maxX < (1 - sideMargin) * width;
  if (insideX) score += 20;
  else details.push("ตัวล้นขอบเฟรม — ถอยออกหรือจัดให้อยู่กลาง");

  // 2) Head not cut off at the top (15)
  const topPoint = minY;
  const headRoom = topPoint > 0.04 * height;
  if (headRoom) score += 15;
  else details.push("หัวชนขอบบน — ขยับกล้องขึ้นหรือถอยออก");

  // 3) Distance / how much of the frame the body fills (25)
  if (fillV >= 0.55 && fillV <= 0.95) {
    score += 25;
  } else if (fillV > 0.42 && fillV < 0.55) {
    score += 14;
    details.push("เข้ามาใกล้อีกนิดให้เต็มเฟรม");
  } else if (fillV > 0.95) {
    score += 10;
    details.push("ถอยออกไปหน่อย ตัวเต็มเกินไป");
  } else {
    details.push("ไกลเกินไป — เข้ามาใกล้กล้องให้เห็นตัวชัด");
  }

  // 4) Horizontal centering (15)
  const absOff = Math.abs(offsetX);
  if (absOff <= 0.08) {
    score += 15;
  } else if (absOff <= 0.16) {
    score += 8;
    details.push(offsetX > 0 ? "ขยับไปทางซ้ายนิดหน่อย" : "ขยับไปทางขวานิดหน่อย");
  } else {
    details.push(offsetX > 0 ? "ขยับไปทางซ้ายให้อยู่กลางเฟรม" : "ขยับไปทางขวาให้อยู่กลางเฟรม");
  }

  // 5) Camera level — shoulders & hips horizontal (front/back only) (15)
  if (expected === "side") {
    score += 15; // not meaningful side-on
  } else {
    let tilt = 0;
    if (ok(lSh) && ok(rSh)) {
      tilt = Math.abs(lSh.y - rSh.y) / (shoulderWidth || width);
    }
    metrics.tilt = round(tilt);
    if (tilt <= 0.12) {
      score += 15;
    } else if (tilt <= 0.22) {
      score += 8;
      details.push("ปรับกล้องให้ตรงขึ้น ไหล่ยังเอียงเล็กน้อย");
    } else {
      details.push("ตั้งกล้องให้ระดับ — ไหล่เอียงมาก");
    }
  }

  // 6) Orientation matches the chosen pose (10)
  if (detected === expected) {
    score += 10;
  } else {
    const want =
      expected === "front"
        ? "หันหน้าเข้ากล้อง"
        : expected === "back"
          ? "หันหลังให้กล้อง"
          : "หันด้านข้างให้กล้อง";
    details.push(`ท่านี้ควร${want}`);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  metrics.score = score;

  const isOk = score >= 80 && insideX && headRoom && detected === expected;

  // Pick the single most useful message to surface.
  const feedback = isOk
    ? "✓ มุมเหมาะสม พร้อมถ่าย!"
    : details[0] ?? "ปรับมุมอีกนิด";

  return { score, ok: isOk, feedback, details, metrics };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
