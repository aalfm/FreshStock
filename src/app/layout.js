import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import ToastProvider from "@/components/ToastProvider";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata = {
  title: "FreshStock — Manajemen Persediaan Batch & Penjualan FEFO",
  description:
    "Sistem operasional UMKM makanan dan minuman untuk mengelola produk, batch stok, tanggal kedaluwarsa, dan penjualan FEFO secara akurat.",
  icons: {
    icon: [
      { url: "/freshstock-icon.svg", type: "image/svg+xml" },
      { url: "/Logo-FreshStock-gradient.svg", type: "image/svg+xml" },
    ],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F7FAF6] text-[#172B24] flex flex-col">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
