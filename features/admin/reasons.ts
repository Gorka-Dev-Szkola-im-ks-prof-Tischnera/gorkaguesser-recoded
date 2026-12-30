/** Why somebody was reported: the ids POST /api/reports takes, and "chat" from a message in a lobby. */
export const REPORT_REASONS: Record<string, string> = {
  spam: 'Spam',
  offensive_username: 'Obraźliwa nazwa',
  cheating: 'Oszustwo',
  harassment: 'Nękanie',
  chat: 'Czat',
  other: 'Inne',
}
