# Build notes

## Part A (29 Dec)
- Migration `20261229000000_who_came.sql`; `Came.tsx` (provider, count, button), `/api/came`; `came` in `loadRequests`; "Came" count and buttons on the manage page.
- `member_standing` now gives you a row for every community you came to, even if you aren't a member of it. Others see the same people and communities as before.
- Two analytics names, `guest_marked_came` and `guest_mark_removed`, with the event id only, like the host's other actions.
- A host's public page says "guest show-ups". You with no stamps says "Your first stamp comes the morning after."
- `/privacy` says the host marks who came.

Old tests changed:
- `20_rules`: members can't write waves at all now, so the old wave checks run as the database owner.
- `10_rls_read`: one more seeded request in Omar's list. Seed: Ben came to the event Maya missed, because an event with nobody marked no longer breaks a streak.
- `00_schema`: the two analytics names. `smoke`: the new line on You.
- Test note: right after `.next` is cleared, the dev server can crash once inside Next.js (`useContext` of null) while pages compile for the first time. The same tests pass on a production build: `npm run build`, then `CI=1 npx playwright test --retries=0`.

### After QA round 1
- B1, B2: marking is a route (`/api/came`) called with `keepalive`, not a server action. Saves run side by side and finish even if the host leaves. Any answer but a 200 puts the button back with a message. The count and buttons share one state. Tests cover no connection, 500, 504, 404, 401, cleared cookies, 15 quick taps, and closing the tab.
- B3: show-ups are on the You card, and leave no tile at 0. B4: the button sits on the right. B5: the line now says "after your first event".

### After QA round 2
- B6: the page refreshes only after a batch in which every save worked, and never without a connection. Tested with the whole connection off and with cleared cookies, checking the message is still there 3 seconds later.
- B7: once a tab has saved a mark, arriving on the page always waits for saves still running and then fetches again.
- B8: a failure message goes away when the button already shows what was asked for. A lost reply leaves the button off, so "try again" marks, never unmarks.
- B9: the tick always has its space, and a name keeps at least 88 px; at 320 px the button goes below the name.
- B10: left, as you suggested.
- Tests: the new tests now remove their guests' queued emails. They were filling the local queue ahead of the emails other tests wait for.
- Results on a production build after a clean reset: 70 of 70, and the who-came tests 10 times each, 50 of 50.

### After QA round 3 (extra round 4, allowed by the founder on 31 Dec)
- B6: `router.refresh()` is gone from Came.tsx. A save now asks for nothing else. When the host comes back to the page after saving in this tab, or when the page's own list of marks changes, it reads the marks with a plain `GET /api/came?event=<id>`. If that fails, the page stays as it is and the next saved tap asks again.
- New: `GET /api/came?event=<id>` returns the request ids marked as came. It uses the same host check as the manage page (`loadHostEvent`). 400 for a bad id, 401 signed out, 403 for anyone who doesn't host it, 500 if anything can't be read, never an empty list instead of an error. Not cached.
- Known limit: if the host comes back and that read fails, the count can be old until the next tap or a reload.
- Tests: the connection cut mid-tap with the page's own requests held, coming back while that read fails, and who may read the marks.
- The migration is unchanged.
