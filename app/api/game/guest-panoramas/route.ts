import { NextResponse } from 'next/server'

// This endpoint has been replaced by /api/game/guest/start + /api/game/guest/guess
// which score server-side and never expose coordinates to the client.
export async function GET() {
  return NextResponse.json({ error: 'Gone' }, { status: 410 })
}
