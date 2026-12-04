import type { CSSProperties } from 'react'

/*
 * Profile themes: how a profile page looks when a theme item is equipped.
 *
 * THEMES is keyed by the ShopItem NAME of the theme (User.equippedThemeId ->
 * ShopItem.name -> getProfileTheme). Renaming a theme item in the shop seed or
 * the admin panel silently drops every player who owns it back to DEFAULT, so
 * rename both together.
 *
 * Each theme paints in two places that must show the same thing:
 *   - `backgroundStyle` is a still CSS background. It is the swatch in the
 *     shop, the battle pass and previews.
 *   - `animatedBgClass` names a `gg-bg-*` class in app/globals.css that the
 *     profile page mounts for the moving version (pseudo-element animations,
 *     switched off by reduced motion like every other effect).
 * The remaining fields recolour the cards, banner, badges, avatar ring and XP
 * bar to match. AGENTS.md has the rule a new theme must follow.
 */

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

  // ── Season "2026/2027" animated backgrounds ──────────────────────────────
  'Kosmiczna Mgławica': {
    backgroundStyle: {
      backgroundColor: '#06040e',
      backgroundImage: [
        'radial-gradient(40% 40% at 20% 30%, rgba(124,58,237,0.45), transparent)',
        'radial-gradient(40% 40% at 80% 70%, rgba(219,39,119,0.35), transparent)',
        'radial-gradient(2px 2px at 30% 40%, #fff, transparent)',
        'radial-gradient(2px 2px at 70% 80%, #fff, transparent)',
      ].join(','),
      backgroundSize: '100% 100%, 100% 100%, 120px 120px, 160px 160px',
    },
    animatedBgClass: 'gg-bg-nebula',
    cardBg: 'rgba(8,5,18,0.93)',
    cardBorder: 'rgba(124,58,237,0.45)',
    innerBg: 'rgba(16,10,34,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(76,29,149,0.95),#06040e,rgba(219,39,119,0.45))',
    badgeBg: '#6b21a8',
    badgeText: '#e9d5ff',
    avatarRingColor: 'rgba(168,85,247,0.6)',
    avatarOutlineRing: '#06040e',
    xpColor: '#a855f7',
    accentBg: '#7c3aed',
    accentText: '#ffffff',
  },

  'Gwiezdny Pył': {
    backgroundStyle: {
      backgroundColor: '#020617',
      backgroundImage: [
        'radial-gradient(1.5px 1.5px at 20% 30%, #e2e8f0, transparent)',
        'radial-gradient(1.5px 1.5px at 60% 70%, #cbd5e1, transparent)',
        'radial-gradient(2px 2px at 80% 20%, #fff, transparent)',
        'radial-gradient(1px 1px at 40% 90%, #94a3b8, transparent)',
      ].join(','),
      backgroundSize: '140px 140px, 110px 110px, 200px 200px, 90px 90px',
    },
    animatedBgClass: 'gg-bg-stardust',
    cardBg: 'rgba(2,6,23,0.93)',
    cardBorder: 'rgba(99,102,241,0.35)',
    innerBg: 'rgba(15,23,42,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(30,27,75,0.95),#020617,rgba(30,41,59,0.7))',
    badgeBg: '#312e81',
    badgeText: '#c7d2fe',
    avatarRingColor: 'rgba(148,163,184,0.55)',
    avatarOutlineRing: '#020617',
    xpColor: '#818cf8',
    accentBg: '#4338ca',
    accentText: '#ffffff',
  },

  'Zorza Polarna': {
    backgroundStyle: {
      backgroundColor: '#021410',
      backgroundImage: [
        'radial-gradient(60% 50% at 30% 20%, rgba(20,184,166,0.4), transparent)',
        'radial-gradient(60% 50% at 70% 60%, rgba(52,211,153,0.35), transparent)',
        'radial-gradient(50% 40% at 50% 90%, rgba(129,140,248,0.3), transparent)',
      ].join(','),
      backgroundSize: '100% 100%',
    },
    animatedBgClass: 'gg-bg-aurora',
    cardBg: 'rgba(2,20,16,0.93)',
    cardBorder: 'rgba(20,184,166,0.4)',
    innerBg: 'rgba(6,32,26,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(4,47,46,0.95),#021410,rgba(20,184,166,0.4))',
    badgeBg: '#0f766e',
    badgeText: '#99f6e4',
    avatarRingColor: 'rgba(45,212,191,0.6)',
    avatarOutlineRing: '#021410',
    xpColor: '#2dd4bf',
    accentBg: '#0d9488',
    accentText: '#ffffff',
  },

  'Głębia Oceanu': {
    backgroundStyle: {
      backgroundColor: '#020c1b',
      backgroundImage: [
        'radial-gradient(70% 60% at 50% 0%, rgba(14,165,233,0.4), transparent)',
        'radial-gradient(60% 50% at 20% 100%, rgba(2,132,199,0.35), transparent)',
        'radial-gradient(60% 50% at 90% 80%, rgba(56,189,248,0.25), transparent)',
      ].join(','),
      backgroundSize: '100% 100%',
    },
    animatedBgClass: 'gg-bg-ocean',
    cardBg: 'rgba(2,12,27,0.93)',
    cardBorder: 'rgba(14,165,233,0.4)',
    innerBg: 'rgba(4,22,44,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(7,89,133,0.95),#020c1b,rgba(56,189,248,0.35))',
    badgeBg: '#075985',
    badgeText: '#bae6fd',
    avatarRingColor: 'rgba(56,189,248,0.6)',
    avatarOutlineRing: '#020c1b',
    xpColor: '#38bdf8',
    accentBg: '#0284c7',
    accentText: '#ffffff',
  },

  'Neonowa Siatka': {
    backgroundStyle: {
      backgroundColor: '#0a0118',
      backgroundImage: [
        'linear-gradient(rgba(217,70,239,0.18) 1px, transparent 1px)',
        'linear-gradient(90deg, rgba(34,211,238,0.18) 1px, transparent 1px)',
        'radial-gradient(70% 60% at 50% 0%, rgba(168,85,247,0.3), transparent)',
      ].join(','),
      backgroundSize: '40px 40px, 40px 40px, 100% 100%',
    },
    animatedBgClass: 'gg-bg-neongrid',
    cardBg: 'rgba(10,1,24,0.93)',
    cardBorder: 'rgba(217,70,239,0.4)',
    innerBg: 'rgba(20,5,40,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(112,26,117,0.95),#0a0118,rgba(34,211,238,0.35))',
    badgeBg: '#a21caf',
    badgeText: '#f5d0fe',
    avatarRingColor: 'rgba(217,70,239,0.6)',
    avatarOutlineRing: '#0a0118',
    xpColor: '#d946ef',
    accentBg: '#c026d3',
    accentText: '#ffffff',
  },

  // ── Season "2026/2027", the second half of the track (levels 51–100) ──────
  // Each of these is paired with a frame of the same element further along the
  // track, so a player who takes the whole run ends up with matching sets
  // rather than a random pile.
  'Wulkaniczna Otchłań': {
    backgroundStyle: {
      backgroundColor: '#0c0503',
      backgroundImage: [
        'radial-gradient(70% 50% at 50% 100%, rgba(234,88,12,0.5), transparent)',
        'radial-gradient(40% 30% at 20% 90%, rgba(220,38,38,0.4), transparent)',
        'repeating-linear-gradient(115deg, rgba(251,146,60,0.08) 0 2px, transparent 2px 26px)',
      ].join(','),
      backgroundSize: '100% 100%, 100% 100%, 100% 100%',
    },
    animatedBgClass: 'gg-bg-magma',
    cardBg: 'rgba(12,5,3,0.94)',
    cardBorder: 'rgba(234,88,12,0.42)',
    innerBg: 'rgba(28,12,6,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(124,45,18,0.95),#0c0503,rgba(234,88,12,0.4))',
    badgeBg: '#9a3412',
    badgeText: '#fed7aa',
    avatarRingColor: 'rgba(249,115,22,0.65)',
    avatarOutlineRing: '#0c0503',
    xpColor: '#f97316',
    accentBg: '#c2410c',
    accentText: '#ffedd5',
  },

  'Cyfrowy Deszcz': {
    backgroundStyle: {
      backgroundColor: '#01130a',
      backgroundImage: [
        'repeating-linear-gradient(180deg, rgba(34,197,94,0.22) 0 12px, transparent 12px 34px)',
        'repeating-linear-gradient(90deg, rgba(34,197,94,0.09) 0 1px, transparent 1px 14px)',
        'radial-gradient(80% 60% at 50% 0%, rgba(22,163,74,0.28), transparent)',
      ].join(','),
      backgroundSize: '14px 200px, 14px 100%, 100% 100%',
    },
    animatedBgClass: 'gg-bg-datarain',
    cardBg: 'rgba(1,19,10,0.94)',
    cardBorder: 'rgba(34,197,94,0.4)',
    innerBg: 'rgba(4,32,18,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(5,46,22,0.95),#01130a,rgba(34,197,94,0.32))',
    badgeBg: '#166534',
    badgeText: '#bbf7d0',
    avatarRingColor: 'rgba(34,197,94,0.6)',
    avatarOutlineRing: '#01130a',
    xpColor: '#22c55e',
    accentBg: '#15803d',
    accentText: '#dcfce7',
  },

  'Burzowy Front': {
    backgroundStyle: {
      backgroundColor: '#070a12',
      backgroundImage: [
        'radial-gradient(90% 60% at 50% 0%, rgba(148,163,184,0.22), transparent)',
        'radial-gradient(60% 40% at 20% 30%, rgba(56,189,248,0.18), transparent)',
        'repeating-linear-gradient(75deg, rgba(226,232,240,0.05) 0 1px, transparent 1px 9px)',
      ].join(','),
      backgroundSize: '100% 100%, 100% 100%, 100% 100%',
    },
    animatedBgClass: 'gg-bg-storm',
    cardBg: 'rgba(7,10,18,0.94)',
    cardBorder: 'rgba(148,163,184,0.35)',
    innerBg: 'rgba(18,24,38,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(30,41,59,0.95),#070a12,rgba(56,189,248,0.28))',
    badgeBg: '#334155',
    badgeText: '#e2e8f0',
    avatarRingColor: 'rgba(250,204,21,0.55)',
    avatarOutlineRing: '#070a12',
    xpColor: '#facc15',
    accentBg: '#475569',
    accentText: '#f8fafc',
  },

  'Runiczna Komnata': {
    backgroundStyle: {
      backgroundColor: '#0b0a09',
      backgroundImage: [
        'repeating-linear-gradient(0deg, rgba(120,113,108,0.16) 0 2px, transparent 2px 64px)',
        'repeating-linear-gradient(90deg, rgba(120,113,108,0.16) 0 2px, transparent 2px 64px)',
        'radial-gradient(45% 45% at 50% 50%, rgba(34,211,238,0.22), transparent)',
      ].join(','),
      backgroundSize: '64px 64px, 64px 64px, 60% 60%',
      backgroundPosition: '0 0, 0 0, 50% 50%',
    },
    animatedBgClass: 'gg-bg-runic',
    cardBg: 'rgba(11,10,9,0.94)',
    cardBorder: 'rgba(34,211,238,0.32)',
    innerBg: 'rgba(28,25,23,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(41,37,36,0.95),#0b0a09,rgba(34,211,238,0.28))',
    badgeBg: '#155e75',
    badgeText: '#a5f3fc',
    avatarRingColor: 'rgba(34,211,238,0.55)',
    avatarOutlineRing: '#0b0a09',
    xpColor: '#22d3ee',
    accentBg: '#0e7490',
    accentText: '#ecfeff',
  },

  'Złoty Świt': {
    backgroundStyle: {
      backgroundColor: '#140c02',
      backgroundImage: [
        'radial-gradient(80% 55% at 50% 100%, rgba(251,191,36,0.4), transparent)',
        'radial-gradient(50% 35% at 15% 15%, rgba(253,224,71,0.22), transparent)',
        'repeating-linear-gradient(102deg, rgba(253,224,71,0.1) 0 3px, transparent 3px 46px)',
      ].join(','),
      backgroundSize: '100% 100%, 100% 100%, 240px 100%',
    },
    animatedBgClass: 'gg-bg-dawn',
    cardBg: 'rgba(20,12,2,0.94)',
    cardBorder: 'rgba(245,158,11,0.42)',
    innerBg: 'rgba(41,25,4,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(120,53,15,0.95),#140c02,rgba(253,224,71,0.35))',
    badgeBg: '#b45309',
    badgeText: '#fef3c7',
    avatarRingColor: 'rgba(251,191,36,0.65)',
    avatarOutlineRing: '#140c02',
    xpColor: '#fbbf24',
    accentBg: '#d97706',
    accentText: '#fffbeb',
  },

  'Mityczny Panteon': {
    backgroundStyle: {
      backgroundColor: '#0a0616',
      backgroundImage: [
        'radial-gradient(60% 45% at 50% 0%, rgba(251,191,36,0.3), transparent)',
        'radial-gradient(55% 45% at 15% 85%, rgba(168,85,247,0.32), transparent)',
        'radial-gradient(55% 45% at 85% 85%, rgba(56,189,248,0.24), transparent)',
        'radial-gradient(1.5px 1.5px at 30% 40%, #fffbeb, transparent)',
      ].join(','),
      backgroundSize: '100% 100%, 100% 100%, 100% 100%, 130px 130px',
    },
    animatedBgClass: 'gg-bg-pantheon',
    cardBg: 'rgba(10,6,22,0.94)',
    cardBorder: 'rgba(251,191,36,0.4)',
    innerBg: 'rgba(24,14,44,0.9)',
    bannerGradient: 'linear-gradient(to right,rgba(76,29,149,0.95),#0a0616,rgba(251,191,36,0.4))',
    badgeBg: '#7c3aed',
    badgeText: '#fef3c7',
    avatarRingColor: 'rgba(251,191,36,0.7)',
    avatarOutlineRing: '#0a0616',
    xpColor: '#fbbf24',
    accentBg: '#a16207',
    accentText: '#fffbeb',
  },
}

export function getProfileTheme(themeName?: string | null): ProfileThemeConfig {
  if (!themeName) return DEFAULT
  return THEMES[themeName] ?? DEFAULT
}
