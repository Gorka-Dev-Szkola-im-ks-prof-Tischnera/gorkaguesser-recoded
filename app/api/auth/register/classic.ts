/**
 * Classic (password) registration is off unless the deploy opts back in.
 *
 * New accounts are made through GorkaAPI with a school address (approved
 * decision 5 in docs/plan/PLAN.md). The form and POST /api/auth/register stay
 * in the code for the day the owner wants them back: `CLASSIC_REGISTRATION=on`.
 * Read per request, never at module scope, so flipping it is a restart, not a
 * rebuild. Old password accounts keep logging in either way; only sign-up is
 * gated.
 *
 * Kept out of route.ts because a route file may only export HTTP handlers and
 * segment config; the register page reads the same switch to hide its form.
 */
export function classicRegistrationEnabled(): boolean {
  return process.env.CLASSIC_REGISTRATION === 'on'
}
