'use client'

import { useState } from 'react'

/** Puts a hex code on the clipboard and says so for a moment. */
export default function CopyHex({ hex, on }: { hex: string; on: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(hex.toUpperCase())
      setCopied(true)
      setTimeout(() => setCopied(false), 1400)
    } catch {
      // Clipboard can be blocked (insecure origin, permissions). The hex is on
      // the swatch anyway, so there is nothing to recover.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Skopiuj ${hex.toUpperCase()}`}
      className="cursor-pointer border-2 border-current bg-transparent px-2 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[1px] transition-transform hover:-translate-y-px"
      style={{ color: on }}
    >
      <span aria-live="polite">{copied ? 'Skopiowano' : hex.toUpperCase()}</span>
    </button>
  )
}
