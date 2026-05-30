import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PhysiqueTrack — บันทึกความก้าวหน้าหุ่นของคุณ",
  description:
    "ถ่ายรูปโพสกล้ามเนื้อพร้อมตัวช่วยจัดมุมกล้องอัตโนมัติ และติดตามความก้าวหน้าได้ทั้งบน iOS และ PC",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PhysiqueTrack",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
