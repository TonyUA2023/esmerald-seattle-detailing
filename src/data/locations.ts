/**
 * Service area: Greater Seattle (King, Snohomish & Pierce counties, Washington).
 * Every entry generates an indexable landing page at /locations/wa/<city>.
 * Keep the content real and local — search engines ignore copy-paste city pages.
 */
export interface Location {
  state: 'wa';
  stateName: 'Washington';
  city: string; // URL slug
  cityName: string;
  county: 'King' | 'Snohomish' | 'Pierce';
  region: 'Seattle' | 'Eastside' | 'North End' | 'South King' | 'South Sound';
  lat: number;
  lng: number;
  zips: string[];
  neighborhoods: string[];
  /** Main roads — used for local copy ("we cover everything from X to Y") */
  roads: string[];
  /** Slugs of neighbouring service areas (internal linking) */
  nearby: string[];
  /** One or two sentences unique to this city */
  intro: string;
  /** A local car-care angle unique to this city */
  localTip: string;
  /** Typical drive time from central Seattle, in minutes */
  minutesFromSeattle: number;
}

const L = (l: Omit<Location, 'state' | 'stateName'>): Location => ({ state: 'wa', stateName: 'Washington', ...l });

export const locations: Location[] = [
  L({
    city: 'seattle', cityName: 'Seattle', county: 'King', region: 'Seattle', lat: 47.6062, lng: -122.3321,
    zips: ['98101', '98102', '98103', '98104', '98105', '98106', '98107', '98108', '98109', '98112', '98115', '98116', '98117', '98118', '98119', '98121', '98122', '98125', '98126', '98133', '98134', '98136', '98144', '98146', '98177', '98178', '98195', '98199'],
    neighborhoods: ['Capitol Hill', 'Queen Anne', 'Ballard', 'Fremont', 'Green Lake', 'Wallingford', 'West Seattle', 'Beacon Hill', 'Magnolia', 'Ravenna', 'Columbia City', 'South Lake Union'],
    roads: ['I-5', 'SR 99', 'I-90'],
    nearby: ['shoreline', 'mercer-island', 'bellevue', 'burien', 'tukwila'],
    intro: 'From high-rise garages in South Lake Union to driveways in Ballard and West Seattle, we detail your car wherever it is parked — no trips across town and no waiting room.',
    localTip: 'Seattle’s long wet season leaves road film and brake dust baked onto paint and wheels; a clay-bar decontamination and a fresh sealant every few months keeps water beading off instead of soaking in.',
    minutesFromSeattle: 0,
  }),
  L({
    city: 'bellevue', cityName: 'Bellevue', county: 'King', region: 'Eastside', lat: 47.6101, lng: -122.2015,
    zips: ['98004', '98005', '98006', '98007', '98008'],
    neighborhoods: ['Downtown Bellevue', 'West Bellevue', 'Somerset', 'Factoria', 'Crossroads', 'Newport Hills', 'Bridle Trails', 'Lake Hills', 'Eastgate', 'Wilburton'],
    roads: ['I-405', 'I-90', 'SR 520'],
    nearby: ['redmond', 'kirkland', 'mercer-island', 'issaquah', 'newcastle'],
    intro: 'Bellevue drivers book us for office-garage details downtown and weekend full details at home in Somerset, Newport Hills and Bridle Trails.',
    localTip: 'Daily I-405 and SR 520 commutes coat the lower panels in grime — our exterior package focuses on rocker panels, wheel wells and door jambs that drive-through washes miss.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'redmond', cityName: 'Redmond', county: 'King', region: 'Eastside', lat: 47.674, lng: -122.1215,
    zips: ['98052', '98053'],
    neighborhoods: ['Downtown Redmond', 'Overlake', 'Education Hill', 'Grass Lawn', 'Willows/Rose Hill', 'Bear Creek', 'Redmond Ridge', 'Idylwood'],
    roads: ['SR 520', 'SR 202', 'Redmond-Woodinville Rd'],
    nearby: ['kirkland', 'bellevue', 'woodinville', 'sammamish', 'bothell'],
    intro: 'We serve Redmond homes and workplace parking lots from Overlake to Redmond Ridge, so your car gets detailed while you work or work from home.',
    localTip: 'Tall evergreens around Education Hill and Redmond Ridge drop sap and needles on parked cars — sap is safest removed by hand before it etches the clear coat.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'kirkland', cityName: 'Kirkland', county: 'King', region: 'Eastside', lat: 47.6815, lng: -122.2087,
    zips: ['98033', '98034'],
    neighborhoods: ['Downtown Kirkland', 'Juanita', 'Houghton', 'Rose Hill', 'Totem Lake', 'Finn Hill', 'Kingsgate', 'Market', 'Norkirk'],
    roads: ['I-405', 'Lake Washington Blvd', 'NE 85th St'],
    nearby: ['bellevue', 'redmond', 'bothell', 'kenmore', 'woodinville'],
    intro: 'From the waterfront condos near Marina Park to family homes in Juanita, Finn Hill and Rose Hill, we bring the full detailing setup to your Kirkland driveway.',
    localTip: 'Lakefront parking means more bird droppings and hard-water spots — both are acidic and should be removed within days to avoid permanent marks in the paint.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'mercer-island', cityName: 'Mercer Island', county: 'King', region: 'Eastside', lat: 47.5707, lng: -122.2221,
    zips: ['98040'],
    neighborhoods: ['Town Center', 'North End', 'First Hill', 'East Seattle', 'Mercerdale', 'South End'],
    roads: ['I-90', 'Island Crest Way', 'East Mercer Way'],
    nearby: ['bellevue', 'seattle', 'newcastle', 'renton'],
    intro: 'Mercer Island residents book us for quiet, self-contained details right in the driveway — we bring our own water and power, so there is no hose or outlet needed.',
    localTip: 'Shaded, tree-lined streets keep cars damp longer, which encourages mildew in carpets and seals; our interior package includes an anti-microbial steam treatment.',
    minutesFromSeattle: 15,
  }),
  L({
    city: 'issaquah', cityName: 'Issaquah', county: 'King', region: 'Eastside', lat: 47.5301, lng: -122.0326,
    zips: ['98027', '98029'],
    neighborhoods: ['Issaquah Highlands', 'Talus', 'Olde Town', 'Squak Mountain', 'Klahanie', 'Gilman'],
    roads: ['I-90', 'SR 900', 'Issaquah-Fall City Rd'],
    nearby: ['sammamish', 'bellevue', 'newcastle', 'snoqualmie'],
    intro: 'Issaquah’s trailheads and mountain roads are hard on cars — we restore interiors full of mud, sand and dog hair in the Highlands, Talus and Olde Town.',
    localTip: 'After winter trips over Snoqualmie Pass, de-icer and road grime cling to the undercarriage and wheels; a thorough wheel and lower-panel decontamination stops corrosion early.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'sammamish', cityName: 'Sammamish', county: 'King', region: 'Eastside', lat: 47.6163, lng: -122.0356,
    zips: ['98074', '98075'],
    neighborhoods: ['Sammamish Plateau', 'Pine Lake', 'Klahanie', 'Trossachs', 'Inglewood', 'Beaver Lake'],
    roads: ['228th Ave SE', 'East Lake Sammamish Pkwy', 'Issaquah-Pine Lake Rd'],
    nearby: ['issaquah', 'redmond', 'bellevue'],
    intro: 'Sammamish families book our full detail for the minivans and 3-row SUVs that do every school run, sports practice and Costco trip on the Plateau.',
    localTip: 'Kids, sports gear and pets make fabric seats the first thing to go — hot-water extraction pulls out the spills and odors a vacuum leaves behind.',
    minutesFromSeattle: 30,
  }),
  L({
    city: 'newcastle', cityName: 'Newcastle', county: 'King', region: 'Eastside', lat: 47.5301, lng: -122.1557,
    zips: ['98056', '98059'],
    neighborhoods: ['Olympus', 'China Creek', 'Newcastle Golf Club area', 'Hazelwood', 'Lake Boren'],
    roads: ['Coal Creek Pkwy', 'I-405', 'SR 900'],
    nearby: ['bellevue', 'renton', 'issaquah', 'mercer-island'],
    intro: 'Tucked between Bellevue and Renton, Newcastle is a quick stop on our Eastside route — we detail at homes around Lake Boren, Olympus and China Creek.',
    localTip: 'Hilly neighborhoods mean more brake dust on the front wheels; iron-removing wheel cleaner dissolves it without scratching the finish.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'renton', cityName: 'Renton', county: 'King', region: 'South King', lat: 47.4829, lng: -122.2171,
    zips: ['98055', '98056', '98057', '98058', '98059'],
    neighborhoods: ['Renton Highlands', 'Downtown Renton', 'The Landing', 'Fairwood', 'Benson Hill', 'Kennydale', 'Talbot Hill'],
    roads: ['I-405', 'SR 167', 'SR 169'],
    nearby: ['newcastle', 'tukwila', 'kent', 'mercer-island', 'bellevue'],
    intro: 'From the Renton Highlands to Fairwood and Benson Hill, we bring a fully self-sufficient detailing van to your home or workplace in Renton.',
    localTip: 'The I-405 / SR 167 interchange is one of the region’s busiest — a protective sealant makes it much easier to wash off the traffic film between details.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'tukwila', cityName: 'Tukwila', county: 'King', region: 'South King', lat: 47.474, lng: -122.2610,
    zips: ['98168', '98188'],
    neighborhoods: ['Southcenter', 'Allentown', 'Foster', 'Riverton', 'Cascade View'],
    roads: ['I-5', 'I-405', 'SR 518'],
    nearby: ['renton', 'seatac', 'burien', 'kent', 'seattle'],
    intro: 'We detail cars at homes and business parking lots around Southcenter, Foster and Riverton — a convenient stop between Seattle and the South End.',
    localTip: 'Airport-area and freeway traffic leaves a fine black film on light-colored cars; a clay bar removes the bonded contamination a wash can’t.',
    minutesFromSeattle: 15,
  }),
  L({
    city: 'burien', cityName: 'Burien', county: 'King', region: 'South King', lat: 47.4704, lng: -122.3468,
    zips: ['98146', '98148', '98166', '98168'],
    neighborhoods: ['Downtown Burien', 'Seahurst', 'Gregory Heights', 'Shorewood', 'Boulevard Park', 'Three Tree Point'],
    roads: ['SR 509', 'SR 518', 'Ambaum Blvd'],
    nearby: ['seattle', 'tukwila', 'seatac', 'des-moines'],
    intro: 'Burien’s waterfront neighborhoods like Seahurst and Three Tree Point get salty Puget Sound air — we bring the full detail to your driveway.',
    localTip: 'Salt air near the Sound speeds up corrosion on chrome and unprotected trim; a wax or sealant every season adds a sacrificial layer.',
    minutesFromSeattle: 15,
  }),
  L({
    city: 'seatac', cityName: 'SeaTac', county: 'King', region: 'South King', lat: 47.4436, lng: -122.2967,
    zips: ['98158', '98188', '98198'],
    neighborhoods: ['McMicken Heights', 'Angle Lake', 'Bow Lake', 'Riverton Heights'],
    roads: ['I-5', 'SR 99', 'SR 518'],
    nearby: ['tukwila', 'burien', 'des-moines', 'kent'],
    intro: 'Back from a trip? Book a detail at your SeaTac home near Angle Lake or McMicken Heights and come home to a clean car.',
    localTip: 'Cars parked near the airport collect jet-fuel and exhaust residue; a decontamination wash brings back the gloss.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'des-moines', cityName: 'Des Moines', county: 'King', region: 'South King', lat: 47.4018, lng: -122.3243,
    zips: ['98198'],
    neighborhoods: ['Marina District', 'Redondo', 'Woodmont', 'Zenith', 'Pacific Ridge'],
    roads: ['SR 509', 'SR 99', 'I-5'],
    nearby: ['seatac', 'burien', 'federal-way', 'kent'],
    intro: 'From the Des Moines Marina to Redondo and Woodmont, we detail cars right at your home — ideal for waterfront homes where salt spray is a constant.',
    localTip: 'Marina and beach parking mean sand in the carpets and salt on the paint; our interior package pulls sand out of the fibers instead of just the surface.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'kent', cityName: 'Kent', county: 'King', region: 'South King', lat: 47.3809, lng: -122.2348,
    zips: ['98030', '98031', '98032', '98042'],
    neighborhoods: ['Kent East Hill', 'West Hill', 'Downtown Kent', 'Panther Lake', 'Meridian', 'Lake Meridian'],
    roads: ['SR 167', 'I-5', 'SR 516'],
    nearby: ['renton', 'tukwila', 'auburn', 'covington', 'des-moines'],
    intro: 'We cover Kent from the valley to the East Hill and Lake Meridian — book at home or at your work parking lot.',
    localTip: 'Warehouse and industrial traffic along SR 167 kicks up grit; a gentle two-bucket hand wash avoids grinding it into the paint.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'auburn', cityName: 'Auburn', county: 'King', region: 'South King', lat: 47.3073, lng: -122.2285,
    zips: ['98001', '98002', '98092'],
    neighborhoods: ['Lea Hill', 'Lakeland Hills', 'West Hill', 'Downtown Auburn', 'Lakeland'],
    roads: ['SR 167', 'SR 18', 'Auburn Way'],
    nearby: ['kent', 'federal-way', 'covington', 'puyallup'],
    intro: 'Auburn drivers on Lea Hill and Lakeland Hills book us for full interior resets and exterior protection without leaving home.',
    localTip: 'Trips up SR 18 toward the mountains bring mud and gravel; protecting lower panels with sealant makes them easier to clean.',
    minutesFromSeattle: 35,
  }),
  L({
    city: 'covington', cityName: 'Covington', county: 'King', region: 'South King', lat: 47.3582, lng: -122.1218,
    zips: ['98042'],
    neighborhoods: ['Covington Town Center', 'Timberlane', 'Wax Road area', 'Jenkins Creek'],
    roads: ['SR 18', 'SR 516'],
    nearby: ['kent', 'maple-valley', 'auburn'],
    intro: 'We bring our mobile detailing van to Covington homes around Timberlane and the Town Center — no drive to the city needed.',
    localTip: 'Rural back roads mean more road tar and bug splatter in summer; both come off safely with a dedicated pre-wash, not scrubbing.',
    minutesFromSeattle: 35,
  }),
  L({
    city: 'maple-valley', cityName: 'Maple Valley', county: 'King', region: 'South King', lat: 47.3926, lng: -122.0465,
    zips: ['98038'],
    neighborhoods: ['Lake Wilderness', 'Lake Meridian area', 'Elk Run', 'Wilderness Village'],
    roads: ['SR 169', 'SR 18', 'Kent-Kangley Rd'],
    nearby: ['covington', 'kent', 'renton', 'issaquah'],
    intro: 'Maple Valley homes around Lake Wilderness and Elk Run get the same full-service detail we offer in the city, right in your driveway.',
    localTip: 'Pollen season in the valley leaves a yellow film that scratches when wiped dry — always rinse it off first or let us do a touchless pre-wash.',
    minutesFromSeattle: 40,
  }),
  L({
    city: 'federal-way', cityName: 'Federal Way', county: 'King', region: 'South King', lat: 47.3223, lng: -122.3126,
    zips: ['98003', '98023'],
    neighborhoods: ['Twin Lakes', 'Dash Point', 'Redondo', 'Lakota', 'Steel Lake', 'Northshore'],
    roads: ['I-5', 'SR 99', 'SR 18'],
    nearby: ['auburn', 'des-moines', 'kent', 'tacoma'],
    intro: 'From Twin Lakes to Dash Point, Federal Way drivers can book a full mobile detail at home and skip the car-wash line on SR 99.',
    localTip: 'I-5 commuters pick up a lot of tar and bug residue at highway speed — we dissolve it before washing so nothing is scrubbed into the paint.',
    minutesFromSeattle: 35,
  }),
  L({
    city: 'tacoma', cityName: 'Tacoma', county: 'Pierce', region: 'South Sound', lat: 47.2529, lng: -122.4443,
    zips: ['98402', '98403', '98404', '98405', '98406', '98407', '98408', '98409', '98418', '98422', '98444', '98465', '98466'],
    neighborhoods: ['North End', 'Proctor', 'Stadium District', 'Old Town', 'Ruston', 'Hilltop', 'South Tacoma', 'Northeast Tacoma'],
    roads: ['I-5', 'SR 16', 'I-705'],
    nearby: ['federal-way', 'puyallup'],
    intro: 'We serve Tacoma from the North End and Proctor to Northeast Tacoma — book a detail at home and get your weekend back.',
    localTip: 'Port and industrial fallout near the tideflats leaves tiny iron particles in paint; an iron-removal treatment turns them purple and rinses them away.',
    minutesFromSeattle: 45,
  }),
  L({
    city: 'puyallup', cityName: 'Puyallup', county: 'Pierce', region: 'South Sound', lat: 47.1854, lng: -122.2929,
    zips: ['98371', '98372', '98373', '98374', '98375'],
    neighborhoods: ['South Hill', 'Downtown Puyallup', 'Sunrise', 'Silver Creek', 'Shaw Road area'],
    roads: ['SR 512', 'SR 167', 'Meridian Ave'],
    nearby: ['tacoma', 'auburn', 'federal-way'],
    intro: 'South Hill and Sunrise families book our full detail for daily drivers and family SUVs — we come to you anywhere in Puyallup.',
    localTip: 'Meridian traffic and farm-adjacent roads mean dusty interiors; a full interior detail with air-vent cleaning keeps allergens down.',
    minutesFromSeattle: 50,
  }),
  L({
    city: 'shoreline', cityName: 'Shoreline', county: 'King', region: 'North End', lat: 47.7557, lng: -122.3415,
    zips: ['98133', '98155', '98177'],
    neighborhoods: ['Richmond Beach', 'Echo Lake', 'Ridgecrest', 'North City', 'Hillwood', 'Innis Arden'],
    roads: ['I-5', 'SR 99', 'SR 104'],
    nearby: ['seattle', 'lake-forest-park', 'edmonds', 'mountlake-terrace'],
    intro: 'Just north of Seattle, we detail cars at homes in Richmond Beach, Ridgecrest, Echo Lake and North City.',
    localTip: 'Damp, shady driveways under big cedars encourage moss on window seals and trim — a quick cleaning and protectant prevents it.',
    minutesFromSeattle: 15,
  }),
  L({
    city: 'lake-forest-park', cityName: 'Lake Forest Park', county: 'King', region: 'North End', lat: 47.7568, lng: -122.2804,
    zips: ['98155'],
    neighborhoods: ['Sheridan Heights', 'Horizon View', 'Lake Forest Park Town Center', 'Brookside'],
    roads: ['SR 522', 'Ballinger Way'],
    nearby: ['shoreline', 'kenmore', 'bothell'],
    intro: 'Lake Forest Park’s wooded streets are perfect for a quiet driveway detail — our van is self-contained, so we never need your hose or outlet.',
    localTip: 'Falling leaves left on the hood and cowl hold moisture and stain the paint; removing them quickly keeps water channels clear too.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'kenmore', cityName: 'Kenmore', county: 'King', region: 'North End', lat: 47.7573, lng: -122.2440,
    zips: ['98028'],
    neighborhoods: ['Inglewood', 'Moorlands', 'Arrowhead', 'Uplake', 'Downtown Kenmore'],
    roads: ['SR 522', 'Juanita Dr'],
    nearby: ['bothell', 'lake-forest-park', 'kirkland', 'woodinville'],
    intro: 'At the north tip of Lake Washington, Kenmore is on our regular route — we detail at homes from Inglewood to Moorlands.',
    localTip: 'Boat and lake trips bring wet gear into the car; a steam interior treatment stops musty odors before they set in.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'bothell', cityName: 'Bothell', county: 'King', region: 'North End', lat: 47.7623, lng: -122.2054,
    zips: ['98011', '98012', '98021'],
    neighborhoods: ['Canyon Park', 'North Creek', 'Downtown Bothell', 'Queensborough', 'Thrasher’s Corner', 'Westhill'],
    roads: ['I-405', 'SR 522', 'SR 527'],
    nearby: ['kenmore', 'woodinville', 'kirkland', 'mill-creek', 'lynnwood'],
    intro: 'From Canyon Park offices to homes in North Creek and Queensborough, we bring mobile detailing to every corner of Bothell.',
    localTip: 'Business-park parking near Canyon Park means long days in the open; a UV-protectant on the dashboard prevents fading and cracking.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'woodinville', cityName: 'Woodinville', county: 'King', region: 'Eastside', lat: 47.7543, lng: -122.1635,
    zips: ['98072', '98077'],
    neighborhoods: ['Hollywood District', 'Wellington', 'Leota', 'Cottage Lake', 'Hollywood Hill'],
    roads: ['SR 522', 'SR 202', 'Woodinville-Duvall Rd'],
    nearby: ['bothell', 'redmond', 'kirkland', 'kenmore'],
    intro: 'Woodinville’s larger properties around Cottage Lake and Hollywood Hill are ideal for our self-contained van — we detail right where you park.',
    localTip: 'Gravel driveways and country roads chip the front bumper; a sealant makes chips less likely to rust and keeps bugs from sticking.',
    minutesFromSeattle: 30,
  }),
  L({
    city: 'mountlake-terrace', cityName: 'Mountlake Terrace', county: 'Snohomish', region: 'North End', lat: 47.7882, lng: -122.3087,
    zips: ['98043'],
    neighborhoods: ['Town Center', 'Melody Hill', 'Ballinger', 'Terrace Creek'],
    roads: ['I-5', '236th St SW', 'SR 104'],
    nearby: ['shoreline', 'edmonds', 'lynnwood'],
    intro: 'Right off I-5, Mountlake Terrace is an easy stop — we detail at homes around Ballinger Park and Melody Hill.',
    localTip: 'Short daily trips never let the car dry out inside; a steam treatment and fresh floor mats keep windows from fogging.',
    minutesFromSeattle: 20,
  }),
  L({
    city: 'edmonds', cityName: 'Edmonds', county: 'Snohomish', region: 'North End', lat: 47.8107, lng: -122.3774,
    zips: ['98020', '98026'],
    neighborhoods: ['The Bowl', 'Perrinville', 'Westgate', 'Five Corners', 'Esperance', 'Meadowdale'],
    roads: ['SR 104', 'SR 99', 'Edmonds Way'],
    nearby: ['shoreline', 'mountlake-terrace', 'lynnwood', 'mukilteo'],
    intro: 'From the Edmonds Bowl near the ferry dock to Perrinville and Meadowdale, we bring the full detailing setup to your driveway.',
    localTip: 'Ferry lines and waterfront parking mean salt spray; rinse it off soon and keep a layer of wax or sealant on the paint.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'lynnwood', cityName: 'Lynnwood', county: 'Snohomish', region: 'North End', lat: 47.8209, lng: -122.3151,
    zips: ['98036', '98037', '98087'],
    neighborhoods: ['Alderwood', 'City Center', 'Meadowdale', 'Martha Lake', 'Lynnwood Heights'],
    roads: ['I-5', 'I-405', 'SR 99', '196th St SW'],
    nearby: ['edmonds', 'mountlake-terrace', 'bothell', 'mill-creek', 'mukilteo'],
    intro: 'We serve Lynnwood from Alderwood to Martha Lake — perfect for commuters who want the car detailed while they are home.',
    localTip: 'The I-5 / I-405 merge is a magnet for brake dust and road film; regular decontamination keeps light-colored cars from turning gray.',
    minutesFromSeattle: 25,
  }),
  L({
    city: 'mill-creek', cityName: 'Mill Creek', county: 'Snohomish', region: 'North End', lat: 47.8601, lng: -122.2043,
    zips: ['98012', '98082'],
    neighborhoods: ['Mill Creek Town Center', 'Mill Creek Country Club', 'North Creek', 'Thomas Lake'],
    roads: ['SR 527', 'Bothell-Everett Hwy', '132nd St SE'],
    nearby: ['bothell', 'lynnwood', 'everett'],
    intro: 'Mill Creek homeowners book our full detail at home around the Town Center and Country Club — no need to drive to a shop.',
    localTip: 'HOA streets with mature trees drop sap and pollen in spring; frequent gentle washes prevent sap from etching the clear coat.',
    minutesFromSeattle: 30,
  }),
  L({
    city: 'mukilteo', cityName: 'Mukilteo', county: 'Snohomish', region: 'North End', lat: 47.9445, lng: -122.3046,
    zips: ['98275'],
    neighborhoods: ['Old Town', 'Harbour Pointe', 'Picnic Point', 'Olympus Terrace'],
    roads: ['SR 525', 'Mukilteo Speedway', 'SR 526'],
    nearby: ['edmonds', 'lynnwood', 'everett'],
    intro: 'Mukilteo’s waterfront by the ferry and the Harbour Pointe neighborhoods are part of our North End route.',
    localTip: 'Ferry commutes to Whidbey mean salt exposure — keep the paint and wheels protected with a sealant every season.',
    minutesFromSeattle: 35,
  }),
  L({
    city: 'everett', cityName: 'Everett', county: 'Snohomish', region: 'North End', lat: 47.979, lng: -122.2021,
    zips: ['98201', '98203', '98204', '98208'],
    neighborhoods: ['North Everett', 'Silver Lake', 'Bayside', 'Lowell', 'Valley View', 'View Ridge-Madison'],
    roads: ['I-5', 'SR 526', 'Evergreen Way'],
    nearby: ['mukilteo', 'mill-creek', 'lynnwood'],
    intro: 'We cover Everett from Silver Lake to North Everett and Bayside — book a detail at home or near your workplace.',
    localTip: 'Long commutes on I-5 and SR 526 build up interior dust and window film; an interior detail with glass cleaning restores clear visibility in the rain.',
    minutesFromSeattle: 40,
  }),
];

export function getLocation(state: string, city: string): Location | undefined {
  return locations.find((l) => l.state === state && l.city === city);
}

export const REGIONS: Location['region'][] = ['Seattle', 'Eastside', 'North End', 'South King', 'South Sound'];
