import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import Nav from "@/components/Nav";
import PoseCamera from "@/components/PoseCamera";

export default async function CapturePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  return (
    <>
      <Nav userName={user.name} />
      <main className="mx-auto max-w-xl px-4 py-5">
        <h1 className="mb-1 text-xl font-bold">ถ่ายรูปหุ่น</h1>
        <p className="mb-4 text-sm text-neutral-400">
          เลือกท่า จัดให้ตัวคุณอยู่กลางเฟรม ระบบจะบอกว่ามุมเหมาะสมหรือยัง
        </p>
        <PoseCamera />
      </main>
    </>
  );
}
