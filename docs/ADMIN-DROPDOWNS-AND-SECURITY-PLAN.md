# Admin plan names, one dropdown everywhere, security and bug fixes

Written 2026-12-29. Status is kept at the end of this file.

## Why plans show twice

The plans table holds two plans called Plus (`starter`, 499, no longer sold, and `plus`, 399) and two
called Pro (`creator`, 1299, no longer sold, and `pro27`, 799). The old ones have to stay: users and
invoices point at them. The admin pages showed only the name, so the two could not be told apart, and
it was easy to give someone the wrong one.

## Part 1: plan names

- One place makes the name (`client/src/features/admin/plans.js`): a plan that isn't sold gets "off sale"
  after its name, and two that would still look the same get their code as well.
- Plan lists are in two groups, "On sale" and "Off sale", with price and credits under each name.
- Plans that are off sale can still be given to a user: that is how a private plan works.
- Two plans on sale can't have the same name (refused by the server).

## Part 2: one dropdown

`client/src/components/ui/select.jsx`: the list the Studio already had, now for every page. Search in long
lists, groups, a second line, arrow keys, type to jump, Escape closes only the list. The browser's own
`<select>` is no longer used, apart from the two internal lab pages.

## Part 3: bugs and holes

Severity: **A** = data or access at risk, **B** = money or credits go wrong, **C** = tidy.

| # | Sev. | Problem | Fix |
|---|------|---------|-----|
| 1 | B | Saving a user in the admin sent every field: bought credits went back to what they were when the window opened, and the end of the plan moved, which could give the month's credits again | Only what was changed is sent |
| 2 | A | Deleting a user in the admin left what they wrote to the AI and their usage history (closing one's own account removes them) | One function for both |
| 3 | A | AI connectors: one request could hold any number of calls and counted as one against the limit | At most 50 in one request, each one counts |
| 4 | A | A connector's sign-in code or refresh token, sent twice at the same moment, gave two sets of tokens | Whoever takes it first gets it |
| 5 | B | Brand files uploaded side by side could pass the plan's storage | Checked again with the real size |
| 6 | A | CSV exports: a customer name that starts with `=` runs as a formula in Excel | Such text is marked as text |
| 7 | B | Every start of the server moved users of a plan with the code `pro` to the old Creator plan, also when that is a real plan | Only when there is no plan `pro` |
| 8 | B | An invoice paid late could shorten a plan that already ran longer | The end never moves back on the same plan |
| 9 | C | A copy of a project that was still being transcribed stayed "processing" for good | Refused until it is ready |
| 10 | C | Deleting a download that waited in the queue only hid it; it was still downloaded | Cancelled as well |
| 11 | A | A text file named `.mp4` that lists other addresses could make FFmpeg on the server open them | Playlists are refused |
| 12 | C | Limits by address: with IPv6 one person has billions of addresses | Counted by network (/64) |

Decided by the owner on 2026-12-29: changing the password also disconnects AI connectors, as a reset does.
Setting a first password on a Google account does not.

## Status

2026-12-29: all three parts are built.

- Checked: `npm run check:accounts` (41, nine of them new), the other six check scripts, lint, the client
  build, and the dropdown in Chrome with made-up data (users, jobs, invoices, GST, settings, pricing on a phone).
- Checked later the same day, also with made-up data: the AI Editor, the upload window, and the Studio's project,
  text, blend and export dropdowns (computer and phone size), the downloader and
  the caption designer. Found and fixed: with a list open, Delete removed the layer behind it.
- Not tried: the brand storage check (it needs R2), a real transcription or export with the changed worker,
  and the dropdown inside the downloader's "This PC" mode. (The Studio's video clip, sound, captions, shape, sticker, map, recording, cloner, render queue, Assistant and sharing dropdowns, and the caption designer's for a clicked word, passed later the same day.)
