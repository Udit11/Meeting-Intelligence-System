import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Meeting Intelligence System',
  description: 'Convert meeting transcripts into structured project plans',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Navbar
          title="Meeting Intelligence"
          items={[]}
        />
        <main className="min-h-screen bg-neutral-50">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  )
}