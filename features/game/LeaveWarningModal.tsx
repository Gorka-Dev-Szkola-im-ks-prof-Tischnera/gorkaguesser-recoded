'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle } from 'lucide-react'

interface LeaveWarningModalProps {
  isOpen: boolean
  onCancel: () => void
  onLeave: () => void
}

export function LeaveWarningModal({ isOpen, onCancel, onLeave }: LeaveWarningModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-slate-900 border-2 border-[var(--gg-edge)] rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h2 className="font-bold text-slate-100">Opuścić grę?</h2>
            <p className="text-sm text-slate-400">Stracisz postęp tej rundy.</p>
          </div>
        </div>
        <div className="flex gap-2 mt-2">
          <button
            onClick={onCancel}
            className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-sm hover:bg-slate-700 transition-colors"
          >
            Zostań
          </button>
          <button
            onClick={onLeave}
            className="flex-1 py-2 rounded-xl bg-rose-600 text-white font-semibold text-sm hover:bg-rose-500 transition-colors"
          >
            Wyjdź
          </button>
        </div>
      </div>
    </div>
  )
}

// Hook: intercepts browser back button and shows warning before leaving
export function useLeaveWarning(active: boolean, onLeaveConfirmed: () => void) {
  const [showModal, setShowModal] = useState(false)
  const [pendingLeave, setPendingLeave] = useState(false)

  // Intercept window beforeunload (tab close / refresh)
  useEffect(() => {
    if (!active) return
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [active])

  const requestLeave = useCallback(() => {
    if (!active) {
      onLeaveConfirmed()
      return
    }
    setShowModal(true)
  }, [active, onLeaveConfirmed])

  const handleCancel = useCallback(() => {
    setShowModal(false)
    setPendingLeave(false)
  }, [])

  const handleConfirm = useCallback(() => {
    setShowModal(false)
    onLeaveConfirmed()
  }, [onLeaveConfirmed])

  return { showModal, requestLeave, handleCancel, handleConfirm }
}
