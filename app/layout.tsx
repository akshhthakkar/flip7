import type { Metadata } from 'next';
import { Outfit, Oswald } from 'next/font/google';
import './globals.css';
import { FirebaseProvider } from '@/components/providers/FirebaseProvider';
import { ToastContainer } from '@/components/ui/Toast';
import { RulesModal } from '@/components/game/RulesModal';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-outfit',
});

const oswald = Oswald({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-oswald',
});

export const metadata: Metadata = {
  title: 'Risk Relay — Multiplayer Push-Your-Luck Card Game',
  description:
    'Create a private room and play Risk Relay with 2 to 7 friends. Vintage Art Deco cards, power plays, and real-time multiplayer.',
  openGraph: {
    title: 'Risk Relay — Multiplayer Push-Your-Luck Card Game',
    description:
      'Create a private room and play Risk Relay with 2 to 7 friends. Vintage Art Deco cards, power plays, and real-time multiplayer.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Risk Relay — Multiplayer Push-Your-Luck Card Game',
    description:
      'Create a private room and play Risk Relay with 2 to 7 friends.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${oswald.variable}`}>
      <body
        suppressHydrationWarning
        className="font-sans table-felt min-h-screen text-white antialiased selection:bg-[#D9AE63]/30 selection:text-white"
      >
        <div className="felt-grain pointer-events-none fixed inset-0 z-0" aria-hidden="true" />
        <FirebaseProvider>
          <div className="relative z-10 min-h-screen flex flex-col">
            {children}
          </div>
          <RulesModal />
          <ToastContainer />
        </FirebaseProvider>
      </body>
    </html>
  );
}
