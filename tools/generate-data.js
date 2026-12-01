/* Builds assets/data/cruises.json (+ cruises.js fallback for file://).
   Run: node tools/generate-data.js */
const fs = require('fs');
const path = require('path');
const { destinations, cruiseLines, ships } = require('./seed');

const OUT = path.join(__dirname, '..', 'assets', 'data');
fs.mkdirSync(OUT, { recursive: true });

const amenityMap = {
  'azure-odyssey': ['wifi', 'pool', 'spa', 'theatre', 'fitness', 'specialty-dining', 'kids-club'],
  'azure-serenade': ['wifi', 'pool', 'spa', 'theatre', 'fitness', 'specialty-dining', 'kids-club', 'casino'],
  'meridian-majesty': ['wifi', 'pool', 'spa', 'fitness', 'specialty-dining', 'adults-only'],
  'meridian-aurora': ['wifi', 'pool', 'spa', 'theatre', 'fitness', 'specialty-dining', 'adults-only'],
  'lumina-voyager': ['wifi', 'pool', 'spa', 'theatre', 'fitness', 'kids-club', 'casino', 'water-park'],
  'lumina-radiance': ['wifi', 'pool', 'spa', 'theatre', 'fitness', 'kids-club', 'casino', 'water-park', 'specialty-dining'],
  'nordic-polaris': ['wifi', 'spa', 'fitness', 'specialty-dining'],
  'coral-explorer': ['wifi', 'pool', 'theatre', 'kids-club', 'water-park', 'fitness'],
  'coral-breeze': ['wifi', 'pool', 'spa', 'theatre', 'kids-club', 'water-park', 'casino', 'fitness'],
  'pearl-empress': ['wifi', 'pool', 'spa', 'theatre', 'casino', 'fitness', 'specialty-dining']
};
const tierRate = { Premium: 9800, Luxury: 24500, Contemporary: 7400, Expedition: 21000, Family: 6900 };

// [destinationId, shipId, departurePortId, nights, title, themes, tags]
const plan = [
  ['caribbean', 'lumina-voyager', 'miami', 7, 'Western Caribbean Escape', ['family', 'adventure'], ['bestseller']],
  ['caribbean', 'azure-serenade', 'miami', 5, 'Bahamas & Cozumel Getaway', ['short-getaway', 'family'], ['deal']],
  ['caribbean', 'meridian-aurora', 'san-juan', 10, 'Southern Caribbean Island Hopper', ['luxury', 'honeymoon'], ['new']],
  ['mediterranean', 'azure-odyssey', 'barcelona', 7, 'Western Mediterranean Highlights', ['honeymoon', 'family'], ['bestseller']],
  ['mediterranean', 'meridian-majesty', 'civitavecchia', 10, 'Greek Isles & Adriatic Gems', ['luxury', 'honeymoon'], ['deal']],
  ['mediterranean', 'lumina-radiance', 'barcelona', 12, 'Grand Mediterranean Voyage', ['family', 'luxury'], ['new']],
  ['alaska', 'azure-serenade', 'seattle', 7, 'Inside Passage & Glacier Bay', ['adventure', 'family'], ['bestseller']],
  ['alaska', 'nordic-polaris', 'vancouver', 8, 'Alaska Wilderness Expedition', ['expedition', 'adventure'], []],
  ['alaska', 'coral-breeze', 'seattle', 5, 'Alaskan Glacier Express', ['short-getaway', 'family'], ['deal']],
  ['norwegian-fjords', 'nordic-polaris', 'copenhagen', 10, 'Fjords & Midnight Sun Expedition', ['expedition', 'adventure'], ['new']],
  ['norwegian-fjords', 'azure-odyssey', 'copenhagen', 7, 'Classic Norwegian Fjords', ['honeymoon', 'family'], []],
  ['norwegian-fjords', 'meridian-aurora', 'copenhagen', 12, 'Scandinavian Fjords in Luxury', ['luxury'], ['deal']],
  ['southeast-asia', 'pearl-empress', 'singapore', 4, 'Singapore–Penang–Phuket Getaway', ['short-getaway', 'family'], ['bestseller']],
  ['southeast-asia', 'lumina-voyager', 'singapore', 7, 'Thailand & Malaysia Discovery', ['family', 'adventure'], ['deal']],
  ['southeast-asia', 'pearl-empress', 'singapore', 3, 'Weekend Straits Sampler', ['short-getaway'], ['deal']],
  ['arabian-gulf', 'coral-explorer', 'dubai', 7, 'Arabian Gulf Discovery', ['family', 'festive'], ['bestseller']],
  ['arabian-gulf', 'meridian-majesty', 'dubai', 8, 'Gulf Luxury & Musandam Fjords', ['luxury', 'honeymoon'], []],
  ['arabian-gulf', 'lumina-radiance', 'dubai', 4, 'Dubai & Abu Dhabi Short Break', ['short-getaway', 'festive'], ['new']],
  ['australia-new-zealand', 'azure-odyssey', 'sydney', 12, 'Trans-Tasman Discovery', ['adventure', 'honeymoon'], []],
  ['australia-new-zealand', 'coral-breeze', 'sydney', 8, 'Tasmania & Southern Coast', ['family', 'adventure'], ['deal']],
  ['australia-new-zealand', 'meridian-aurora', 'sydney', 14, 'New Zealand Fiordland Grand Voyage', ['luxury', 'expedition'], ['new']],
  ['indian-coast', 'coral-explorer', 'mumbai', 4, 'Mumbai–Goa–Kochi Sailaway', ['short-getaway', 'family', 'festive'], ['bestseller']],
  ['indian-coast', 'pearl-empress', 'chennai', 5, 'Chennai to Sri Lanka Escape', ['short-getaway', 'honeymoon'], ['deal']],
  ['indian-coast', 'coral-breeze', 'mumbai', 7, 'Lakshadweep Lagoon Cruise', ['family', 'honeymoon'], ['new']]
];

