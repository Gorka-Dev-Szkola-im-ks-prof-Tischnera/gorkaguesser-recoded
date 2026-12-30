'use client'

import { useId, useState } from 'react'

/**
 * A line of text without a save button: it is saved when the player leaves it or presses Enter, and Escape puts the old one back.
 * What the server refuses stays in the field, with the reason under it. Give it `key={value}`, so it starts again from what was saved.
 */
export function SelfSaving({ name, value, max, at = false, placeholder, onSave }: { name: string; value: string; max: number; /** an "@" in front */ at?: boolean; placeholder: string; /** resolves with the reason it was refused, or null */ onSave: (text: string) => Promise<string | null> }) {
  const id = useId()
  const clean = (text: string) => (at ? text.replace(/^[@\s]+/, '') : text)
  const [text, setText] = useState(() => clean(value))
  const [no, setNo] = useState<string | null>(null)
  const save = async () => {
    if (text.trim() !== clean(value)) setNo(await onSave(text.trim()))
  }
  return (
    <div className="fl">
      <label htmlFor={id}>{name}</label>
      <span className="field">
        {at && <i aria-hidden>@</i>}
        <input
          id={id}
          type="text"
          value={text}
          maxLength={max}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-invalid={no !== null || undefined}
          aria-describedby={no ? `${id}no` : undefined}
          onChange={(e) => {
            setText(clean(e.target.value))
            setNo(null)
          }}
          onBlur={() => void save()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key !== 'Escape') return
            e.stopPropagation()
            setText(clean(value))
            setNo(null)
          }}
        />
      </span>
      {no && <small id={`${id}no`} role="alert" className="wp6-no-text">{no}</small>}
    </div>
  )
}
