// One source for every "?" in the app. Keep each entry true to the code that computes it:
// app/src/map/expressions.ts, app/src/lib/crossing.ts, analysis/compare_loa.py, analysis/export_vectors.py.
export const HELP: Record<string, { title: string; body: string }> = {
  mode: {
    title: "Instant vs Progressive",
    body: "Instant shows only records dated the selected day. Progressive shows every record up to and including that day, so positions accumulate. Division paths: Instant shows legs under way that day (start ≤ day ≤ end); Progressive shows every leg started by that day. Cluster average paths ignore the date in Instant mode, as in the original web maps.",
  },
  clusterFilters: {
    title: "Cluster filters",
    body: "Each division path is assigned to a cluster twice, once by each method; how many clusters, and whether units that barely moved are set aside, is set under Cluster settings above (Published = the paper's five per area). Picking a cluster keeps only the division locations, division paths and cluster lines in it, and the charts and table follow. Set-aside divisions belong to no cluster. Silhouette scores of about 0.3–0.5 mean the groups are moderately distinct; whether they match the planned formations is tested in analysis/STATISTICS.md.",
  },
  geo: {
    title: "Geometric clustering",
    body: "Groups divisions whose paths followed similar corridors: the symmetric Hausdorff distance (the greatest distance from any point on one path to the nearest point on the other) for every pair of paths, then average-linkage hierarchical clustering. The line drawn is the cluster's average path (see 'Average path').",
  },
  dv: {
    title: "Directional-vector clustering",
    body: "Groups divisions by where they went: each path is reduced to four numbers, the coordinates of its end point and of its centroid, and those are grouped with k-means. Divisions sharing an objective group together even when their routes differ. The line drawn is the cluster's average path (see 'Average path'). In Progressive mode its color is speed: on Typhoon the four Tempo classes of the group's speed that day (natural breaks, grey where too few divisions had a speed); elsewhere the published km/day, which is one member division's leg. Width follows the cluster's division count.",
  },
  avgPath: {
    title: "Average path",
    body: "Every member path is resampled to 50 points spaced evenly along its length, and the 1st points, 2nd points … 50th points are averaged. The result is the cluster's central corridor. Because resampling follows length, not date, it shows where a group went, not when.",
  },
  paths: {
    title: "Division paths",
    body: "One line per formation, joining its daily positions in date order. Where main body and detachments were drawn apart, the day's position is their location weighted by fractional strength. Points within 30 km in map units (about 17 km on the ground at 55°N) were merged to remove digitizing jitter.",
  },
  points: {
    title: "Division locations",
    body: "One record per formation symbol on each day's situation map, with branch, unit type, posture, nation and fractional strength (1/10 to full). A formation can have more than one record a day when parts of it were drawn in different places.",
  },
  heat: {
    title: "Division heatmap",
    body: "Kernel density of the division records, each weighted by its fractional strength, so a full division counts ten times a 1/10 detachment. Radius is set in the layer style.",
  },
  ellipses: {
    title: "Center of mass ellipses",
    body: "For each day, the standard deviational ellipse of that day's division positions (ArcGIS Directional Distribution): its centre is the mean position and its axes the spread along the main and cross directions. The published layer does not record whether it is drawn at 1 or 2 standard deviations.",
  },
  vectors: {
    title: "Cluster vectors",
    body: "Each cluster's average path simplified to the fewest straight vectors (1–3) whose RMS distance to the path is within 10 km. The vertex positions are chosen by a dynamic program that minimizes the summed squared distance, with every vector at least 60 km long so digitizing jitter (5–10 km) cannot create a vector. Fitted in an equidistant projection centred on the area; bearings and lengths are then measured on the ellipsoid, not in Web Mercator, which stretches distances 1.6× at 50°N.",
  },
  bearing: {
    title: "Bearing",
    body: "Geodesic azimuth at the start of the vector, in degrees clockwise from true north (90° = due east). The letters give the 16-point compass direction.",
  },
  turn: {
    title: "Turn",
    body: "Change of direction at a vertex: the next vector's starting azimuth minus the previous vector's arrival heading. Positive = turned clockwise (to the right), negative = to the left.",
  },
  rms: {
    title: "Fit (RMS)",
    body: "Root-mean-square distance between 120 points spaced along the average path and the vector line. Under 10 km the vectors are a faithful summary. Above it, the path is too short or too curved to take more 60 km vectors, so treat the vectors as rough.",
  },
  stable: {
    title: "Stable",
    body: "Refits the same number of vectors with a 40 km and an 80 km minimum vector length. Yes = every bearing stays within 10°, so the result does not hinge on the 60 km choice. n/a = a single vector, or no alternative could be fitted.",
  },
  members: {
    title: "Divisions",
    body: "Number of formations whose paths belong to this cluster. Averages of one or two paths describe those divisions, not a group.",
  },
  loo: {
    title: "Line of operations",
    body: "The paper's single-vector summary: the mean of the members' start points to the mean of their end points, measured on the ellipsoid.",
  },
  directness: {
    title: "Directness",
    body: "Length of the line of operations divided by the mean length of the member paths. Near 1: the group went more or less straight at its objective. Lower: it wandered, doubled back or dispersed.",
  },
  planMatch: {
    title: "Matched planned line",
    body: "Frontier only. Each of the four planned AGS lines of advance (digitized from a planning map, ±5–10 km) is paired with one cluster by the smallest total Fréchet distance (Hungarian assignment), compared over the stretch both lines cover. The comparison keeps three vectors on both lines so they can be compared vector by vector, so its numbers come from analysis/compare_loa.py rather than this card's vectors.",
  },
  frechet: {
    title: "Fréchet distance",
    body: "The shortest leash that lets a walker on the planned line and one on the realized line both go from start to end without backtracking: the largest gap you are forced to accept when the lines are traversed in order. Unlike Hausdorff it respects direction of travel.",
  },
  offset: {
    title: "Mean offset",
    body: "Every 10 km along the planned line, the distance to the nearest point of the realized line, signed + if the realized line lies to the left of the direction of travel (north for an eastward line) and − to the right. Averaged over the shared stretch. 'Beyond noise' is the share of those points more than 20 km off.",
  },
  within50: {
    title: "Within 50 km",
    body: "Share of the realized line (sampled every 10 km) lying within 50 km of the planned line.",
  },
  membership: {
    title: "Divisions agree",
    body: "Checks the distance-based pairing against the order of battle: yes when this cluster also holds the largest share of the planned unit's own divisions (from the researched unit-name table). No means the line that looks closest is not where that unit's divisions went. III PzKo's divisions, for example, sit in the same cluster as most of PzGp1(–).",
  },
  noise: {
    title: "Mapping error band",
    body: "Differences under about 20 km or 10° are treated as noise: the planned lines were hand-drawn (±5–10 km), the situation maps are georeferenced to 3–4 km in the interior and 13–40 km at the edges, and positions were merged within about 17 km. The pre-war plan itself was vague, so even larger gaps may be within intent.",
  },
  branchChart: {
    title: "Branch composition",
    body: "Count of division records on the selected day by branch, after the cluster filters. Click a bar to filter the map to that branch.",
  },
  postureChart: {
    title: "Posture over time",
    body: "Division records per day in each posture (move, reserve, attack, defend) across the area's whole period; the dashed line marks the selected day. Share (the default) divides each posture by all records with a posture that day, so a day with fewer divisions on the map compares with a fuller one; Typhoon drops from 72 divisions to about 29 on some days. Count shows the raw records.",
  },
  postureDays: {
    title: "Division days by posture",
    body: "Records by posture on the selected day (left) and on every day up to it (right), after the cluster filters.",
  },
  divisionDays: {
    title: "Division days",
    body: "Days each division was recorded active, split by posture, from the project's division_days tables on ArcGIS Online. A recount from the current points layer (October 2026) does not reproduce these totals, so treat them as provisional.",
  },
  planVsActual2: {
    title: "Planned vs actual",
    body: "Each planned AGS line of advance (digitized from a planning map, ±5–10 km) is paired with the realized group whose average path is closest to it overall (smallest Fréchet distance, one group per line). The card shows both on one small map, says in words how far apart they ran, and plots the gap along the way. 'On plan' = on average within 20 km, the mapping-error band; 'near plan' = within 50 km; 'off plan' = further.",
  },
  planCorridor: {
    title: "50 km corridor",
    body: "The pale band is everything within 50 km of the planned line. A realized path inside it ran close to the plan; the card gives the share of its length inside. 50 km is roughly a corps' frontage, so it is a generous test; 20 km is the mapping-error band.",
  },
  gapStrip: {
    title: "Gap along the way",
    body: "How far north (up) or south (down) of the planned line the realized group ran, every 10 km along the planned route from start to end. The grey band is ±20 km, within mapping error: a line inside it means the two cannot be told apart.",
  },
  clusterSettings: {
    title: "Cluster settings",
    body: "Published: the clusters in the paper (5 per method, every division). One per line (Frontier): set aside the divisions that moved under 200 km from start to end and form 4 groups, one per planned line. Custom: choose the number of groups for each method (2–8) and the 'set aside' distance. The groups are recomputed in the browser with the paper's methods — directional vector: k-means on each path's end point and centre; geometric: Hausdorff distance with average linkage — and then the cluster paths, filters, charts, table, Vectors cards and planned-vs-actual comparison all follow. 'Clearly separate' / 'fairly separate' / 'overlapping' read the silhouette score (≥ 0.5 / ≥ 0.25 / below). Live results use a simpler map projection than the Python analysis, so a few km and the odd border-line division can differ.",
  },
  planScores: {
    title: "Plan agreement scores",
    body: "Three simple 0–100 scores, each 100 when the difference is inside the mapping-error band, so 100 means 'can't be told apart from the plan'. Direction: the start-to-end bearing difference, 100 at 5° or less, 0 at 45°. Route: the average gap along the planned line, 100 at 20 km or less, 0 at 100 km. Destination: the gap between end points, 100 at 20 km or less, 0 at 150 km. Plan agreement is their average. The cut-offs are for reading, not significance tests; the tests are in analysis/STATISTICS.md.",
  },
  whyFour: {
    title: "Published 5 or one per line 4",
    body: "The published Frontier clusters use 5 groups, a choice made for the original web maps. Two of them turn out to be divisions that barely advanced (security and rear-area divisions in the west, 22, 76 and 239 ID in the south: 20–190 km, against 400–750 km for most). The data do not single out 5: the separation score (silhouette) is no better at 5 than at 2–3. One per line: set aside the 7 divisions that moved under 200 km as 'stayed behind' and group the other 44 with the same method into 4, one per planned line. The groups come out balanced (7/11/12/14). Both are offered so the change can be judged (and any other grouping under Custom in the Clusters tab); the evidence is in analysis/loa_frontier/cluster_count.csv.",
  },
  matchplan: {
    title: "Planned lines",
    body: "The four planned AGS lines of advance (6th Army, III Panzer Corps, Panzer Group 1 less III Corps, 17th Army), dashed.",
  },
  matchreal: {
    title: "Matched groups",
    body: "The average path of the realized group paired with each planned line, for the clustering chosen in the Vectors tab (published 5 or one per line 4), with arrows in the direction of travel.",
  },
  frontProfile: {
    title: "Front profile",
    body: "One panel per stretch between phase lines. The axis runs along the front: km across the general direction of the whole advance (about 101°), so south-south-west at the bottom and north-north-east at the top. Plain north–south km would misread the front past the 4th phase line, which runs west–east. The shape is where the divisions spent their days along the front (share of division-days, weighted by strength); the dashed outline is the stretch before, for comparison. Solid line: the centre of weight. A town beside the axis marks only its place across the advance, not that the front was there.",
  },
  placesInLine: {
    title: "Places in line",
    body: "Each line is one division: its average place along the front (km across the advance, north-north-east up) in each stretch between phase lines. Lines running side by side mean divisions kept their order along the front; crossing lines mean they swapped places. Colour = the checkpoint group the division crossed the phase line with; thick lines are breakaways. Hover a line for the division.",
  },
  checkpoints: {
    title: "Phase lines as checkpoints",
    body: "Each phase line is treated as a checkpoint. For every Wehrmacht/SS division the app finds where and on which day its track first crossed the line (between the two daily positions either side of it; lines extended straight north and south). Divisions that crossed close together in place and time form a group. A colour is one group: at each later line, a group keeps the colour of the earlier group most of its divisions came from. A Start checkpoint comes first, with its colours running north to south: where the divisions stood on 22 June, so the flow shows how the opening line-up carried on to phase 1. Divisions first recorded later join at the first line they cross.",
  },
  checkGroups: {
    title: "How many groups",
    body: "At Start the divisions are grouped by place along the front alone (they share the day). At each line the crossings are grouped by place along the line and by day (k-means on both, scaled alike). The app tries 2 to 5 groups and keeps the number whose groups are most distinct (best silhouette), skipping any split that leaves a division on its own. Fewer divisions reach the later lines, so they have fewer groups.",
  },
  flowChart: {
    title: "Flow between phases",
    body: "The first column, Start, is the 22 June line-up: the divisions on the map that day, grouped by where they stood along the front. Each later column is a phase line; each block a fighting group that crossed it, its height the number of divisions. Bands show where a group's divisions crossed the next phase: with the same group, with another one (the group divided or merged), or not at all by 5 August. Band colour is the greater unit the divisions belonged to (6A, III PzKo, PzGp1(–), 17A; grey = other or unidentified), so the blocks are how the battle was fought and the colours who fought it. Hover a block for its diversity: Shannon entropy over the four greater units divided by its maximum, 0 = one greater unit fighting as itself, 1 = all four equally mixed.",
  },
  breakaway: {
    title: "Broke away",
    body: "One or two divisions (under a quarter of their group) that crossed the next line with a different group from the rest. A larger share going elsewhere shows in the flow chart as the group dividing, not as breakaways.",
  },
  checklines: {
    title: "Phase lines",
    body: "The AGS phase lines digitized from a planning map (hand-drawn, ±5–10 km). The checkpoints are measured where division tracks cross them.",
  },
  checkpaths: {
    title: "Checkpoint group paths",
    body: "For a group that carries on from one line to the next, a straight arrow from where its divisions crossed the first line (their average crossing point) to where they crossed the next. It shows which way the group went, not its route.",
  },
  diversity: {
    title: "Greater-unit diversity",
    body: "At each phase line the divisions that crossed it are grouped into exactly four clusters by where along the line and when they crossed (k-means, as for the crossing groups), named north to south: N, Central, South, South Minor. For each cluster, the Shannon entropy of its mix of the four greater units (6th Army, III Panzer Corps, Panzer Group 1 less III Corps, 17th Army; other divisions left out) is divided by the entropy of all the line's crossings together. 1 means the cluster is as mixed as the whole front at that line, 0 that it is one greater unit; above 1 would mean more mixed than the front as a whole.",
  },
  editLines: {
    title: "Edit lines",
    body: "Redraw a phase line or a line of advance to test another reading of the plan. The line is a row of points, usually towns. Type a town to add it to the end (suggestions appear as you type; old spellings such as Kiev or Proskurov work, and you can paste a list like Kovel - Lutsk - Brody), or press Draw on map and click the town dots or anywhere else; a click near a town snaps to it. Arrows move a point, × removes it, and every change shows on the map at once. The redrawn line replaces the original on the map and in every analysis the app computes itself: natural breaks, phase-line crossings and planned vs actual. Original puts the published line back.",
  },
  naturalBreaks: {
    title: "Natural breaks",
    body: "On the day a phase line was meant to be reached, how were the divisions spread around it? Three steps. 1) Put every division on one line: its distance from the divisions' average 22 June position, measured at right angles to that phase line, toward it (about east for lines 1–3, about south for the 4th line, which runs west–east and was crossed moving south; the bearing is shown under the chart). 2) Jenks natural breaks cut that line where the divisions clump, as for a GIS colour ramp: the fewest bins that explain at least 90% of the spread. Bins are numbered from the front. 3) Only then read each bin against the phase line: past (every division in it had crossed), on the line (some had, some had not) or short (none had). The percentages are shares of divisions. A curved phase line covers a range on this axis, so a bin can be on the line with some divisions past it and others short.",
  },
  jenksdots: {
    title: "Natural breaks: divisions",
    body: "Each division where it stood on the selected phase's planned date, coloured by its natural-break bin (bin 1 = furthest toward and past the phase line). Click one for its bin and whether it was past the phase line.",
  },
  divspans: {
    title: "Diversity: clusters on the line",
    body: "For the selected phase line, the stretch of the line each of the four clusters (N, Central, South, South Minor) crossed, from its northernmost to its southernmost crossing, labelled with its greater-unit diversity. Clusters are grouped by day as well as place, so two can share part of the line.",
  },
  divdots: {
    title: "Diversity: crossings by greater unit",
    body: "Where each division crossed the selected phase line, coloured by its greater unit: 6th Army, III Panzer Corps, Panzer Group 1 (less III Corps), 17th Army; grey = other or unidentified, left out of the diversity measure. Click one for its cluster.",
  },
  jenkslines: {
    title: "Natural breaks: break lines",
    body: "Where Jenks cut the divisions' positions along the direction of advance, drawn as straight lines across the front at right angles to the advance. They are straight on purpose: the breaks come from where the divisions clumped, not from the phase line's shape.",
  },
  breakdots: {
    title: "Local groups: divisions",
    body: "Each division where it stood on the timeline's date, coloured by its local group (grey = a lone division with no neighbour within 30 km). Press Play to watch the groups form, merge and split. Click one for its group.",
  },
  flowOverTime: {
    title: "Groups through time",
    body: "The same grouping as on the planned dates (divisions within 30 km of a neighbour), done for every day from 22 June to 5 August. Each column is a day; each bar a group, north at the top, its height the number of divisions. Bands join a group to the next day's groups by the divisions they share, so a group that holds together runs across as one band, a split fans out and a merge fans in. A group keeps its number while it holds together (it shares most divisions with yesterday's group); a group that forms anew gets a new number. Strong colours mark the groups that held together for 10 days or more, labelled by their main formation where they end; the rest stay faint. By formation colours each group by its majority greater unit (grey = mixed or unidentified). Click a day, or press Play on the timeline, to see that day on the map.",
  },
  spreadgroups: {
    title: "Local groups: outlines",
    body: "Each local group on the timeline's date: a 15 km circle around every division in it, joined. Circles touch when divisions are within 30 km, so the outline is the group. Labelled with the group's number and its divisions.",
  },
  spreadsurface: {
    title: "Local groups: density",
    body: "Where the divisions were concentrated on the timeline's date: every division spread as a smooth 15 km bump and the bumps added up, in divisions per 1,000 km². Yellower bands are denser; the faintest is half a lone division's peak, so every division shows.",
  },
  checkdots: {
    title: "Crossings",
    body: "Where each division's track first crossed a phase line, coloured by the group it crossed with. Click one for the division and day.",
  },
  phaseClusters: {
    title: "Clusters per phase stretch",
    body: "Each Wehrmacht/SS division path is cut where it crosses each AGS phase line (lines extended straight north and south), giving one piece per stretch: Frontier–A, A–B, B–C, C–D, D–E. Pieces under 25 km are dropped. The pieces in each stretch are clustered into 4 groups with the same two methods as the whole-period clusters, then the stretches are linked by the divisions they share: each group keeps the colour of the group it shares most divisions with in the stretch before, so one colour follows one group of divisions across the map. In the first stretch the colours run north to south.",
  },
  phaseavg: {
    title: "Phase cluster paths",
    body: "The average path of each cluster within one stretch between phase lines (each member piece resampled to 50 points, averaged point by point), with arrows in the direction of travel. The same colour in the next stretch is the same group of divisions continuing; the thin coloured lines (Phase · Division Pieces in the layer list) are the divisions themselves.",
  },
  phasepieces: {
    title: "Division pieces",
    body: "Each division's path between two consecutive phase lines, coloured by the cluster it falls in for the chosen method.",
  },
  phaseStep: {
    title: "Step through the lines",
    body: "Pick Start to see the 22 June line-up. Pick a phase line to see only it on the map: the teal dashed line itself; a dot where each division crossed it, coloured by the group it crossed with; and arrows showing each group arriving from the line before. All shows every line at once.",
  },
  frontShape: {
    title: "How the front changed at the line",
    body: "Compares where along the front (km across the general direction of the advance, north-north-east to south-south-west) the divisions were in this stretch with the next one, using every daily division location, weighted by strength. Shape: whether the divisions bunched in the same places (correlation of the two spreads; 0.7+ = same shape). Centre of weight: how far the average position moved; under 20 km is within mapping error. Places in line: whether a division further along the front stayed further along (rank correlation; 0.8+ = kept their places). On the map (pick the line above), the shaded bands either side of the line show the same thing: bright bands continuing across the line at the same latitudes = same shape; bands jumping south = the weight moved. The numbers are in Method check. A stretch is a place, not a time, so divisions still behind the line count in the earlier stretch.",
  },
  silhouette: {
    title: "Silhouette",
    body: "How distinct the clusters in this stretch are, from −1 to 1: for each piece, how much closer it is to its own cluster than to the next one, averaged. 0.25–0.5 is moderately distinct; above 0.5 well separated. The whole-period clusters score 0.28–0.46.",
  },
  split: {
    title: "Splits",
    body: "A division that did not go on with the rest of its group past the next phase line: the left swatch is the group it was in, the right one the group it joined. Only splits that both clustering methods find are listed; a split found by one method alone may just be a division near a group boundary switching sides.",
  },
  planVsActual: {
    title: "Phase-line crossings",
    body: "For each planned phase line, only division points within the line's own extent are used: its latitudes, or its longitudes for a line running west–east (the 4th line). A point has reached the line when it lies past it (east of it; south of a west–east line) or no more than the reach distance (default 20 km) short of it. Lead = first day any of them had reached it; main body = first day at least half of that day's points had. Late/early compares the main-body day with the end of the planned window.",
  },
  reach: {
    title: "Reach distance",
    body: "How far short of a phase line a unit can be and still count as having reached it. The default, 20 km, matches the mapping-error band: the hand-drawn lines (±5–10 km), georeferencing (3–4 km inland) and the ~17 km position merging mean a unit closer than that cannot be told apart from one on the line. Set 0 to count only units past the line; move it to see how sensitive the dates are.",
  },
  isolines: {
    title: "Lines of equal time",
    body: "Each line joins where the groups stood on the same day, like a contour line with days instead of height. The last line is the last day of the period, so its step can be shorter than the others. Later lines are brighter and thicker (darker in the paper style); a dashed line is missing at least one group, so it cannot be compared with the solid ones. A straight line across the fronts means they advanced together; a bend shows who led and who trailed. A group's position is the mean of its divisions drawn that day, shown only when at least half of them were; nothing is interpolated. Km advanced is the mean distance those divisions had moved from their own first position, measured along the general axis (the mean first-to-last movement of all grouped divisions). Gap = leader minus trailer.",
  },
  isodots: { title: "Group positions", body: "The mean position of a group's divisions on that day. Click one for the date and how many of its divisions were drawn." },
  isopaths: { title: "Group tracks", body: "Straight lines joining a group's positions on the chosen days. Where a day is missing the line runs on to the next one." },
  groupFlow: {
    title: "How divisions changed groups",
    body: "On each date every division drawn is counted with the group whose position (the dots on the map) it stands nearest to. The positions come from the published groups' own members, so the groups themselves do not change; what changes is which one a division is closest to. Grey = not on that day's map, or its group had under half its divisions drawn; going grey and back is a gap in the maps, not a switch. A switch is counted against the last date the division could be placed. Colour is the group the divisions came from.",
  },
  timing: {
    title: "Day of greatest concentration",
    body: "Spread is the standard distance: the root mean square distance of the divisions from their common centre. It depends on which divisions are on the map, so it is measured on one fixed set (the divisions drawn on every full day) and only on full days, when every group had at least half its divisions drawn. The other days are greyed and never chosen: there the raw spread is small only because part of the front is missing. 'Whole front' measures around one centre; 'within groups' averages each group's spread around its own.",
  },
  postureShare: { title: "Posture, as a share", body: "Division records by posture as a share of all records with a posture that day, so a day with fewer divisions on the map can be compared with a fuller one. The marked day has the largest share attacking among the full days." },
  phasing: {
    title: "Candidate phases (provisional)",
    body: "Built from the front as a whole, so no group has to be on the map: each day, the posture shares of the divisions drawn and the median km/day of the divisions moving (days with fewer than 10 moving are left out). The days are split into consecutive stretches so that these vary least within each, and the number of stretches is chosen by the data (1 to 5, a BIC penalty; 1 means no clear change). Doctrine ties a change of phase to conditions being met, not to a date, so these are only places to look until the historians define the phases.",
  },
  depth: {
    title: "Projected depth to 5 December",
    body: "Each group is carried on from its last position along its own overall heading, with no pauses. The far end uses its average speed, which counts every turn its divisions made, so it overstates the ground gained. The near end uses its net advance per day: the straight-line distance really gained, divided by the days. Dashed lines join equal dates at average speed. This shows what the pace implied; it is not a forecast, and it ignores weather, supply and the enemy.",
  },
  depthpaths: { title: "Projected advance", body: "From a group's last position to 5 December: first to the point its net advance per day would reach, then on to the point its average speed would reach." },
  depthlines: { title: "Projected lines of equal time", body: "Where the groups would stand together on later dates at their average speeds, at the same interval as the lines of equal time." },
  depthdots: { title: "Projected end points", body: "Each group's projected position on 5 December, at net advance (near) and at average speed (far)." },
  paper: { title: "Paper style", body: "Draws the metric layers in black and grey over a greyscale topographic basemap, for print. Groups are told apart by number instead of colour; on Simultaneity, darker and thicker means later; on Tempo, faster. Export the map from the menu to save the figure." },
  parallel: {
    title: "Parallel courses",
    body: "A group's heading is the mean first-to-last movement of its divisions, in degrees clockwise from north. Left or right is how far that lies from the general axis. Similar headings mean parallel advances; northern groups turning right while southern ones turn left means they converged, as in a pincer.",
  },
  balance: {
    title: "Balance of forces",
    body: "How many divisions belong to each directional-vector group (cluster settings apply). Each division is counted once, whatever its strength. These counts are higher than the division count stored on the published cluster paths (CID_div_total), which does not include every member.",
  },
  tempo: {
    title: "Tempo",
    body: "A group's speed on a day is the median over its divisions of the straight-line distance between their positions either side of that day, divided by the days between them. A day counts only when at least half the group's divisions have a speed. The median keeps one misplaced or rail-moved division from setting the group's speed. Every group's days are then split together into four classes by Jenks natural breaks. This is not the Speed_km_day colour of the cluster paths in Progressive mode: that field holds one member division's speed, in Web Mercator km.",
  },
  timingrings: { title: "Spread of the divisions by day", body: "One ring per comparable day, round the centre of the same fixed set of divisions, with that day's standard distance as radius. Earlier days are darker; the tightest day is drawn thickest. Days with a group missing are left out." },
  timingcentres: { title: "Centre of the divisions by day", body: "The mean position of the same fixed set of divisions on each comparable day: the centre each ring is drawn round." },
  phasepaths: { title: "Group paths by candidate phase", body: "The group paths, each dated segment coloured by the provisional phase it falls in. Grey segments are days outside every phase (too few divisions moving). Provisional: what phasing should mean waits on Dr. Kirchubel." },
  phaselines: { title: "Where each phase began", body: "On the first day of each later candidate phase, a line joining the positions of the groups placed that day, north to south: where on the ground the character of the advance changed. A group with under half its divisions on the map that day is skipped, not guessed." },
  tempopaths: { title: "Group paths by speed", body: "The published average path of each group, each dated segment coloured by the group's speed class on that day (see Tempo). Some days have no segment on the published path." },
  fastShare: { title: "Share of days at the fastest speed", body: "Days a group spent in the fastest class, divided by the days in the whole period. Below it, days in either green class (fast or fastest), the \"green over everything else\" of the 11 December meeting. Days averaged over a gap in the maps, and blank days, count in the period but can hide a fast day, so the share is a minimum for groups with faded or blank days." },
  avgSpeed: { title: "Average speed", body: "The mean of the group's daily speeds over the period (blank days left out), in ground km per day." },
  pathLength: { title: "Path length", body: "Length of the group's average path as drawn, in ground km. The published Cumulative_Distance_km is in Web Mercator, which stretches distances about 1.7 times at 54°N." },
};
