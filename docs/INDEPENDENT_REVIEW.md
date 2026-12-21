# Independent review: `multi-user`

Reviewed `main...multi-user` (up to commit 1393973) against `docs/REVIEW.md`: the five passes (bugs, security, spec and plan, undocumented behaviour, STANDARDS.md). As asked, style was skipped. I read the whole diff, `intent.md`, `plan.md` and the area files the change touches. I did not run `npm run check` or the tests, because `npm test` rewrites screenshots and this review changes no files other than this one.

**Verdict:** one Important finding blocks the merge. The rest of the change is in good shape. Sign-in is enforced on every `/api` route, and a test walks every route to prove it. The author fields can't be set from a request body. The test stand-in and the e2e reset route both refuse to start next to real settings. The seed hides the database password and won't wipe Postgres without `--yes`. The delete order is safe now that Postgres enforces the new foreign keys. The tests match the plan's proof list.

## Important

### 1. Two open tabs sign the person out, and Sign out doesn't reach other tabs

`frontend/src/lib/auth.ts`: `createAuthStore` reads the saved session from storage only once, in `start()`. After that each tab keeps its own copy in memory and never looks at storage again. There's no `storage` event listener.

Supabase rotates refresh tokens: each one works once. Reusing an old one (outside the short reuse window) is refused, and by default it also revokes the whole session.

What happens with two tabs open:

1. Tab A renews near the hour mark and saves the new tokens to storage.
2. Tab B still holds the old refresh token in memory. On its next request after expiry it renews with that token. Supabase answers 400.
3. `renew` treats that as rejected, so tab B calls `set(null)`. That signs tab B out and also removes the shared saved session, so tab A is signed out on its next reload. With reuse detection on, Supabase has also revoked tab A's session, so tab A is signed out at its next renewal too.

So anyone with two tabs open is signed out about once an hour. That breaks criterion 2 ("Signed in, everything works as before"; the old app worked in any number of tabs) and `auth.md`'s "The session survives a reload and closing the tab".

The same gap works the other way. **Sign out** in one tab leaves every other tab showing the app and its data until that tab's access token expires (up to an hour). `auth.md` says Sign out "ends the session".

The tests can't catch this: `e2e/fake_auth.py` hands out a fixed refresh token (`refresh:<email>`) that never rotates.

**Fix:** before renewing, read storage again and use a newer saved session if there is one. Also listen for the `storage` event, so a renewal or a sign-out in one tab reaches the others. Make the stand-in rotate its refresh tokens and refuse a used one, then add an e2e test with two pages in one context.

## Other findings

These don't meet the policy's Important bar, but each is worth fixing before or soon after the merge.

### Bugs

**2. The "Searching…" text shows a broken character.** `frontend/src/components/SearchBox.tsx:188` holds a single byte `0x85` (the Windows-1252 code for "…"), which isn't valid UTF-8. Vite reads the file as UTF-8, so every search shows "Searching�" until results arrive. The same byte is in a comment in `frontend/src/components/Timeline.tsx:33`, where it does no harm. No test checks the waiting text, and Prettier and ESLint don't flag the byte. The fix is to replace it with a real UTF-8 "…" (U+2026) in both files.

**3. A slow Supabase blocks every request for up to 30 seconds.** `backend/app/auth.py:76` builds `PyJWKClient` with its default 30-second timeout. Fetching the keys happens under the client's lock. On a cold start, or when the cached keys have expired, a slow or unreachable Supabase makes every request wait in turn, up to 30 s each, before the 503. Render's free plan restarts the service often, so cold starts are common. A timeout of a few seconds (`timeout=5`) would make the 503 that `auth.md` describes show up promptly.

### Security

**4. The Vite prefix exposes every `SUPABASE_*` setting, not just the two the browser needs.** `frontend/vite.config.ts` sets `envPrefix: ["SUPABASE_"]`. If anyone adds `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` to `.env` (Supabase's own guides use those names), `npm run dev` sends it to the browser: in dev, Vite puts the whole `import.meta.env` object into each module that uses it. A production build inlines only the names the code reads, so the bundle is safe today, but one `console.log(import.meta.env)` would change that. The plan's config test locks this prefix in rather than guarding against it. It's safer to expose exactly `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, either through `define` or with a check that fails on any other `SUPABASE_` name.

### Matches the spec and plan.md

**5. The production sign-in path has no automated test.** `_supabase_verifier` (the JWKS lookup and the ES256/RS256 check) and the 503 answer that `auth.md` and `api.md` describe have no test at all. Every pytest and e2e test uses the HS256 test key. A mistake in that code would lock everyone out in production, and nothing in `npm run check` would notice before the by-hand run in step 9. A cheap pytest would close the gap: generate an EC key, give `PyJWKClient` a fake JWKS answer, then check that a good token passes, a token with an unknown `kid` gets 401, and a connection error gets 503.

**6. "Works the same on SQLite and Postgres" is only tested on SQLite.** On SQLite, search uses Python's `lower()`. On Postgres, `lower()` depends on the database's `LC_CTYPE`, and under a plain `C` locale it folds only ASCII. The plan lists this as a risk, but the accented-name test only runs on SQLite. During the by-hand Supabase run (criterion 6), search for an accented name in a different case, or check that `SHOW lc_ctype` is a UTF-8 locale.

### Undocumented behaviour

**7. The search box's waiting state isn't in the spec.** `SearchBox.tsx` shows "Searching…" while a request is pending. `docs/specs/search.md` describes nothing typed, no matches and a failed search, but not this state. Add a line to `search.md` or remove the message.

## Nits

None worth listing beyond the above. Style was out of scope.
