import type { ReactNode } from 'react'

interface LayoutProps {
  children: ReactNode
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-zinc-950">
      <header className="border-b border-zinc-800 px-6 py-4">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Stock Scout
        </h1>
      </header>
      <main className="px-6 py-6">{children}</main>
    </div>
  )
}
