/**
 * BLACK GOLD's economics of 1890–1905, in one table (M10.0, Stage 1).
 *
 * Every figure the game uses or proposes, classified:
 *  - documented: a period source states it;
 *  - derived: computed from documented figures, with the working shown;
 *  - estimated: a judgement where no source has been found, said so;
 *  - calibrated: chosen for gameplay against measured play, and provisional by intent.
 *
 * Status (M10a): the game reads its hauling figures from this table (company/haul.ts), marked
 * "in game". Older figures in use still live where they always have (company/*.ts), mirrored here
 * with their standing. The analysis models read the proposed figures from here, so that the game,
 * M10 and M10.0 share one set of assumptions.
 * Ranges are what sensitivity analysis sweeps; `value` is the working choice.
 */

export type Standing = "documented" | "derived" | "estimated" | "calibrated";

export interface Figure {
  id: string;
  what: string;
  value: number;
  unit: string;
  /** Low and high for sensitivity analysis, where uncertain. */
  range?: [number, number];
  standing: Standing;
  confidence: "high" | "medium" | "low";
  /** Where it comes from, or how it was worked out. */
  source: string;
  /** In the game now, proposed for M10, or for M10.0's modelling only. */
  use: "in game" | "proposed (M10)" | "modelling (M10.0)";
  notes?: string;
}

