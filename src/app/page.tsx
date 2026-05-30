import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";

export default async function Home() {
  const user = await getSessionUser();
  if (user) redirect("/capture");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="space-y-4">
        <div className="text-6xl">🏋️</div>
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
          PhysiqueTrack
        </h1>
        <p className="mx-auto max-w-xl text-lg text-neutral-400">
          ถ่ายรูปโพสกล้ามเนื้อของคุณ พร้อมตัวช่วย{" "}
          <span className="text-brand">จัดมุมกล้องอัตโนมัติ</span>{" "}
          บันทึกทุกรูปและติดตามความก้าวหน้าได้ทั้งบนมือถือและคอมพิวเตอร์
        </p>
      </div>

      <div className="grid w-full max-w-md gap-3 sm:grid-cols-3">
        {[
          { icon: "🤖", title: "วิเคราะห์มุม", desc: "บอกว่ามุมเหมาะสมไหม" },
          { icon: "💾", title: "บันทึกอัตโนมัติ", desc: "เก็บทุกรูปไว้ให้" },
          { icon: "📈", title: "ดูพัฒนาการ", desc: "เทียบหุ่นแต่ละช่วง" },
        ].map((f) => (
          <div key={f.title} className="card text-center">
            <div className="text-3xl">{f.icon}</div>
            <div className="mt-2 font-semibold">{f.title}</div>
            <div className="text-sm text-neutral-400">{f.desc}</div>
          </div>
        ))}
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <Link href="/register" className="btn-primary">
          เริ่มต้นใช้งาน
        </Link>
        <Link href="/login" className="btn-ghost">
          เข้าสู่ระบบ
        </Link>
      </div>
    </main>
  );
}
