# Operational-design tests: method and review (14 December 2026)

Tests for Ch. 9, asked for at the 11 December meeting: simultaneity, timing, tempo, phasing, depth. All five are in
`app/src/lib/opdesign.ts`. Since 17 December the app shows **all five for Typhoon** and only Simultaneity and Tempo for
Smolensk, which waits for the Typhoon review (`SHOWN_METRICS` in `app/src/config/presets.ts`).

## Interval
| Area | Interval | Source |
|---|---|---|
| Typhoon | 4 days (28 Sep, 2, 6, 10 Oct), plus the last day, 13 Oct | Meeting: "four or five days", three is too many (10:39) |
| Smolensk | 14 days, plus the last day, 10 Sep | Meeting: two weeks, for lines and depth (28:15-28:51) |

The meeting did not choose between 4 and 5. We use 4 because 5-day lines fall on 3 and 8 October, when both southern groups
are missing from the maps. With 4-day lines only 10 October is incomplete. 3 and 5 remain selectable.

## One rule for missing data
A group counts on a day only when at least half its divisions are on the map. Nothing is interpolated. This applies to every
test.

## Checked against open-source projects
No public repository was found that measures WWII division movements this way, so each calculation was compared with an
established library, on our data.

| Project | What it checked | Result |
|---|---|---|
| [pysal/mapclassify](https://github.com/pysal/mapclassify) | Four natural-break speed classes | Same grouping of Typhoon days. It reports class maxima (8.3 / 14.5 / 23.7 km/day), we report midpoints between classes (8.6 / 15.0 / 24.7) |
| [movingpandas/movingpandas](https://github.com/movingpandas/movingpandas) | Division speeds | Within 0.3% (one division compared). It also offers splitting tracks at long gaps; we fade those days |
| [pysal/pointpats](https://github.com/pysal/pointpats) | Spread (standard distance) | Same to the nearest km on every Typhoon day, and on the Smolensk days compared |
| [deepcharles/ruptures](https://github.com/deepcharles/ruptures) | Candidate phases | Same breaks in Typhoon: 30 September and 2 October |

These confirm the arithmetic. They do not confirm that a measure is the right reading of the doctrine; that is for the historians.

## Problems found
1. **Published cluster-path speeds are one division's, not the group's** (all 50 Typhoon segments), and published cumulative
   distances are about 1.7 times too long (Web Mercator). The tests use neither. The Progressive-mode colours still do.
2. **Raw concentration gives the wrong day.** All divisions together look tightest on 9 October, only because the south is
   missing. The test uses the same 65 divisions on the 9 days with every group present.
3. **Average speed overstates depth**, because it counts every turn. Net advance is given beside it.
4. **Smolensk is not complete.** Groups 0 and 3 are under half strength on the maps for most of the period: speeds exist for
   only 17 and 16 of 62 days.
5. **Re-clustering on each date invents switches.** It reported 16 between two groups on 10 October, when the south was
   missing. The flow chart instead asks which published group a division stands nearest to.

## Typhoon results
- **Simultaneity.** The southern groups lead. Gap between first and last: 39 km (2 Oct), 84 (6 Oct), 52 (13 Oct); 10 October is
  19 km but covers 3 of 5 groups. Headings run from 36 to 85 degrees. Divisions switching group: 8, 10, 0, 5 per step, the 0 on
  the incomplete date. Balance: 36 divisions in group 0, 10 to 14 in the others.
- **Tempo.** Days in the fastest class: groups 1 and 2, 4 of 15 each; group 0, 1; groups 3 and 4, none. Average 12.5 to 16.3
  km/day. Groups 1 and 2 have 6 days averaged over a gap.
  Asked for by Dr. Matei, 17 December: the mean of each class (over all 75 group-days, each a median of its divisions), and
  each average line, numbered north to south. Also in `figures/metrics_email/Typhoon_tempo_means.csv`.

  | Class | Range, km/day | Mean | Group-days |
  |---|---|---|---|
  | slowest | under 8.6 | 5.9 | 22 |
  | slower | 8.6-15.0 | 11.2 | 21 |
  | fast | 15.0-24.7 | 18.7 | 23 |
  | fastest | over 24.7 | 30.9 | 9 |

  | Line (north to south) | 1 | 2 | 3 | 4 | 5 |
  |---|---|---|---|---|---|
  | Group (cluster ID) | 3 | 0 | 4 | 1 | 2 |
  | Divisions | 14 | 36 | 13 | 10 | 10 |
  | Mean km/day | 12.8 | 12.5 | 13.9 | 16.3 | 16.0 |
- **Timing.** Whole front tightest on 7 October (190 km), with 6 October 1 km behind. Within groups, 2 October (58 km).
  The share attacking peaks on 6 October (54%).
- **Depth.** To 5 December: 463 to 664 km at net advance, 664 to 861 km at average speed. Not a forecast.
- **Phasing (provisional).** Breaks at 30 September and 2 October, assuming three phases.

## Open questions
- Four or five days for Typhoon (Dr. Matei).
- The meaning of phasing (Dr. Kirchubel). Too few Smolensk days are complete to suggest phases there.
- Whether the Progressive-mode path colours should be replaced by group speeds.
