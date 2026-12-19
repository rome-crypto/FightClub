# Fight desk

FightClub serves boxing-club operators scheduling and simulating bouts, and viewers checking a scorecard or Elo position. The overview opens on the next scheduled matchup (or the latest result when nothing is scheduled). Results and rankings remain directly below it. A visitor can run an explicitly unsaved simulation; an operator has a separate scheduling action.

| Reference | Applied here | Left out |
| --- | --- | --- |
| [UFC athletes](https://www.ufc.com/athletes), [rankings](https://www.ufc.com/rankings) | Opposing corners share one focal point on desktop and phone; place numbers separate the ranking column from athlete identity. | Photography, broadcast branding, giant promotional panels. |
| [ESPN Boxing](https://www.espn.com/boxing/), [schedule](https://www.espn.com/boxing/story/_/id/12508267/boxing-schedule) | A boxing-specific navigation bar and compact, ruled lists keep scores and destinations easy to scan. The companion column moves below results on phones. | News feed, ads, app links and horizontal navigation overflow. |
| [Strava recording documentation](https://support.strava.com/hc/en-us/articles/216917397-Segment-Performance) | Short summary first, measurements immediately below, and a single prominent action for the current task. | Maps, social features, orange branding and charts without source data. The main Strava site did not load from the verification environment. |
| [BoxRec ratings](https://boxrec.com/en/ratings) | The live page returned an access challenge on desktop and mobile. No layout decisions rely on it. | BoxRec branding, rating formula and any unverified details. |

The visual language is a ringside score sheet: warm canvas (`#f4f0e7`), paper (`#fffdf7`), midnight ink (`#192634`), ink-muted (`#4e5e68`) and canvas rules (`#cfc7b8`). Rust (`#8a392c`) and blue (`#255374`) distinguish the corners; the corner names are always printed. Use system sans for UI (14–16 px), Georgia for editorial headings (24–44 px), and tabular digits for scores. No brand imagery, custom icon library or external font request.

The page caps at 1280 px. At 860 px the results/standings columns stack; at 560 px the five labeled tabs stay visible in one row, and forms stack. Wide tables scroll inside focusable, named regions. Spacing follows 4/8/12/16/24/32 px; action targets are at least 44 px high, panels use 1 px rules and small corners, and elevation is reserved for dialogs and notifications. Use visible focus, underlines or color changes for hover, text for status and errors, and no ambient animation.
