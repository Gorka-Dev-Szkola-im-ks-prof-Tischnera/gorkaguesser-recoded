# GorkaAPI school login

Players can sign in with their school GorkaAPI account (the school's own login
service at [gorkaapi.pl](https://gorkaapi.pl)). The feature is configured
entirely through the environment. Leave the variables unset and it is simply
off: no button on `/login`, no section in the profile, and
`/api/auth/gorkaapi/*` answers as disabled. Accounts already linked keep their
link and can still unlink it.

```env
GORKAAPI_ISSUER="https://gorkaapi.pl"
GORKAAPI_CLIENT_ID="<client id issued by GorkaAPI>"
GORKAAPI_CLIENT_SECRET="<client secret issued by GorkaAPI>"
# Optional. Defaults to ${NEXT_PUBLIC_SITE_URL}/api/auth/gorkaapi/callback.
GORKAAPI_REDIRECT_URI="http://localhost:3000/api/auth/gorkaapi/callback"
```

`GORKAAPI_ISSUER` is the provider's origin with no trailing slash. It has to
match GorkaAPI's own `ISSUER_URL` byte for byte: the callback compares it
against the `iss` the provider returns, so a different spelling of the same
server is rejected. `GORKAAPI_REDIRECT_URI` only needs setting when the value
registered with GorkaAPI differs from the default, which happens when
`NEXT_PUBLIC_SITE_URL` does not name the origin the browser actually reaches.

## How the flow runs

On a desktop the flow runs in a popup and reports back to the page that opened
it. On a phone it takes over the tab instead: `window.open` there makes a tab,
not a window, and the tab left behind is frozen or discarded before the result
reaches it. So the flow comes back through a redirect, and lands on the page
the player was going to anyway. Both paths end on `/gorkaapi/done`, which is
also where a blocked popup lands.

The "are you sure" step belongs to GorkaAPI, not to this app. It names the app
asking and the account it would use, and nothing is handed over until the
player presses the button on that page, so there is deliberately no
confirmation of our own in front of it.

## Who gets an account

An account is found by `sub` and by nothing else. Somebody who is linked already
gets in whatever the other claims say. For a `sub` we have not seen,
`resolveLoginUser()` in `lib/gorkaapi/accounts.ts` makes an account when the
school has checked one of two things:

| What `/userinfo` says | What happens |
|---|---|
| `email` with `email_verified: true` | A new account with that address. When the address belongs to an account here: `email_taken`, never a merge |
| no verified `email`, `class_verified: true` | A new account without an address |
| neither | `missing_claims` |

The second row is a student who made the GorkaAPI account through Librus: no
`email` and no `email_verified` at all, and `class_verified` says that Librus
confirmed the class this school year. A provider that does not send
`class_verified` yet counts as `false`.

"No address" is `User.email = NULL`, never an empty or a made-up one.
`emailVerified` is true for these accounts, because there is nothing to confirm,
so the three-day lock in `proxy.ts` never closes on them. Code that reads
`user.email` has to say what happens without it: no mail goes out, the reminder
in the admin panel skips them, and the settings offer "Dodaj".

`npx tsx lib/gorkaapi/dev/accounts.ts` checks all of this against a local
database.

## Registering the client

Register the client on the GorkaAPI side with both callbacks, so one row serves
development and production. This script lives in the **GorkaAPI repository**,
not in this one:

```bash
tsx scripts/seed-test-client.ts gorkaguesser "Górka Guesser" \
  http://localhost:3000/api/auth/gorkaapi/callback \
  https://gorkaguesser.pl/api/auth/gorkaapi/callback
```

## The button is missing

That is what an unconfigured deploy looks like. It is deliberate, but it means
a half-finished setup is silent. The three variables have to be present in the
environment the server runs with, not only in the build. Ask the running app:

```bash
curl -si "https://gorkaguesser.pl/api/auth/gorkaapi/start?intent=login&run=probe0001&returnTo=%2F&display=popup" | grep -i location
```

A `location` carrying `code=disabled` means the variables are not reaching the
server. A `location` pointing at `GORKAAPI_ISSUER`'s `/authorize` means the
feature is on, and anything still wrong is further down the flow. The probe
needs no session, so it works from anywhere.
