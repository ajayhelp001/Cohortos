import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './globals.css';
import { Notifications } from './shared/feedback';
// Next's inline bootstrap scripts must receive the request-specific CSP nonce.
export const dynamic = 'force-dynamic';
export const viewport: Viewport = { interactiveWidget: 'resizes-content' };
export const metadata: Metadata = {
  title: 'CohortOS',
  description: 'Intelligent Coaching Operating System',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="has-[dialog[open]]:overflow-hidden">
      <body className="font-sans antialiased motion-safe:[&_button]:transition-[background-color,color,border-color,box-shadow,transform] motion-safe:[&_button]:duration-150 motion-safe:[&_button:active:not(:disabled)]:scale-[.98] motion-safe:[&_input]:transition-[border-color,box-shadow] motion-reduce:[&_*]:!transition-none motion-reduce:[&_*]:!animate-none [&_input:autofill]:[box-shadow:inset_0_0_0_1000px_white] [&_input:autofill]:[-webkit-text-fill-color:#0f172a] [&_input:autofill]:caret-slate-900 [&_button:disabled]:cursor-not-allowed [&_button:focus-visible]:outline-indigo-500">
        {children}
        <Notifications />
      </body>
    </html>
  );
}
