'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import { notFound } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GGIcon } from '@/components/gg'
import SubmissionsTab from '@/features/moderation/SubmissionsTab'
import ReportsTab from '@/features/moderation/ReportsTab'
import AnnouncementsTab from '@/features/moderation/AnnouncementsTab'
import MessagesTab from '@/features/moderation/MessagesTab'
import AntiCheatTab from '@/features/moderation/AntiCheatTab'

/** The design's rail button: dashed and quiet until picked, then a hard yellow plate. */
const MOD_TAB = [
  'h-auto flex-none cursor-pointer gap-2 rounded-none border-2 border-transparent px-3 py-2',
  'font-ui text-[13px] font-bold uppercase tracking-[0.5px]',
  'text-[#C2B2D8] dark:text-[#C2B2D8]',
  'transition-all duration-150 hover:text-[var(--gg-pink)] dark:hover:text-[var(--gg-pink)]',
  'data-active:-rotate-1',
  'data-active:border-[var(--gg-edge)] dark:data-active:border-[var(--gg-edge)]',
  'data-active:bg-[var(--gg-yellow)] dark:data-active:bg-[var(--gg-yellow)]',
  'data-active:text-[#141118] dark:data-active:text-[#141118]',
  'group-data-[variant=default]/tabs-list:data-active:shadow-[2px_3px_0_rgb(0_0_0_/_0.45)]',
].join(' ')

export default function ModeratePage() {
  const { data: session, status } = useSession()
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const threadParam = searchParams.get('thread')
  const [defaultTab, setDefaultTab] = useState(tabParam === 'anticheat' ? 'anticheat' : 'submissions')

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
      <Loader2 className="h-8 w-8 animate-spin text-[var(--gg-pink)]" />
    </div>
  )

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 flex-none -rotate-2 items-center justify-center border-[3px] border-[var(--gg-edge)] bg-[var(--gg-cyan)] shadow-[2px_3px_0_var(--gg-shadow)]">
          <GGIcon group="ui" name="shield" size={22} />
        </span>
        <div>
          <h1 className="font-display text-2xl uppercase tracking-[1px] text-[var(--gg-ink)]" style={{ textShadow: '2px 2px 0 var(--gg-purple)' }}>Moderacja</h1>
          <span className="gg-meta">PANEL MODERATORA</span>
        </div>
        <span className="ml-auto inline-flex items-center gap-2 border-2 border-[var(--gg-edge)] bg-[var(--gg-lime)] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[1px] text-[#141118] shadow-[2px_2px_0_var(--gg-shadow)]">
          <span aria-hidden className="h-2 w-2 rounded-full bg-[#141118]" style={{ animation: 'ggpulse 1.6s infinite' }} />
          DYŻUR
        </span>
      </div>

      <Tabs value={defaultTab} onValueChange={setDefaultTab}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-none border-[3px] border-[var(--gg-edge)] bg-[var(--gg-deep)] p-1.5 shadow-[0_0_0_3px_var(--gg-halo),4px_5px_0_var(--gg-shadow)] group-data-horizontal/tabs:h-auto">
          <TabsTrigger value="submissions" className={MOD_TAB}>Lokacje</TabsTrigger>
          <TabsTrigger value="reports" className={MOD_TAB}>Zgłoszenia</TabsTrigger>
          <TabsTrigger value="messages" className={MOD_TAB}>Wiadomości</TabsTrigger>
          <TabsTrigger value="anticheat" className={MOD_TAB}>Anty-bot</TabsTrigger>
          {session?.user.isAdmin && (
            <TabsTrigger value="announcements" className={MOD_TAB}>Ogłoszenia</TabsTrigger>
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

        <TabsContent value="anticheat">
          <AntiCheatTab />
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
