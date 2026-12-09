import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'NanoArcade 3 + Neon · Creador Instantáneo de Juegos 2D',
  description: 'Crea, juega y comparte juegos 2D con sprites RGBA, Pintor 16x16 y Neon Postgres'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`dark ${inter.variable} ${mono.variable}`}>
      <body className="bg-forge-950 text-zinc-100 font-sans antialiased min-h-screen selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
