import type { CSSProperties } from 'react'

export interface ProfileThemeConfig {
  backgroundStyle: CSSProperties
  /** Optional CSS class that adds pseudo-element animations to the background layer */
  animatedBgClass?: string
  cardBg: string
  cardBorder: string
  innerBg: string
  bannerGradient: string
  badgeBg: string
  badgeText: string
  avatarRingColor: string
  avatarOutlineRing: string
  xpColor: string
  accentBg: string
  accentText: string
}

const DEFAULT: ProfileThemeConfig = {
  backgroundStyle: { backgroundColor: '#020617' },
  cardBg: '#0f172a',
  cardBorder: 'rgba(30,41,59,0.4)',
  innerBg: '#1e293b',
  bannerGradient: 'linear-gradient(to right,rgba(30,27,75,0.8),#0f172a,rgba(46,16,101,0.6))',
  badgeBg: '#4f46e5',
  badgeText: '#ffffff',
  avatarRingColor: 'rgba(99,102,241,0.5)',
  avatarOutlineRing: '#020617',
  xpColor: '#6366f1',
  accentBg: '#6d28d9',
  accentText: '#ffffff',
}

const THEMES: Record<string, ProfileThemeConfig> = {
  'Ciemny Motyw': {
    backgroundStyle: {
      backgroundColor: '#0f0f0f',
      backgroundImage: [
        'repeating-conic-gradient(from 30deg,#0000 0 120deg,#2e2e2e 0 180deg)',
        'repeating-conic-gradient(from 30deg,#141414 0 60deg,#383838 0 120deg,#2e2e2e 0 180deg)',
      ].join(','),
      backgroundSize: '150px 87px',
      backgroundPosition: '75px 43px, 0 0',
    },
    cardBg: 'rgba(14,14,14,0.93)',
    cardBorder: 'rgba(80,80,84,0.5)',
    innerBg: 'rgba(28,28,28,0.9)',
    bannerGradient: 'linear-gradient(to right,#02040a,#0f0f0f,#0a0a0a)',
    badgeBg: '#312e81',
    badgeText: '#c7d2fe',
    avatarRingColor: 'rgba(99,102,241,0.6)',
    avatarOutlineRing: '#0f0f0f',
    xpColor: '#6366f1',
    accentBg: '#4f46e5',
    accentText: '#ffffff',
  },

  'Neonowy Motyw': {
    backgroundStyle: {
      backgroundColor: '#020d05',
      backgroundImage: [
        'radial-gradient(100% 100% at 100% 0,#020d05 4%,#065f46 4% 14%,#020d05 14% 24%,#065f46 22% 34%,#020d05 34% 44%,#065f46 44% 56%,#020d05 56% 66%,#065f46 66% 76%,#020d05 76% 86%,#065f46 86% 96%,#0008 96%,#0000)',
        'radial-gradient(100% 100% at 0 100%,#0000,#0008 4%,#065f46 4% 14%,#020d05 14% 24%,#065f46 22% 34%,#020d05 34% 44%,#065f46 44% 56%,#020d05 56% 66%,#065f46 66% 76%,#020d05 76% 86%,#065f46 86% 96%,#020d05 96%)',
      ].join(','),
      backgroundSize: '100px 100px',
    },
    cardBg: 'rgba(3,14,6,0.93)',
    cardBorder: 'rgba(6,95,70,0.55)',
    innerBg: 'rgba(5,25,12,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(2,44,22,0.95),#020d05,rgba(4,60,30,0.7))',
    badgeBg: '#065f46',
    badgeText: '#6ee7b7',
    avatarRingColor: 'rgba(16,185,129,0.6)',
    avatarOutlineRing: '#020d05',
    xpColor: '#10b981',
    accentBg: '#059669',
    accentText: '#ffffff',
  },

  'Sakura Motyw': {
    backgroundStyle: {
      backgroundColor: '#150310',
      backgroundImage: [
        'radial-gradient(25% 25% at 25% 25%,rgba(21,3,16,0.95) 99%,#0000 101%)',
        'radial-gradient(25% 25% at 25% 25%,rgba(21,3,16,0.95) 99%,#0000 101%)',
        'radial-gradient(50% 50%,rgba(244,114,182,0.55) 98%,#0000)',
        'repeating-conic-gradient(rgba(244,114,182,0.35) 0 50%,#150310 0 100%)',
      ].join(','),
      backgroundSize: '100px 100px, 100px 100px, 50px 50px, 100px 50px',
      backgroundPosition: '50px 50px, 0 0, 0 0, 25px 0',
    },
    cardBg: 'rgba(20,3,12,0.93)',
    cardBorder: 'rgba(244,114,182,0.22)',
    innerBg: 'rgba(36,6,20,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(60,5,30,0.95),#150310,rgba(100,15,50,0.7))',
    badgeBg: '#9d174d',
    badgeText: '#fbcfe8',
    avatarRingColor: 'rgba(244,114,182,0.55)',
    avatarOutlineRing: '#150310',
    xpColor: '#f472b6',
    accentBg: '#be185d',
    accentText: '#ffffff',
  },

  'Kosmos Motyw': {
    backgroundStyle: {
      backgroundColor: '#06040e',
      backgroundImage: [
        'radial-gradient(5px 5px at 25% 25%, rgba(168,85,247,0.65) 100%, transparent 100%)',
        'radial-gradient(5px 5px at 75% 75%, rgba(99,102,241,0.55) 100%, transparent 100%)',
      ].join(','),
      backgroundSize: '96px 55px',
    },
    cardBg: 'rgba(8,5,18,0.93)',
    cardBorder: 'rgba(88,28,135,0.5)',
    innerBg: 'rgba(14,10,30,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(46,16,101,0.95),#06040e,rgba(30,27,75,0.7))',
    badgeBg: '#6b21a8',
    badgeText: '#e9d5ff',
    avatarRingColor: 'rgba(168,85,247,0.6)',
    avatarOutlineRing: '#06040e',
    xpColor: '#a855f7',
    accentBg: '#7c3aed',
    accentText: '#ffffff',
  },

  'Złoty Motyw': {
    backgroundStyle: {
      backgroundColor: '#0f0b00',
      backgroundImage: [
        'linear-gradient(45deg, rgba(251,191,36,0.5) 12%, transparent 0, transparent 88%, rgba(120,53,15,0.5) 0)',
        'linear-gradient(135deg, transparent 37%, rgba(120,53,15,0.6) 0, rgba(120,53,15,0.6) 63%, transparent 0)',
        'linear-gradient(45deg, transparent 37%, rgba(251,191,36,0.5) 0, rgba(251,191,36,0.5) 63%, transparent 0)',
      ].join(','),
      backgroundSize: '80px 80px',
    },
    cardBg: 'rgba(18,14,0,0.93)',
    cardBorder: 'rgba(180,120,15,0.42)',
    innerBg: 'rgba(35,25,0,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(69,26,3,0.95),#0f0b00,rgba(113,63,18,0.7))',
    badgeBg: '#92400e',
    badgeText: '#fde68a',
    avatarRingColor: 'rgba(245,158,11,0.6)',
    avatarOutlineRing: '#0f0b00',
    xpColor: '#f59e0b',
    accentBg: '#b45309',
    accentText: '#fef3c7',
  },

  'Mroczna Siatka': {
    backgroundStyle: {
      backgroundColor: '#191a1a',
      backgroundImage: [
        'linear-gradient(0deg,transparent 24%,rgba(114,114,114,0.3) 25%,rgba(114,114,114,0.3) 26%,transparent 27%,transparent 74%,rgba(114,114,114,0.3) 75%,rgba(114,114,114,0.3) 76%,transparent 77%,transparent)',
        'linear-gradient(90deg,transparent 24%,rgba(114,114,114,0.3) 25%,rgba(114,114,114,0.3) 26%,transparent 27%,transparent 74%,rgba(114,114,114,0.3) 75%,rgba(114,114,114,0.3) 76%,transparent 77%,transparent)',
      ].join(','),
      backgroundSize: '55px 55px',
    },
    cardBg: 'rgba(22,23,23,0.93)',
    cardBorder: 'rgba(103,232,249,0.2)',
    innerBg: 'rgba(38,40,40,0.9)',
    bannerGradient: 'linear-gradient(to right,#050808,#191a1a,#0d1010)',
    badgeBg: '#164e63',
    badgeText: '#a5f3fc',
    avatarRingColor: 'rgba(103,232,249,0.55)',
    avatarOutlineRing: '#191a1a',
    xpColor: '#67e8f9',
    accentBg: '#0e7490',
    accentText: '#ffffff',
  },

  'Głęboki Szkarłat': {
    backgroundStyle: {
      backgroundColor: '#d36164',
      backgroundImage: [
        'radial-gradient(25px at calc(100% + calc(25px * 0.866)) 50%, #762b52 99%, transparent 101%)',
        'radial-gradient(25px at calc(100% + calc(25px * 0.866)) 50%, #762b52 99%, transparent 101%)',
        'radial-gradient(25px at 100% 50%, #d36164 99%, transparent 101%)',
        'radial-gradient(25px, #762b52 99%, transparent 101%)',
        'radial-gradient(25px, #d36164 99%, transparent 101%)',
        'radial-gradient(25px at 100% 100%, #762b52 99%, transparent 101%)',
        'radial-gradient(25px at 0% 50%, #762b52 99%, transparent 101%)',
        'radial-gradient(25px, #d36164 99%, transparent 101%)',
        'radial-gradient(25px, #762b52 99%, transparent 101%)',
        'radial-gradient(25px at 100% 50%, #d36164 99%, transparent 101%)',
        'radial-gradient(25px, #762b52 99%, transparent 101%)',
        'radial-gradient(25px, #d36164 99%, transparent 101%)',
        'radial-gradient(25px, #762b52 99%, transparent 101%)',
        'radial-gradient(25px, #d36164 99%, transparent 101%)',
        'radial-gradient(25px, #762b52 99%, transparent 101%)',
      ].join(','),
      backgroundPosition: [
        '0 -62.5px',
        '-43.3px 12.5px',
        '0 -50px',
        '21.65px -62.5px',
        '21.65px 62.5px',
        '0 -25px',
        '0 -100px',
        '-21.65px -87.5px',
        '-21.65px -62.5px',
        '-43.3px 25px',
        '-21.65px 12.5px',
        '-21.65px -12.5px',
        '0 -25px',
        '21.65px -12.5px',
        '21.65px 12.5px',
      ].join(','),
      backgroundSize: '86.6px 150px',
    },
    cardBg: 'rgba(30,8,14,0.94)',
    cardBorder: 'rgba(118,43,82,0.5)',
    innerBg: 'rgba(50,15,25,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(118,43,82,0.95),#200810,rgba(211,97,100,0.4))',
    badgeBg: '#762b52',
    badgeText: '#fecdd3',
    avatarRingColor: 'rgba(211,97,100,0.7)',
    avatarOutlineRing: '#200810',
    xpColor: '#f43f5e',
    accentBg: '#9f1239',
    accentText: '#fecdd3',
  },
}

export function getProfileTheme(themeName?: string | null): ProfileThemeConfig {
  if (!themeName) return DEFAULT
  return THEMES[themeName] ?? DEFAULT
}
