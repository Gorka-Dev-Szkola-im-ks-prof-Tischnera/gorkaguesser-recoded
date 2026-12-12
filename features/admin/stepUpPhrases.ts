/**
 * The words an admin without a password types to confirm an irreversible
 * action (lib/adminAuth.ts verifyStepUp). Plain data, no imports, so the
 * route and the confirm field (StepUpField.tsx) read the same string.
 */
export const STEP_UP_PHRASES = {
  seasonReset: 'ZAKOŃCZ SEZON',
  shopReset: 'NOWA PÓŁKA',
} as const
