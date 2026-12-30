import { redirect } from 'next/navigation'

/** The queue is on /versus and `?quick=1` joins it on arrival. The address stays: people have it bookmarked. */
export default function QueuePage() {
  redirect('/versus?quick=1')
}
