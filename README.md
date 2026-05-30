# 🏋️ PhysiqueTrack

เว็บแอปสำหรับ **ถ่ายรูปโพสกล้ามเนื้อ** พร้อมตัวช่วย **วิเคราะห์มุมกล้องแบบเรียลไทม์**
บันทึกทุกรูปลงฐานข้อมูล และดู **พัฒนาการของหุ่น** ได้ ใช้งานได้ทั้งบน **iOS และ PC**

A web app to photograph your physique poses with **real-time camera-angle
coaching**, store every shot in a database, and track your **progress over
time** — works on both mobile (iOS/Android) and desktop.

## ✨ ฟีเจอร์ (Features)

- 🔐 **ระบบสมาชิก** — สมัคร / เข้าสู่ระบบ ด้วย JWT (เก็บใน httpOnly cookie) + รหัสผ่านเข้ารหัส bcrypt
- 📸 **ถ่ายรูปโพสกล้าม** — เลือกท่ามาตรฐาน (หน้าตรง, กางปีก, ด้านข้าง, ด้านหลัง ฯลฯ)
- 🤖 **วิเคราะห์มุมอัตโนมัติ** — ใช้ TensorFlow.js (MoveNet) ตรวจจับโครงร่างกายในเบราว์เซอร์
  แล้วให้คะแนน 0–100 พร้อมคำแนะนำภาษาไทย เช่น "เข้ามาใกล้อีกนิด", "ตั้งกล้องให้ตรง",
  "ขยับไปทางซ้าย" และบอกว่า "✓ มุมเหมาะสม พร้อมถ่าย!"
- ⏱️ **ตั้งเวลาถ่าย** 3/5/10 วินาที เพื่อถ่ายคนเดียวได้สะดวก
- 💾 **บันทึกทุกรูปลงฐานข้อมูล** พร้อมท่า คะแนนมุม และเวลา
- 📈 **หน้าความก้าวหน้า** — จัดกลุ่มรูปตามท่า เรียงตามเวลา ดูพัฒนาการ เปิดดูเต็มจอ และลบได้
- 📱 **รองรับ iOS & PC** — responsive, ติดตั้งเป็น PWA (Add to Home Screen) ได้

## 🧱 เทคโนโลยี (Tech stack)

| ส่วน | เทคโนโลยี |
| --- | --- |
| Framework | Next.js 14 (App Router) + TypeScript + React 18 |
| UI | Tailwind CSS (dark, mobile-first, รองรับ safe-area ของ iPhone) |
| วิเคราะห์ท่า/มุม | TensorFlow.js + MoveNet (รันฝั่งเบราว์เซอร์ทั้งหมด) |
| ฐานข้อมูล | Prisma ORM + SQLite (ค่าเริ่มต้น, ไม่ต้องตั้งเซิร์ฟเวอร์) |
| Auth | jose (JWT) + bcryptjs |
| เก็บรูป | ไฟล์บนดิสก์ใน `data/uploads/` (เก็บ path ไว้ใน DB) |

## 🚀 เริ่มต้นใช้งาน (Getting started)

```bash
# 1) ติดตั้ง dependencies
npm install

# 2) สร้างฐานข้อมูล SQLite + ตาราง
npm run db:push

# 3) (แนะนำ) ตั้งค่า secret สำหรับ JWT
cp .env.example .env
#   แล้วแก้ JWT_SECRET ให้เป็นค่าสุ่มยาว ๆ:  openssl rand -base64 32
#   หมายเหตุ: โหมด dev จะใช้ค่า fallback ให้อัตโนมัติ แต่ production ต้องตั้ง JWT_SECRET

# 4) รันโหมดพัฒนา
npm run dev
# เปิด http://localhost:3000
```

> **กล้องต้องใช้ HTTPS** — เบราว์เซอร์อนุญาตให้เข้าถึงกล้องเฉพาะบน `https://`
> หรือ `http://localhost` เท่านั้น ตอน deploy จริงต้องเปิดผ่าน HTTPS
> โมเดล MoveNet จะถูกดาวน์โหลดในเบราว์เซอร์ครั้งแรก (ต้องต่ออินเทอร์เน็ต)
> หากโหลดโมเดลไม่สำเร็จ แอปยังถ่ายและบันทึกรูปได้ตามปกติ (เพียงไม่มีการวิเคราะห์มุม)

## 📁 โครงสร้างโปรเจกต์

```
src/
├── app/
│   ├── page.tsx               หน้าแรก (landing)
│   ├── login / register       หน้าเข้าสู่ระบบ / สมัคร
│   ├── capture/page.tsx       หน้าถ่ายรูป (กล้อง + วิเคราะห์มุม)
│   ├── progression/page.tsx   หน้าความก้าวหน้า
│   └── api/                   REST API (auth, photos, รูปภาพ)
├── components/
│   ├── PoseCamera.tsx         กล้อง + MoveNet + วิเคราะห์มุมแบบเรียลไทม์
│   ├── ProgressionView.tsx    แกลเลอรีพัฒนาการ
│   └── Nav.tsx
├── lib/
│   ├── auth.ts                JWT / bcrypt / session
│   ├── poseAnalysis.ts        ตรรกะให้คะแนนมุม + รายการท่า
│   ├── prisma.ts / storage.ts ฐานข้อมูล / จัดเก็บรูป
└── middleware.ts             ป้องกันเส้นทางที่ต้องล็อกอิน
prisma/schema.prisma          สคีมา User + Photo
```

## 🔧 การวิเคราะห์มุม (How the angle check works)

`src/lib/poseAnalysis.ts` รับ keypoints (17 จุด) จาก MoveNet แล้วประเมิน:

1. **ตรวจพบร่างกาย** — เห็นไหล่และสะโพกชัดไหม
2. **อยู่ในเฟรม** — ตัวไม่ล้นขอบ หัวไม่โดนตัดบน
3. **ระยะ/ขนาด** — ตัวเต็มเฟรมพอดี ไม่ไกล/ใกล้เกินไป
4. **อยู่กึ่งกลาง** — จัดตัวให้อยู่กลางภาพ
5. **กล้องระดับ** — ไหล่ไม่เอียง (สำหรับท่าหน้า/หลัง)
6. **ทิศทางตรงกับท่า** — หันหน้า/หลัง/ข้าง ให้ตรงกับท่าที่เลือก

รวมเป็นคะแนน 0–100 และจะ "พร้อมถ่าย" เมื่อคะแนน ≥ 80

## 📦 Production

สำหรับใช้งานจริง แนะนำเปลี่ยนฐานข้อมูลเป็น PostgreSQL (แก้ `provider` ใน
`prisma/schema.prisma` เป็น `postgresql` และตั้ง `DATABASE_URL`) และเก็บรูปบน
object storage (เช่น S3/R2) โดยปรับ `src/lib/storage.ts` อย่าลืมตั้ง `JWT_SECRET`

```bash
npm run build && npm start
```
