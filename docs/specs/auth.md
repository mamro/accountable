# Spec: Sign-in and authorship

Part of the Accountable spec. The index is in `docs/spec.md`. Who can use Accountable, how the backend knows who they are, and how each record shows who added and changed it.

## Who can sign in

People with an account in Supabase Auth, using an email and password. There is no sign-up page, no Google sign-in, no magic link and no password reset. People are added, and their passwords set, in Supabase's dashboard. Everyone who can sign in can do everything: there are no roles.

## Sign-in screen

Shown at every address when nobody is signed in. It holds the product name, an email field, a password field and a **Sign in** button, in the brand fonts and colours, in the current theme. A wrong email or password shows "The email or password is wrong." and does not say which. Other failures (for example no connection) say what happened and to try again. There is no link to sign up and none for a forgotten password.

The session survives a reload and closing the tab. When it ends (the token can't be refreshed, or the API answers that sign-in is needed) the person is returned to the sign-in screen. **Sign out** (in the user menu) ends the session and shows the sign-in screen. It also clears everything the app had loaded, so the next person in the same browser sees none of it.

**Several tabs.** Tabs in the same browser share one session. When one tab renews it or signs out, the others follow at once, so Sign out reaches every open tab, and a renewal in one tab never signs another out.

**Tests.** The end-to-end tests and `ui-check` sign in through a stand-in for Supabase Auth that issues test tokens for made-up users. It needs no real password and contacts nothing. It is switched on only by a setting that the test commands set. The app refuses to start if that setting is on while the real Supabase settings (`SUPABASE_URL`, `DATABASE_URL`) are present, and `render.yaml` never defines it.

The browser holds only Supabase's publishable key. It never holds the database address or any secret.

## How the backend knows the user

Every route under `/api` needs the access token Supabase issued, sent as `Authorization: Bearer <token>`. The backend verifies the token (signature and expiry) on every request and takes the user's id and email from it. Nothing in a request body, query or header can name the user. A missing, malformed, forged or expired token gets `401` and `{ "detail": "Sign in to continue." }`, on every route without exception. The one other answer is `503` with `{ "detail": "Sign-in can't be checked right now. Try again." }`, when the backend cannot reach Supabase for its signing keys; the frontend shows it as an ordinary error and does not sign the user out.

## Who added and who changed

Each organization, contact, deal and activity has four author fields: `created_by_id`, `created_by_email`, `updated_by_id` and `updated_by_email`. The id is the Supabase user's id; the email is the email at that moment. They are set by the backend from the verified user and are ignored if a request body contains them.

- Creating a record sets both pairs to the user.
- Any edit sets the "updated" pair to the user. Marking a follow-up done is an edit. Editing a deal's stage, or moving it on the board, is an edit of that deal. Other deals that only get a new position number are not edited.
- A `stage_change` entry is added by the user who moved the deal.
- Records loaded from the sample data have all four fields empty. This is the only case where the author fields are empty.

**What shows.** On each detail page, under the header: "Added by ana@example.com", and "Last changed by bo@example.com" as well when that is a different person. On each timeline entry the same two lines in small muted text. Sample records read "Added by Sample data". The tables get no author column.