const portDesc = {
  default: 'Step ashore to explore local markets, landmark sights and regional cuisine, or join an optional guided excursion.',
  scenic: 'Scenic cruising day – watch towering cliffs and glaciers from the open deck while our naturalist shares commentary.',
  sea: 'A relaxing day at sea: enjoy the pools, spa, enrichment talks, fine dining and evening entertainment on board.'
};

function seeded(i) { let s = (i + 1) * 2654435761 >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const allPorts = {};
destinations.forEach((d) => d.ports.forEach(([id, name, country, x, y]) => { allPorts[id] = { id, name, country, x, y, destinationId: d.id }; }));

const cruises = plan.map(([destId, shipId, portId, nights, title, themes, tags], i) => {
  const r = seeded(i);
  const dest = destinations.find((d) => d.id === destId);
  const ship = ships.find((s) => s.id === shipId);
  const line = cruiseLines.find((l) => l.id === ship.lineId);
  const ports = dest.ports.map((p) => p[0]);
  const start = ports.indexOf(portId);
  const others = ports.filter((p) => p !== portId);
  // itinerary
  const itinerary = [];
  itinerary.push({ day: 1, portId, port: allPorts[portId].name, country: allPorts[portId].country, arrive: '', depart: '17:00', type: 'embark',
    description: `Embark ${ship.name} from ${allPorts[portId].name}. Settle into your cabin, attend the safety briefing and enjoy the sail-away party on deck.` });
  let oi = 0;
  for (let d = 2; d <= nights; d++) {
    const isSea = (d % 3 === 0 && nights > 4) || oi >= others.length;
    if (isSea) itinerary.push({ day: d, portId: null, port: 'At Sea', country: '', arrive: '', depart: '', type: 'sea', description: portDesc.sea });
    else {
      const p = allPorts[others[(oi + i) % others.length]]; oi++;
      const scenic = /Scenic/.test(p.name);
      itinerary.push({ day: d, portId: p.id, port: p.name, country: p.country, arrive: scenic ? '' : '08:00', depart: scenic ? '' : (d % 2 ? '18:00' : '17:30'),
        type: scenic ? 'scenic' : 'port', description: scenic ? portDesc.scenic : `Explore ${p.name}, ${p.country}. ${portDesc.default}` });
    }
  }
  itinerary.push({ day: nights + 1, portId, port: allPorts[portId].name, country: allPorts[portId].country, arrive: '07:00', depart: '', type: 'disembark',
    description: `Arrive back in ${allPorts[portId].name} after breakfast and disembark with memories to last a lifetime.` });

  const base = Math.round((tierRate[line.tier] || 9000) * nights * (0.85 + r() * 0.3) / 100) * 100;
  const discount = tags.includes('deal') ? [10, 15, 20, 25][i % 4] : (r() > 0.6 ? 5 : 0);
  const priceFrom = Math.round(base * (1 - discount / 100) / 100) * 100;
  const months = [];
  for (let k = 0; k < 4; k++) {
    const m = ((i * 2 + k * 3) % 12) + 1;
    const day = 3 + ((i * 7 + k * 5) % 24);
    months.push(`2027-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  months.sort();
  const cabinDefs = [
    ['inside', 'Inside Cabin', 1, 14, 2, 'Cosy interior stateroom with two beds that convert to a queen, en-suite shower and smart TV.'],
    ['oceanview', 'Ocean View Cabin', 1.28, 17, 3, 'Window or porthole with sea views, queen bed, sitting area and en-suite bathroom.'],
    ['balcony', 'Balcony Cabin', 1.62, 21, 4, 'Private furnished balcony, floor-to-ceiling glass door, queen bed and sofa bed.'],
    ['suite', 'Suite', 2.7, 38, 4, 'Separate living area, large wraparound balcony, priority boarding, butler service and specialty dining credit.']
  ];
  const cabins = cabinDefs.map(([type, name, mul, size, occ, desc], k) => ({
    type, name, pricePerPerson: Math.round(priceFrom * mul / 100) * 100, sizeSqm: size + (i % 4), maxOccupancy: occ,
    available: Math.max(0, Math.round(r() * 30) - (k === 3 ? 18 : 0)), description: desc, image: `cabins/${type}.svg`
  }));
  if (cabins[3].available === 0 && i % 5 === 0) cabins[3].available = 0; else if (cabins[3].available === 0) cabins[3].available = 2;

  const rating = Math.round((3.9 + r() * 1.0) * 10) / 10;
  const slug = `${nights}-night-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
  return {
    id: `TCC${String(1001 + i)}`, slug, title: `${nights}-Night ${title}`, destinationId: destId, lineId: line.id, shipId, departurePortId: portId,
    nights, departureDates: months, priceFrom, originalPrice: discount ? base : null, discountPercent: discount, currency: 'INR',
    rating, reviewsCount: 40 + Math.round(r() * 900), themes, tags, amenities: amenityMap[shipId],
    portsOfCall: [...new Set(itinerary.filter((s) => s.type === 'port' || s.type === 'scenic').map((s) => s.port))],
    highlights: [
      `Sail aboard the ${ship.year}-built ${ship.name}`,
      `${itinerary.filter((s) => s.type === 'port').length} ports of call across ${dest.name}`,
      `${tags.includes('deal') ? 'Limited-time fare – save ' + discount + '%' : 'Flexible fares with free date change up to 60 days before sailing'}`,
      'All main meals, entertainment and port taxes included'
    ],
    overview: `${dest.tagline}. This ${nights}-night voyage aboard ${line.name}'s ${ship.name} departs ${allPorts[portId].name} and combines relaxing sea days with immersive time ashore. Expect ${line.tier.toLowerCase()} comfort, award-winning dining and evening shows, with Thomas Cook's 24x7 support from booking to disembarkation.`,
    itinerary, cabins,
    images: [`ships/${shipId}.svg`, `destinations/${destId}.svg`, 'onboard/deck.svg', 'onboard/dining.svg', 'onboard/pool.svg', 'onboard/spa.svg', 'onboard/theatre.svg', `cabins/balcony.svg`]
  };
});

// reviews (generic, fictional)
const reviewPool = [
  ['Priya S.', 'Mumbai', 5, 'Flawless from start to finish', 'The cabin was spotless, the staff remembered our names and the vegetarian options were excellent. Thomas Cook handled every detail.'],
  ['Rahul & Neha', 'Bengaluru', 5, 'Perfect honeymoon at sea', 'Balcony sunsets every evening and a surprise cake from the crew. Shore excursions were well organised.'],
  ['Anand K.', 'Delhi', 4, 'Great value family holiday', 'Kids loved the water slides and kids club. Dining got busy at peak times but overall a brilliant trip.'],
  ['Meera J.', 'Pune', 5, 'Unforgettable scenery', 'Every port was a highlight. The itinerary was well paced and the theatre shows were world-class.'],
  ['Vikram P.', 'Ahmedabad', 4, 'Smooth embarkation', 'Check-in took 20 minutes. Our Thomas Cook advisor sent reminders and documents on time.'],
  ['Fatima R.', 'Hyderabad', 5, 'Luxury done right', 'The suite and butler service were worth every rupee. Will definitely book again.']
];

const offers = [
  { id: 'early-bird', title: 'Early Bird Savings', code: 'EARLY15', type: 'percent', value: 15, maxDiscount: 25000, minFare: 50000, validTill: '2027-03-31', image: 'offers/offer-early-bird.svg', theme: null, description: 'Book 120+ days in advance and save 15% on all Mediterranean and Norwegian Fjords sailings.', filter: 'destination=mediterranean' },
  { id: 'family-fun', title: 'Kids Sail Free', code: 'KIDSFREE', type: 'flat', value: 12000, maxDiscount: 12000, minFare: 60000, validTill: '2027-05-31', image: 'offers/offer-family.svg', description: 'Flat ₹12,000 off for families with children on Coral Crown and Lumina sailings.', filter: 'theme=family' },
  { id: 'honeymoon', title: 'Honeymoon Special', code: 'LOVEATSEA', type: 'percent', value: 10, maxDiscount: 20000, minFare: 40000, validTill: '2027-06-30', image: 'offers/offer-honeymoon.svg', description: '10% off plus complimentary cake and photo package on balcony cabins and above.', filter: 'theme=honeymoon' },
  { id: 'last-minute', title: 'Last-Minute Deals', code: 'SAILNOW', type: 'percent', value: 20, maxDiscount: 30000, minFare: 30000, validTill: '2027-01-31', image: 'offers/offer-last-minute.svg', description: 'Up to 20% off selected sailings departing in the next 60 days.', filter: 'deal=1' },
  { id: 'luxury', title: 'Luxury Suite Upgrade', code: 'SUITEUP', type: 'flat', value: 25000, maxDiscount: 25000, minFare: 150000, validTill: '2027-04-30', image: 'offers/offer-luxury.svg', description: 'Flat ₹25,000 off suites on Grand Meridian Line, plus onboard credit.', filter: 'line=grand-meridian' },
  { id: 'first-cruise', title: 'First Cruise Welcome', code: 'FIRSTSAIL', type: 'flat', value: 5000, maxDiscount: 5000, minFare: 20000, validTill: '2027-12-31', image: 'offers/offer-expedition.svg', description: 'New to cruising? Get flat ₹5,000 off your first booking with Thomas Cook Cruises.', filter: '' }
];

const blogs = [
  { id: 'first-cruise-guide', title: 'Your First Cruise: A Complete Guide for Indian Travellers', category: 'Cruise Tips', date: '2026-11-18', author: 'Team Thomas Cook', readTime: 7, image: 'blogs/blog-first-cruise.svg',
    excerpt: 'From choosing a cabin to packing smart and understanding what is included, here is everything first-time cruisers need to know.' },
  { id: 'cruise-packing-list', title: 'The Ultimate Cruise Packing Checklist', category: 'Cruise Tips', date: '2026-11-02', author: 'Ananya Rao', readTime: 5, image: 'blogs/blog-packing.svg',
    excerpt: 'Formal nights, shore days and sea days – pack for all three without overloading your suitcase.' },
  { id: 'norwegian-fjords-guide', title: 'Norwegian Fjords: When to Go and What to See', category: 'Destinations', date: '2026-10-21', author: 'Karan Mehta', readTime: 6, image: 'blogs/blog-fjords.svg',
    excerpt: 'Geiranger, Flåm and Bergen – plan the perfect summer fjord cruise with our month-by-month guide.' },
  { id: 'family-cruise-tips', title: '10 Reasons Families Love Cruise Holidays', category: 'Family Travel', date: '2026-10-05', author: 'Sneha Kulkarni', readTime: 4, image: 'blogs/blog-family.svg',
    excerpt: 'Kids clubs, unlimited food and one unpack for many destinations – why cruising suits families of all ages.' },
  { id: 'food-at-sea', title: 'Eating Well at Sea: Vegetarian & Jain Options on Board', category: 'Dining', date: '2026-09-17', author: 'Team Thomas Cook', readTime: 5, image: 'blogs/blog-food.svg',
    excerpt: 'Most major cruise lines now offer Indian menus, vegetarian buffets and Jain meals on request. Here is how to plan ahead.' },
  { id: 'southeast-asia-cruises', title: 'Short Cruises from Singapore: Best 3–5 Night Itineraries', category: 'Destinations', date: '2026-08-29', author: 'Rohit Iyer', readTime: 6, image: 'blogs/blog-asia.svg',
    excerpt: 'Pair a Singapore city break with a quick sail to Penang, Phuket or Langkawi for the perfect long-weekend holiday.' }
];
const blogBody = [
  'Cruising combines the comfort of a resort with the excitement of visiting multiple destinations in one trip. You unpack once, and each morning brings a new view from your cabin.',
  'Start by choosing your region and the time of year. The Mediterranean and Norwegian Fjords shine from May to September, while Southeast Asia, the Arabian Gulf and the Indian coast are ideal from October to April.',
  'Cabin choice makes a real difference. Inside cabins offer great value for travellers who spend most of the day exploring, while balcony cabins and suites add privacy and sea views that many guests find unforgettable.',
  'Most fares include accommodation, main meals, entertainment and use of pools and fitness facilities. Speciality dining, beverages, Wi-Fi, gratuities and shore excursions are usually extra – check the inclusions on each cruise page.',
  'Finally, keep your documents ready: a passport valid for at least six months beyond your return date, any required visas and travel insurance. Our cruise experts can help with all of these.'
];

const testimonials = [
  { name: 'Priya Sharma', city: 'Mumbai', rating: 5, avatar: 'avatars/avatar-02.svg', cruise: 'Western Mediterranean Highlights', text: 'Our first cruise with the kids and Thomas Cook made it effortless – from visas to shore excursions. The balcony cabin was worth every rupee.' },
  { name: 'Arjun Menon', city: 'Kochi', rating: 5, avatar: 'avatars/avatar-03.svg', cruise: 'Alaska Inside Passage', text: 'Seeing glaciers calve from the deck was unreal. Great vegetarian food on board and a very responsive support team.' },
  { name: 'Neha & Rohan', city: 'Delhi', rating: 5, avatar: 'avatars/avatar-06.svg', cruise: 'Greek Isles & Adriatic Gems', text: 'The perfect honeymoon. Santorini sunsets, a surprise anniversary cake and seamless transfers. Highly recommended.' },
  { name: 'Suresh Iyer', city: 'Chennai', rating: 4, avatar: 'avatars/avatar-05.svg', cruise: 'Chennai to Sri Lanka Escape', text: 'A wonderful short break with my parents. Easy embarkation from Chennai and lovely evening shows.' },
  { name: 'Kavya Reddy', city: 'Hyderabad', rating: 5, avatar: 'avatars/avatar-04.svg', cruise: 'Arabian Gulf Discovery', text: 'Booked through the website in minutes. Clear pricing, no hidden charges and quick e-voucher delivery.' },
  { name: 'Imran Khan', city: 'Bengaluru', rating: 5, avatar: 'avatars/avatar-07.svg', cruise: 'Thailand & Malaysia Discovery', text: 'Excellent value for money. The kids club kept our children busy while we relaxed at the spa.' }
];

const data = {
  generated: '2026-12-01',
  common: {
    inclusions: ['Accommodation in selected cabin category', 'All main meals at buffet and main dining room', 'Entertainment, shows and live music', 'Use of pools, gym and kids club', 'Port charges and government taxes (as shown in fare breakup)', 'Thomas Cook 24x7 travel assistance'],
    exclusions: ['International / domestic flights', 'Shore excursions (available as add-on)', 'Speciality restaurants and beverage packages', 'Onboard gratuities / service charges', 'Visa fees and travel insurance (insurance available as add-on)', 'Spa treatments, Wi-Fi and laundry'],
    policies: {
      cancellation: ['More than 90 days before sailing: 10% of fare', '89–60 days: 25% of fare', '59–30 days: 50% of fare', 'Less than 30 days or no-show: 100% of fare'],
      payment: ['25% deposit to confirm booking', 'Balance due 60 days before departure', 'Prices are per person on twin sharing basis in INR'],
      documents: ['Passport valid for 6 months beyond return date (international sailings)', 'Valid visa where applicable', 'Government photo ID for domestic sailings']
    }
  },
  currency: 'INR',
  destinations: destinations.map((d) => ({ id: d.id, name: d.name, tagline: d.tagline, region: d.region, image: `destinations/${d.id}.svg`, map: `maps/${d.id}.svg`,
    cruiseCount: cruises.filter((c) => c.destinationId === d.id).length, fromPrice: Math.min(...cruises.filter((c) => c.destinationId === d.id).map((c) => c.priceFrom)) })),
  ports: Object.values(allPorts),
  departurePorts: [...new Set(cruises.map((c) => c.departurePortId))].map((id) => ({ id, name: allPorts[id].name, country: allPorts[id].country })),
  cruiseLines: cruiseLines.map((l) => ({ ...l, logo: `cruise-lines/${l.id}.svg`, ships: ships.filter((s) => s.lineId === l.id).map((s) => s.id),
    rating: Math.round((4.2 + (l.founded % 7) / 10) * 10) / 10 })),
  ships: ships.map((s) => ({ id: s.id, name: s.name, lineId: s.lineId, year: s.year, tonnage: s.tonnage, guests: s.guests, crew: s.crew, decks: s.decks, lengthM: s.length,
    image: `ships/${s.id}.svg`, amenities: amenityMap[s.id], deckPlans: ['deck-plans/deck-05.svg', 'deck-plans/deck-08.svg', 'deck-plans/deck-10.svg', 'deck-plans/deck-12.svg'] })),
  themes: [
    { id: 'family', name: 'Family Cruises', icon: 'kids', description: 'Kids clubs, water parks and connecting cabins.' },
    { id: 'honeymoon', name: 'Honeymoon & Romance', icon: 'heart', description: 'Sunset balconies, couples spa and candle-lit dinners.' },
    { id: 'luxury', name: 'Luxury Cruises', icon: 'award', description: 'All-suite ships, butlers and gourmet dining.' },
    { id: 'adventure', name: 'Adventure & Nature', icon: 'compass', description: 'Glaciers, fjords and wildlife-rich coastlines.' },
    { id: 'short-getaway', name: 'Short Getaways', icon: 'clock', description: '3–5 night sailings for a quick escape.' },
    { id: 'expedition', name: 'Expedition Cruises', icon: 'anchor', description: 'Small ships, naturalists and remote landings.' },
    { id: 'festive', name: 'Festive Season Sailings', icon: 'gift', description: 'Diwali, Christmas and New Year at sea.' }
  ],
  amenities: [
    { id: 'wifi', name: 'Wi-Fi', icon: 'wifi' }, { id: 'pool', name: 'Pools', icon: 'pool' }, { id: 'spa', name: 'Spa', icon: 'spa' },
    { id: 'theatre', name: 'Theatre', icon: 'theatre' }, { id: 'fitness', name: 'Fitness Centre', icon: 'fitness' }, { id: 'kids-club', name: 'Kids Club', icon: 'kids' },
    { id: 'casino', name: 'Casino', icon: 'casino' }, { id: 'water-park', name: 'Water Park', icon: 'waterpark' },
    { id: 'specialty-dining', name: 'Speciality Dining', icon: 'dining' }, { id: 'adults-only', name: 'Adults-only Retreat', icon: 'adults' }
  ],
  addons: [
    { id: 'excursion-pack', name: 'Shore Excursion Pack', description: 'Guided tours at every port of call', price: 14500, per: 'person', icon: 'compass' },
    { id: 'wifi', name: 'Unlimited Wi-Fi', description: 'Stream & browse on 2 devices', price: 1200, per: 'person-night', icon: 'wifi' },
    { id: 'drinks', name: 'Beverage Package', description: 'Soft drinks, mocktails, juices & specialty coffee', price: 2100, per: 'person-night', icon: 'drink' },
    { id: 'insurance', name: 'Travel Insurance', description: 'Medical, cancellation & baggage cover', price: 2800, per: 'person', icon: 'shield' },
    { id: 'dining', name: 'Speciality Dining Pass', description: '3 dinners at speciality restaurants', price: 6500, per: 'person', icon: 'dining' }
  ],
  offers, blogs: blogs.map((b) => ({ ...b, content: blogBody })), testimonials, reviews: reviewPool.map(([name, city, rating, title, text], i) => ({ name, city, rating, title, text, date: `2026-${String(10 - (i % 6)).padStart(2, '0')}-1${i}` })),
  cruises
};

fs.writeFileSync(path.join(OUT, 'cruises.json'), JSON.stringify(data));
fs.writeFileSync(path.join(OUT, 'cruises.js'), `/* Auto-generated fallback for file:// usage. Edit tools/generate-data.js and re-run. */\nwindow.CRUISE_DATA = ${JSON.stringify(data)};\n`);
console.log(`cruises: ${cruises.length}, destinations: ${data.destinations.length}, lines: ${data.cruiseLines.length}, ships: ${data.ships.length}`);
console.log(cruises.map((c) => `${c.id} ${c.title} ₹${c.priceFrom} ${c.rating}`).join('\n'));
