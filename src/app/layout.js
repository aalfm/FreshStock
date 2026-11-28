import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import ToastProvider from "@/components/ToastProvider";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata = {
  title: "FreshStock UMKM — Manajemen Persediaan & Penjualan FEFO",
  description:
    "Aplikasi web operasional UMKM makanan dan minuman untuk mengelola produk, batch stok, tanggal kedaluwarsa, dan penjualan FEFO.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F7F9F5] text-[#1F2D23] flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