export const ECONOMY_1890: readonly Figure[] = [
  // ── Prices
  { id: "price.annual", what: "Crude oil price at the railhead, by year (1890–1905)", value: 0.77, unit: "$/bbl (1890)", standing: "documented", confidence: "medium", source: "US EIA, first-purchase price, annual (series F000000__3)", use: "in game", notes: "A national average, not a Gulf Coast price: no Gulf Coast series is documented before 1901, and Beaumont fell to about 3¢ in 1901. Held at 1905 after." },
  { id: "price.withinYear", what: "How far the price moved within a year", value: 0.45, unit: "fraction", range: [0.2, 3], standing: "documented", confidence: "low", source: "Tarbell, History of the Standard Oil Company: crude 53½¢ in January 1892, 78⅜¢ in December; Lima 15¢ to 60¢ in 1895 (newspaper report)", use: "modelling (M10.0)", notes: "Posted prices moved by Standard's notice; a producer could not know next year's. The basis for seeded price uncertainty." },
  { id: "royalty", what: "Landowner's royalty", value: 0.125, unit: "fraction of oil", standing: "documented", confidence: "high", source: "The one-eighth royalty, the historical standard (DESIGN.md §4.5)", use: "in game" },
  // ── The rig, the crew, the hole
  { id: "rig.new", what: "A cable-tool rig and tools, new", value: 1500, unit: "$", standing: "documented", confidence: "medium", source: "Period supply-house prices (DESIGN.md §9, decision 10)", use: "in game" },
  { id: "rig.used", what: "A used rig", value: 900, unit: "$", standing: "estimated", confidence: "low", source: "Judgement: 60% of new", use: "in game" },
  { id: "rig.resale", what: "What a rig fetches when sold or seized", value: 750, unit: "$", standing: "estimated", confidence: "low", source: "Judgement: half of new", use: "in game" },
  { id: "crew.day", what: "Tool dresser, boiler, fuel and water, a day", value: 9, unit: "$/day", standing: "estimated", confidence: "low", source: "Judgement; no 1890s Texas wage source found yet", use: "in game" },
  { id: "driller.day", what: "The starting driller's wage", value: 3, unit: "$/day", range: [2.5, 5.5], standing: "estimated", confidence: "low", source: "Judgement; candidates range $2.50–5.50 by reputation", use: "in game" },
  { id: "rigUp", what: "Raising a derrick", value: 350, unit: "$", standing: "estimated", confidence: "low", source: "Judgement: timber and rig-builders' days", use: "in game" },
  { id: "casing.10in", what: "10-inch casing", value: 0.5, unit: "$/ft", standing: "estimated", confidence: "low", source: "Judgement", use: "in game" },
  { id: "cap", what: "Capping a well", value: 80, unit: "$", standing: "estimated", confidence: "low", source: "Judgement", use: "in game" },
  // ── Money
  { id: "interest", what: "Bank interest", value: 0.1, unit: "a year", standing: "estimated", confidence: "medium", source: "A frontier bank's rate (DESIGN.md §9, decision 10)", use: "in game" },
  { id: "advance.oil", what: "What the bank lends against a half-year of production", value: 0.75, unit: "fraction", standing: "calibrated", confidence: "low", source: "M5 balance work", use: "in game" },
  { id: "start.cash", what: "The company's purse at the start", value: 2500, unit: "$", range: [1500, 6000], standing: "calibrated", confidence: "low", source: "Step 5.2 P0 (30 Nov 2026): recalibrated to the calibrated drilling pace ($1,500 bought one attempt; $2,500 restores the measured first hour). Before: M2 balance work; the original slice planned about $4,000 (DESIGN.md §5), itself a design estimate", use: "in game", notes: "Stage 1 sweeps $1,500, $2,500, $4,000 and $6,000 in the harness only." },
  { id: "syndicate.share", what: "The backers' share of every barrel's net, for good", value: 0.5, unit: "fraction", range: [0.33, 0.67], standing: "estimated", confidence: "low", source: "Spindletop's arrangement as indicated: Lucas kept about an eighth after Guffey and Galey's Mellon-financed backing (Wikipedia; EBSCO, about a $400,000 Mellon loan, single source)", use: "modelling (M10.0)" },
  { id: "syndicate.deadline", what: "Months the backers allow before a well must be started", value: 6, unit: "months", standing: "estimated", confidence: "low", source: "Judgement", use: "modelling (M10.0)" },
  // ── Land
  { id: "lease.perAcre", what: "A lease bonus on plain prairie", value: 0.4, unit: "$/acre", standing: "calibrated", confidence: "low", source: "M2", use: "in game" },
  { id: "lease.rental", what: "Delay rental", value: 0.1, unit: "$/acre a year", standing: "calibrated", confidence: "low", source: "M2", use: "in game" },
  // ── Getting oil to market
  { id: "haul.flat", what: "Hauling to the railhead, flat", value: 0.2, unit: "$/bbl", standing: "calibrated", confidence: "low", source: "M4; equals about 5½ miles of wagon freight (haul.perMile)", use: "in game" },
  { id: "haul.limit", what: "What the teams carry from one well in a day", value: 150, unit: "bbl/day", standing: "calibrated", confidence: "low", source: "M4", use: "in game", notes: "Every well's opening flow (540–1,820 bbl/day) exceeds it." },
  { id: "freight.tonMile", what: "Wagon freight in Texas", value: 0.2, unit: "$/ton-mile", range: [0.1, 0.3], standing: "documented", confidence: "medium", source: "Texas State Library, railroad exhibit: teamsters about 20¢ a ton a mile; a 1916 Book of Texas gives the same", use: "proposed (M10)", notes: "Before the Civil War; 1890s rates on short local hauls likely similar or lower." },
  { id: "barrel.tons", what: "A barrel of crude with its barrel", value: 0.185, unit: "short tons", standing: "derived", confidence: "medium", source: "42 gal × about 7.3 lb (crude near 0.87) + a wooden barrel of about 64 lb = about 370 lb", use: "proposed (M10)" },
  { id: "haul.perMile", what: "Wagon freight per barrel-mile", value: 0.037, unit: "$/bbl-mile", range: [0.018, 0.25], standing: "derived", confidence: "low", source: "freight.tonMile × barrel.tons", use: "in game", notes: "General freight on Texas roads; no Texas oil-teaming rate has been found (Stage 2 research). Pennsylvania 1860s: about $4 a barrel to railheads 20–30 miles away (13–20¢ a barrel-mile) and over $1 for short hauls, rising with the depth of the mud (Petroleum History Institute; Nautilus; the Densmore marker)." },
  { id: "haul.fixed", what: "A charge per barrel hauled whatever the distance: barrels, loading, the railhead", value: 0.109, unit: "$/bbl", range: [0, 0.2], standing: "calibrated", confidence: "low", source: "Calibrated so that a field at the median distance (1.9 miles) pays today's 20¢. Supported in kind, not in amount: Pennsylvania short hauls cost over $1 a barrel, far above their mileage (Petroleum History Institute)", use: "in game", notes: "What a pipeline saves beyond the mileage. No period figure found." },
  { id: "wagon.bbl", what: "Barrels a wagon carries", value: 6, unit: "bbl", range: [5, 10], standing: "documented", confidence: "medium", source: "Pennsylvania, 1860s: one-ton loads, six barrels to the wagon (Nautilus, 'How the Oil Pipeline Began'); 1,800–2,500 lb of crude a wagon (PHMSA, Early Days)", use: "in game" },
  { id: "wagon.milesDay", what: "Miles a loaded team covers in a day, there and back", value: 20, unit: "miles/day", range: [14, 26], standing: "estimated", confidence: "medium", source: "2–3 mph over a ten-hour day on prairie roads; less in the wet", use: "in game" },
  { id: "teams.field", what: "Teams to be had in a new field, before demand draws more", value: 25, unit: "teams", range: [10, 60], standing: "estimated", confidence: "low", source: "Judgement: Beaumont's teamsters in 1890", use: "in game" },
  { id: "haul.roadFactor", what: "Road miles per straight-line mile to the railroad", value: 1.3, unit: "ratio", range: [1.1, 1.5], standing: "estimated", confidence: "low", source: "Judgement: section-line roads round the prairie", use: "in game" },
  { id: "teams.lagDays", what: "Days for teams to come to, or leave, a field toward what it needs", value: 60, unit: "days", range: [20, 180], standing: "estimated", confidence: "low", source: "Judgement; Pithole drew thousands of teamsters within months (AOGHS), no rate of arrival found", use: "in game" },
  { id: "haul.rateLagDays", what: "Days for the going rate to move to what the field's demand makes it", value: 10, unit: "days", range: [5, 30], standing: "estimated", confidence: "low", source: "Judgement", use: "in game" },
  { id: "haul.priceCap", what: "The most the haul rate rises above its base when teams are short", value: 4, unit: "times", range: [2, 5], standing: "estimated", confidence: "low", source: "Judgement; Pennsylvania teamsters' $3–5 a barrel in the worst of the 1860s", use: "in game" },
  { id: "teams.max", what: "The most teams a district can field, however well hauling pays", value: 0, unit: "teams (0 = no ceiling)", range: [40, 80], standing: "estimated", confidence: "low", source: "Judgement; Jefferson County's population in 1890 was about 5,900 (US Census)", use: "modelling (M10.0)" },
  { id: "roads.wet", what: "Trips a day in the wet months (November–March), as a share of the dry", value: 1, unit: "fraction", range: [0.25, 1], standing: "estimated", confidence: "low", source: "Judgement: coastal-prairie roads in about 55 inches of rain a year", use: "modelling (M10.0)" },
  { id: "teams.premium", what: "How the price per barrel rises when demand outruns the teams", value: 1, unit: "elasticity", range: [0.5, 2], standing: "calibrated", confidence: "low", source: "To be measured: Pennsylvania teamsters charged $3–5 a barrel when scarce (petroleumhistory.org; NPR, 2015)", use: "in game" },
  { id: "pipe.perMile", what: "A small field line to the railhead, laid", value: 4000, unit: "$/mile", range: [1500, 10000], standing: "estimated", confidence: "low", source: "Early lines into the oil region cost $7,500–10,000 a mile (NBER, The American Petroleum Industry); laying a 6-inch trunk line cost about $815 a mile without the pipe (Tidewater, 1879). No 1890s figure for a 2–3-inch line has been found.", use: "proposed (M10)" },
  { id: "pipe.capacity", what: "A 2-inch line's capacity", value: 1900, unit: "bbl/day", range: [1000, 2500], standing: "documented", confidence: "medium", source: "Van Syckel's 1865 line pumped about 81 bbl an hour", use: "in game" },
  { id: "pipe.tariff", what: "What a purchaser's line charged a barrel to carry oil", value: 0.12, unit: "$/bbl", range: [0.05, 0.25], standing: "documented", confidence: "medium", source: "Oil Investors' Journal, 1903–05 (Gulf Coast): Texas Co. Sour Lake–Beaumont 15¢, to Port Arthur 25¢, Beaumont to cars 5¢ (1 June 1903); 1904 tariff 5–15¢ by distance; Guffey Feb 1905: 6¢ to 15¢, storage 1¢ a barrel a month, 3% deducted for sediment. Henrietta (N. Texas): 10¢ gathering to the railroad (1904). Earlier: National Transit 20¢, independents 15¢ (1893; NBER)", use: "proposed (M10)", notes: "A short gathering run was 5–6¢; a field to a railhead or port 12–15¢. Loading on cars a further 5¢ ('the usual loading charge', Texas Co. notice No. 11, 1905)." },
  { id: "pipe.days", what: "Laying a few miles of line", value: 30, unit: "days", range: [15, 60], standing: "estimated", confidence: "low", source: "Judgement", use: "proposed (M10)" },
  // ── Storage
  // ── M10b: the purchaser's gathering line
  { id: "line.tariffBase", what: "A purchaser's line: the tariff for a short run", value: 0.05, unit: "$/bbl", range: [0.05, 0.06], standing: "documented", confidence: "medium", source: "Oil Investors' Journal, 1 July 1904 (Texas Co.: Batson to Saratoga 5¢); 18 Feb 1905 (Guffey: short runs 5–6¢); a proposed 1905 Texas bill: 5¢ for five miles or less", use: "in game" },
  { id: "line.tariffFreeMiles", what: "Miles a short-run tariff covers", value: 5, unit: "miles", standing: "documented", confidence: "low", source: "A proposed 1905 Texas pipeline bill (O'Brien-John), not law: 5¢ to five miles [OCR]", use: "in game", notes: "The form of a proposed regulation, used for the shape of the tariff; actual company schedules were set run by run." },
  { id: "line.tariffPerMile", what: "Tariff per mile beyond the short run", value: 0.0025, unit: "$/bbl-mile", standing: "documented", confidence: "low", source: "The same proposed 1905 bill: one-fourth of one cent a barrel a mile [OCR]", use: "in game", notes: "Fields in the game lie within about five miles of the railroad, so the short-run tariff nearly always applies." },
  { id: "line.loading", what: "Loading oil on railroad cars", value: 0.05, unit: "$/bbl", standing: "documented", confidence: "high", source: "Texas Co. Pipe Line Notice No. 11, 30 Jan 1905 (signed J. S. Cullinan): '5 cents a barrel. This is the usual loading charge.' (OIJ, 3 Feb 1905); Beaumont to cars 5¢ (OIJ, 1 June 1903)", use: "in game" },
  { id: "line.storage", what: "Storage in the purchaser's tanks", value: 0.01, unit: "$/bbl-month", standing: "documented", confidence: "medium", source: "Guffey company, Feb 1905: '33½ cents per day on each 1000 barrels, equivalent to 1 cent a barrel per month' (OIJ, 18 Feb 1905)", use: "in game", notes: "Charged in the game on oil held from the day it is run to the month's sale: the monthly sale is the game's convention, so how long oil is held is a calibration." },
  { id: "line.sediment", what: "Deducted from oil run, for dirt and sediment", value: 0.03, unit: "fraction", standing: "documented", confidence: "medium", source: "Guffey company 'deducts 3 per cent from all oil received into its lines from wells on account of dirt and sediment' (OIJ, 18 Feb 1905)", use: "in game" },
  { id: "line.costPerMile", what: "Laying a line, a mile", value: 4400, unit: "$/mile", range: [4400, 6700], standing: "derived", confidence: "low", source: "Mineral Resources 1901 p.577: 125 miles of 10- to 4-inch pipe, laid, $550,200 (= $4,402 a mile); MR 1903 p.674: about 300 miles, $2,000,000 (= $6,667)", use: "in game", notes: "Trunk lines of larger pipe than a field's gathering line: a high figure for a short field line." },
  { id: "line.reachKm", what: "How far from its field end a line gathers", value: 1.5, unit: "km", range: [1, 3], standing: "estimated", confidence: "low", source: "Judgement: a field's gathering laterals", use: "in game" },
  { id: "line.paybackYears", what: "Years in which a purchaser wants a line paid for by its runs", value: 2, unit: "years", range: [1, 4], standing: "estimated", confidence: "low", source: "Judgement; no purchaser's criteria found", use: "in game" },
  { id: "line.expectShare", what: "Share of today's runs a purchaser expects, on average, over those years", value: 0.5, unit: "fraction", range: [0.3, 0.8], standing: "estimated", confidence: "low", source: "Judgement: Gulf Coast wells' flowing life was 'a few weeks… rarely more than a few months' (B282 pp.37–38)", use: "in game" },
  { id: "line.provenMonths", what: "Months a field must keep shipping enough before a line is laid", value: 2, unit: "months", range: [1, 4], standing: "estimated", confidence: "low", source: "Judgement; Cullinan contracted only once Corsicana had shown its oil (1897)", use: "in game" },
  { id: "line.layDays", what: "Days to lay a field line", value: 14, unit: "days", range: [7, 30], standing: "estimated", confidence: "low", source: "Texas Historical Commission marker: Guffey's 11-mile line 'to the railroad in two weeks' time'", use: "in game" },
  { id: "line.layDaysPerMile", what: "Days more a mile", value: 1, unit: "days/mile", range: [0.5, 2], standing: "estimated", confidence: "low", source: "Judgement from the same marker", use: "in game" },
  { id: "line.upkeepBblMonth", what: "A month's runs below which a line does not pay its keep", value: 3000, unit: "bbl/month", range: [1000, 6000], standing: "estimated", confidence: "low", source: "Judgement; steel tanks at Batson 'were rapidly being removed to newer fields' as it declined (B282 p.56)", use: "in game" },
  { id: "line.slowMonthsToTakeUp", what: "Slow months in a row before a purchaser takes its line up", value: 3, unit: "months", range: [2, 6], standing: "estimated", confidence: "low", source: "Judgement", use: "in game" },
  { id: "line.leasePremium", what: "How much more land asks within a line's reach", value: 1.5, unit: "times", range: [1.2, 2], standing: "calibrated", confidence: "low", source: "No period figure found; owners asked more for land near production (Corsicana, Spindletop)", use: "in game" },
  { id: "rig.demandDays", what: "Days ventures must have waited for a rig before a contractor sends one to the county", value: 30, unit: "days", range: [14, 90], standing: "estimated", confidence: "low", source: "Judgement: word of a field short of rigs reached contractors in other fields (Corsicana, Pennsylvania, Texas water-well firms) and a contract was made; no period figure found", use: "in game" },
  { id: "rig.railDays", what: "Days for a contractor's rig to come into the county by rail", value: 14, unit: "days", range: [7, 30], standing: "estimated", confidence: "low", source: "Judgement: the Hamills brought their rig from Corsicana to Beaumont by rail in 1900 (American Heritage); no time recorded", use: "in game" },
  { id: "rig.ventureWaitDays", what: "Days a venture will wait for a rig before it gives up its lease", value: 180, unit: "days", range: [90, 365], standing: "estimated", confidence: "low", source: "Judgement: within a lease's one-year term (the leases' primary term, DESIGN.md §4.5)", use: "in game" },
  { id: "rig.footage", what: "Contract drilling by the foot: what a venture pays a contractor for each foot made", value: 0.6, unit: "$/ft", range: [0.45, 1], standing: "documented", confidence: "low", source: "NBER (Williamson, Andreano & Menezes 1966), Table 9: $0.60/ft, western Pennsylvania 1886–88 (VERIFIED); $0.45 in 1897–98. Applied to Texas in 1890 as an estimate: no Gulf Coast rate found", use: "in game", notes: "The figure is documented; its use for Jefferson County is an estimate." },
  { id: "rig.dayRate", what: "Contract drilling by the day: what a venture pays for a day of the contractor's rig and crew", value: 21, unit: "$/day", range: [12, 30], standing: "derived", confidence: "low", source: "Derived: the footage rate times the 35 ft a day a rival hole is made (a calibrated rate). Day work in the 1890s: not found", use: "in game" },
  { id: "rig.workDayCost", what: "A contractor's cost of a day's drilling: crew, driller and fuel", value: 12, unit: "$/day", range: [8, 18], standing: "estimated", confidence: "low", source: "The company's own day rate for its crew and an ordinary driller (crew.ts); 1890 wages not found", use: "in game" },
  { id: "rig.idleDayCost", what: "A contractor's cost of a day with its rig idle: keeping its driller and tools, and board", value: 4, unit: "$/day", range: [2, 8], standing: "estimated", confidence: "low", source: "Judgement: the crew laid off, the driller kept on (about $3/day, unverified) and the outfit kept up", use: "in game" },
  { id: "rig.arrivalCash", what: "A contractor's working money when its rig comes into the county", value: 1000, unit: "$", range: [300, 3000], standing: "estimated", confidence: "low", source: "Judgement: about three months of a working rig's costs; no contractor's capital found", use: "in game" },
  { id: "rig.railCost", what: "Shipping a contractor's rig by rail into or out of the county", value: 100, unit: "$", range: [50, 300], standing: "estimated", confidence: "low", source: "Judgement; no freight rate for a rig found (rails' general freight about 1¢ a ton-mile is unverified)", use: "in game" },
  { id: "pit.capacity", what: "An earthen pit", value: 25000, unit: "bbl", range: [25000, 350000], standing: "documented", confidence: "medium", source: "Barrett, earthen storage in Southeast Texas (GCAGS 2008): 25,000 to over 350,000 bbl; 18.8 million bbl of earthen storage by 1904", use: "proposed (M10)" },
  { id: "pit.cost", what: "Digging and banking an earthen reservoir", value: 0.072, unit: "$/bbl capacity", range: [0.072, 0.13], standing: "documented", confidence: "medium", source: "Mineral Resources of the U.S. 1901, p.577 (L. C. Sands, Oil Well Supply Co.): earthen reservoirs at Beaumont 'cost 7.2 cents per barrel'; MR 1904 p.716: open earthen tankage 1901–04 'at 13 cents'", use: "proposed (M10)", notes: "Gulf Coast, 1901–04: a decade after the game opens, and for heavy flush crude. Covered earthen storage cost more." },
  { id: "pit.lossYear1", what: "Oil a pit loses in its first year", value: 0.09, unit: "fraction", range: [0.08, 0.1], standing: "documented", confidence: "medium", source: "Barrett: 8–10% in the first year by all means (seepage, evaporation, emulsion, fire)", use: "proposed (M10)" },
  { id: "pit.lossLater", what: "Oil a pit loses a year after", value: 0.04, unit: "fraction a year", range: [0.03, 0.05], standing: "documented", confidence: "medium", source: "Barrett: 3–5% a year", use: "proposed (M10)" },
  { id: "pit.fire", what: "Chance of a fire in a pit holding oil, a year", value: 0.04, unit: "a year", range: [0.01, 0.1], standing: "estimated", confidence: "low", source: "Judgement from 'fires were commonplace, leaping from one well or tank to the next' (Barrett) and lightning's toll on tanks (Business History Review, 'Lightning Strikes Back', 1859–1897). Provisional, approved.", use: "proposed (M10)" },
  { id: "tank.wood.size", what: "A wooden tank", value: 1200, unit: "bbl", range: [250, 1200], standing: "documented", confidence: "medium", source: "PHMSA, Early Days: early wooden tanks about 1,200 bbl", use: "proposed (M10)" },
  { id: "tank.wood.cost", what: "A wooden tank, raised", value: 0.375, unit: "$/bbl capacity", range: [0.3, 0.4], standing: "documented", confidence: "medium", source: "Mineral Resources 1901, p.577: wooden tanks at Beaumont 'cost 37½ cents per barrel' [OCR '37i']", use: "proposed (M10)" },
  { id: "tank.iron.size", what: "An iron tank", value: 15000, unit: "bbl", range: [15000, 35000], standing: "documented", confidence: "medium", source: "PHMSA: wrought-iron tanks about 15,000 bbl; 35,000 bbl by the 1880s–1890s (Oil Well Supply Co. catalogue, 1892; ETHW)", use: "proposed (M10)" },
  { id: "tank.iron.cost", what: "An iron tank, raised", value: 0.25, unit: "$/bbl capacity", range: [0.125, 0.26], standing: "documented", confidence: "medium", source: "Mineral Resources 1901, p.577: iron tanks completed at Beaumont 'cost 25 cents per barrel', building at 12½¢; MR 1904 p.716: steel tankage 'at 25 cents'; OIJ 15 Feb 1903: 'steel and earthen tanks, costing anywhere from 15 to 26 cents a barrel'", use: "proposed (M10)" },
  { id: "tank.loss", what: "Oil a tank loses a year", value: 0.01, unit: "fraction a year", range: [0.005, 0.02], standing: "estimated", confidence: "low", source: "Judgement: evaporation from a roofed tank", use: "proposed (M10)" },
  { id: "tank.fire", what: "Chance of a fire at a tank holding oil, a year", value: 0.01, unit: "a year", range: [0.003, 0.03], standing: "estimated", confidence: "low", source: "Judgement: lightning took iron tanks too (Business History Review); far less than open pits", use: "proposed (M10)" },
];

/** A figure by id (throws on a typo, so a model cannot silently use a wrong number). */
export function fig(id: string): Figure {
  const f = ECONOMY_1890.find((x) => x.id === id);
  if (!f) throw new Error(`No economic figure "${id}"`);
  return f;
}
