'use client'

import { createContext, useContext } from 'react'

/**
 * What the server already knows about a public profile (app/(app)/profile/
 * [username]/layout.tsx): enough for the page's first HTML to carry a real
 * header (h1 with the name, the @handle and the level) while the full
 * profile loads in the browser. That first HTML is what a crawler reads.
 */
export interface ProfileSeed {
  username: string
  name: string
  level: number
  totalScore: number
  wins: number
}

const ProfileSeedContext = createContext<ProfileSeed | null>(null)

export function ProfileSeedProvider({ seed, children }: { seed: ProfileSeed | null; children: React.ReactNode }) {
  return <ProfileSeedContext.Provider value={seed}>{children}</ProfileSeedContext.Provider>
}

export function useProfileSeed(): ProfileSeed | null {
  return useContext(ProfileSeedContext)
}
