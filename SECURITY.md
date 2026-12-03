# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private
vulnerability reporting instead: open the repository's **Security** tab and
choose **Report a vulnerability**. That reaches the maintainers without making
the details public.

Helpful things to include:

- what an attacker can do, and what they need first (an account, a role, nothing);
- the request, socket event or page involved, and steps to reproduce;
- whether you saw it on the live site or only in a local copy.

Please test against your own local copy, not against other players' accounts or
the live database. We will reply as soon as we can, and credit you in the fix
if you would like that.

## Scope notes for contributors

- Never commit secrets. `.env.example` lists every variable; real values live in
  `.env.local` (ignored) or in the hosting platform's settings.
- Anything that grants coins, gems, XP or rating must take its values from the
  server and guard its write against parallel requests (a conditional update
  that throws P2025, or a unique index that throws P2002). Several past bugs
  were "check on a stale read, then write".
- Socket.IO handlers must use `socket.data.userId` / `socket.data.username`
  (set by `lib/socket/auth.ts`), never a username sent by the client.
- IP rate limits must key on `clientIp()` from `lib/rateLimit.ts`, never on the
  first `X-Forwarded-For` entry.
