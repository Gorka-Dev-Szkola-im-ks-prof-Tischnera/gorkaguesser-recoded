'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { notFound } from 'next/navigation'
import { Shield, Loader2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import SubmissionsTab from '@/features/moderation/SubmissionsTab'
import ReportsTab from '@/features/moderation/ReportsTab'
import AnnouncementsTab from '@/features/moderation/AnnouncementsTab'
import MessagesTab from '@/features/moderation/MessagesTab'

export default function ModeratePage() {
  const { data: session, status } = useSession()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const threadParam = searchParams.get('thread')
  const [defaultTab, setDefaultTab] = useState('submissions')

  useEffect(() => {
    if (tabParam === 'messages') setDefaultTab('messages')
  }, [tabParam])

  useEffect(() => {
    if (status === 'loading') return
    if (!session?.user.isAdmin && !session?.user.isModerator) {
      notFound()
    }
  }, [session, status])

  if (status === 'loading') return (
    <div className="flex items-center justify-center min-h-screen">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center border border-indigo-500/30">
          <Shield className="h-5 w-5 text-indigo-400" />
        </div>
        <div>
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-slate-50">Moderacja</h1>
          <p className="text-slate-500 text-xs">Panel moderatora</p>
        </div>
      </div>

      <Tabs value={defaultTab} onValueChange={setDefaultTab}>
        <TabsList className="bg-slate-800 border-2 border-[var(--gg-edge)]">
          <TabsTrigger value="submissions" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
            Lokacje
          </TabsTrigger>
          <TabsTrigger value="reports" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
            Zgłoszenia
          </TabsTrigger>
          <TabsTrigger value="messages" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
            Wiadomości
          </TabsTrigger>
          {session?.user.isAdmin && (
            <TabsTrigger value="announcements" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white">
              Ogłoszenia
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="submissions">
          <SubmissionsTab />
        </TabsContent>

        <TabsContent value="reports">
          <ReportsTab />
        </TabsContent>

        <TabsContent value="messages">
          <MessagesTab defaultThreadId={threadParam ? parseInt(threadParam) : undefined} />
        </TabsContent>

        {session?.user.isAdmin && (
          <TabsContent value="announcements">
            <AnnouncementsTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
