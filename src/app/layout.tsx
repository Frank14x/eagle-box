import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { PwaInstallNotice } from "@/components/pwa-install-notice";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Eagle Box | CrossFit", template: "%s | Eagle Box" },
  description: "Membresía, asistencia, retos, entrenamientos y logros de Eagle Box.",
  applicationName: "Eagle Box",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Eagle Box", statusBarStyle: "black-translucent" },
  icons: { icon: "/favicon.ico", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#FF0000",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="dark">
      <body>
        {children}
        <Toaster theme="dark" richColors position="top-center" />
        <PwaInstallNotice />
      </body>
    </html>
  );
}
