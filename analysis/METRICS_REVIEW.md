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
| [deepcharles/ruptures](https://github.com/deepcharles/ruptures) | Candidate phases | Same breaks for both operations (`python analysis/check_phasing.py`, which rebuilds the daily series independently in Python). Dynp with up to 5 phases: Typhoon 1 and 8 Oct; Smolensk 21 Jul, 28 Jul, 5 Aug, 9 Aug. Pelt with no cap also gives Typhoon three phases, and Smolensk nine |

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
  Fast or fastest ("green over everything else"): lines 1-5 had 4, 6, 6, 8 and 8 of 15 days.
- **Timing.** Whole front tightest on 7 October (190 km), with 6 October 1 km behind. Within groups, 2 October (58 km).
  The share attacking peaks on 6 October (54%). No second concentration: 13 October, the only later comparable day, is 195 km.
- **Depth.** To 5 December: 463 to 664 km at net advance, 664 to 861 km at average speed. Not a forecast.
- **Phasing (provisional).** Three phases, chosen by the data: 28-30 Sep (11.3 km/day, 9% attacking), 1-7 Oct (16.1 km/day,
  35% attacking), 8-12 Oct (9.0 km/day, 18% attacking, but only about 43 divisions a day on the map). Method below.

## Phasing without complete days (17 December)
The first version used only days with all five groups at half strength and always split them in three: 8 days for Typhoon,
only 4 of 63 for Smolensk, although Smolensk has 46-63 of 85 divisions on the map every day. Groups go missing; the front does
not. So phasing now reads the front as a whole, and no group has to be present:

- Each day: posture shares of the divisions drawn, and the median km/day of the divisions moving that day (from each division's
  own positions on consecutive observed days). Days with fewer than 10 moving divisions are left out (none in either operation), and so is the last day, which has no next position.
- The days are split into consecutive stretches with the least squared distance to each stretch's own mean (optimal
  partitioning, exact). Each column is first scaled by a robust estimate of its day-to-day noise.
- The number of stretches is chosen by the data, 1 to 5: the least cost + k (columns + 1) ln n, a BIC penalty as in ruptures'
  penalized search. 1 would mean no clear change.

**Typhoon** keeps three phases at any cap (above). The breaks move from 30 Sep / 2 Oct to 1 Oct / 8 Oct, because the days
with the south missing now count.

**Smolensk** (computed, not shown in the app yet):

| Phase | Days | km/day | Attack | Move | Defend | Reserve | Divisions a day |
|---|---|---|---|---|---|---|---|
| 10-20 Jul | 11 | 16.5 | 24% | 49% | 13% | 14% | 60 |
| 21-27 Jul | 7 | 12.8 | 24% | 24% | 32% | 19% | 58 |
| 28 Jul-4 Aug | 8 | 7.6 | 15% | 17% | 52% | 15% | 58 |
| 5-8 Aug | 4 | 7.2 | 2% | 12% | 57% | 29% | 59 |
| 9 Aug-9 Sep | 32 | 6.5 | 9% | 12% | 45% | 34% | 52 |

Caveat: Smolensk takes the most phases allowed. With a cap of 9 it takes all 9, splitting the last month again at 23 Aug
(11.9 km/day to 27 Aug) and 7 Sep. Its series are smooth from day to day, so the noise estimate is low and the penalty weak:
finer splits always pass. How coarse a phase should be is a question for Dr. Kirchubel.

## Against the 11 December meeting (Typhoon, checked 18 December)
| Asked (transcript time) | Delivered |
|---|---|
| Lines of equal time every 3, 4 or 5 days; no interpolation (3:07-10:39, 4:49) | 3/4/5 selectable, 4 by default. Nothing interpolated; a group is placed only on days with at least half its divisions drawn |
| Balance of forces, one bar chart over the period (5:52-6:53) | Balance card |
| Flow from the starting groups, every N days (7:16-8:24) | Flow chart: divisions counted with the nearest published group |
| Day of least dispersion, compared with the 6 October posture peak (11:53-13:21) | Timing: 7 October on a fixed set of 65 divisions; attack share peaks 6 October |
| Normalize the total-posture chart (13:43) | Charts tab, Share by default (Count still available); Timing card in shares |
| Four natural-break speed classes; fastest days / all days; average speed; segment length (16:56-19:12) | Tempo cards, plus fast-or-fastest share and the class means |
| Path colours by natural breaks (19:52-20:12) | Progressive-mode cluster paths on Typhoon now use the four Tempo classes |
| Phasing: to be asked of Dr. Kirchubel (21:19) | Provisional candidate phases, marked as such |
| Depth: same bearing, average speed, 4-day lines to 5 December (22:06-24:45) | Depth, with net advance as the lower bound |
| Black on white, greys, topo basemap (24:55-25:54) | Paper style, map and panel |
| Smolensk: 2-week lines and depth to 5 December (28:15-29:54) | Lines and tempo shown; the rest after the Typhoon review |

Groups are numbered as lines 1-5 north to south in the app (1 = group 3, 2 = 0, 3 = 4, 4 = 1, 5 = 2); the cluster ID is on hover.

All five tests now draw on the map with "On map". Timing draws one ring per comparable day, centred on the fixed 65 divisions, with that day's standard distance as its radius; the tightest day (7 Oct) is thickest. Phasing colours each dated path segment by its candidate phase, and draws a line through the groups placed on each phase's first day (1 Oct, 8 Oct; a group under half drawn is skipped).

## Open questions
- Four or five days for Typhoon (Dr. Matei).
- The meaning of phasing (Dr. Kirchubel), and how coarse a phase should be: Smolensk always takes the most phases allowed.
