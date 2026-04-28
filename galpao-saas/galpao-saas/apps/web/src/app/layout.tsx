import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GalpãoSaaS',
  description: 'Atendimento comercial via WhatsApp',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
