// Web Push dispatcher. Woken every minute by Supabase pg_cron (with a shared secret).
// It never sees notification text: payloads were sealed on the user's device and are opened by the service worker.
import * as webpushNs from 'web-push'
const webpush: any = (webpushNs as any).default ?? webpushNs

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY!
const SECRET = process.env.PUSH_SECRET!

async function rpc(fn: string, args: Record<string, unknown>) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`)
  return r.status === 204 ? null : r.json()
}

export async function POST(req: Request) {
  if (!SECRET || req.headers.get('x-push-secret') !== SECRET) { console.warn('push-dispatch: forbidden', { hasSecret: !!SECRET }); return new Response('forbidden', { status: 403 }) }
  webpush.setVapidDetails('https://hamssa-navy.vercel.app', process.env.VITE_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
  const rows: { job_id: string; user_id: string; payload: string; tag: string | null; endpoint: string; p256dh: string; auth: string }[] =
    (await rpc('claim_due_push_jobs', { p_secret: SECRET })) || []
  let sent = 0, dropped = 0, failed = 0
  await Promise.all(rows.map(async r => {
    try {
      await webpush.sendNotification(
        { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
        JSON.stringify({ id: r.job_id, uid: r.user_id, payload: r.payload, tag: r.tag }),
        { TTL: 1800, urgency: 'high', topic: (r.tag || r.job_id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) },
      )
      sent++
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) { await rpc('drop_push_subscription', { p_secret: SECRET, p_endpoint: r.endpoint }); dropped++ }
      else { failed++; console.warn('push-failed', JSON.stringify({ host: new URL(r.endpoint).host, status: e?.statusCode, body: String(e?.body || e?.message || '').slice(0, 200) })) }
    }
  }))
  console.log('push-dispatch', JSON.stringify({ jobs: rows.length, sent, dropped, failed }))
  return Response.json({ jobs: rows.length, sent, dropped, failed })
}
export function GET() { return new Response('ok') }
