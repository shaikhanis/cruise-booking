/* Shared seed definitions used by generate-images.js and generate-data.js.
   All cruise lines, ships and people are fictional. */

const destinations = [
  { id: 'caribbean', name: 'Caribbean', tagline: 'Turquoise bays, white sand & island rhythm', region: 'Americas',
    ports: [['miami', 'Miami', 'USA', 140, 120], ['nassau', 'Nassau', 'Bahamas', 300, 150], ['cozumel', 'Cozumel', 'Mexico', 120, 330],
            ['ocho-rios', 'Ocho Rios', 'Jamaica', 380, 330], ['george-town', 'George Town', 'Cayman Islands', 260, 300],
            ['philipsburg', 'Philipsburg', 'St. Maarten', 640, 300], ['san-juan', 'San Juan', 'Puerto Rico', 560, 270]] },
  { id: 'mediterranean', name: 'Mediterranean', tagline: 'Ancient harbours, sunlit coasts & fine cuisine', region: 'Europe',
    ports: [['barcelona', 'Barcelona', 'Spain', 120, 160], ['marseille', 'Marseille', 'France', 230, 100], ['genoa', 'Genoa', 'Italy', 320, 90],
            ['civitavecchia', 'Rome (Civitavecchia)', 'Italy', 390, 190], ['naples', 'Naples', 'Italy', 450, 240],
            ['valletta', 'Valletta', 'Malta', 440, 380], ['santorini', 'Santorini', 'Greece', 640, 330], ['piraeus', 'Athens (Piraeus)', 'Greece', 620, 250],
            ['dubrovnik', 'Dubrovnik', 'Croatia', 520, 140]] },
  { id: 'alaska', name: 'Alaska', tagline: 'Glaciers, wildlife & wilderness waterways', region: 'Americas',
    ports: [['seattle', 'Seattle', 'USA', 620, 420], ['vancouver', 'Vancouver', 'Canada', 600, 340], ['ketchikan', 'Ketchikan', 'USA', 470, 250],
            ['juneau', 'Juneau', 'USA', 380, 150], ['skagway', 'Skagway', 'USA', 360, 80], ['glacier-bay', 'Glacier Bay (Scenic)', 'USA', 270, 110],
            ['sitka', 'Sitka', 'USA', 300, 200]] },
  { id: 'norwegian-fjords', name: 'Norwegian Fjords', tagline: 'Towering cliffs, waterfalls & midnight sun', region: 'Europe',
    ports: [['copenhagen', 'Copenhagen', 'Denmark', 560, 430], ['oslo', 'Oslo', 'Norway', 540, 300], ['stavanger', 'Stavanger', 'Norway', 330, 330],
            ['bergen', 'Bergen', 'Norway', 300, 240], ['flam', 'Flåm', 'Norway', 390, 210], ['geiranger', 'Geiranger', 'Norway', 400, 140],
            ['alesund', 'Ålesund', 'Norway', 340, 110]] },
  { id: 'southeast-asia', name: 'Southeast Asia', tagline: 'Tropical islands, street food & golden temples', region: 'Asia',
    ports: [['singapore', 'Singapore', 'Singapore', 470, 430], ['port-klang', 'Kuala Lumpur (Port Klang)', 'Malaysia', 380, 340],
            ['penang', 'Penang', 'Malaysia', 330, 250], ['langkawi', 'Langkawi', 'Malaysia', 300, 200], ['phuket', 'Phuket', 'Thailand', 240, 170],
            ['laem-chabang', 'Bangkok (Laem Chabang)', 'Thailand', 400, 70], ['phu-my', 'Ho Chi Minh City (Phu My)', 'Vietnam', 620, 160]] },
  { id: 'arabian-gulf', name: 'Arabian Gulf', tagline: 'Desert skylines, souks & sunny winter sailing', region: 'Middle East',
    ports: [['dubai', 'Dubai', 'UAE', 470, 260], ['abu-dhabi', 'Abu Dhabi', 'UAE', 380, 320], ['sir-bani-yas', 'Sir Bani Yas Island', 'UAE', 290, 330],
            ['doha', 'Doha', 'Qatar', 220, 220], ['khasab', 'Khasab', 'Oman', 560, 160], ['muscat', 'Muscat', 'Oman', 680, 330]] },
  { id: 'australia-new-zealand', name: 'Australia & New Zealand', tagline: 'Harbour cities, fiords & wild coastlines', region: 'Oceania',
    ports: [['sydney', 'Sydney', 'Australia', 200, 220], ['melbourne', 'Melbourne', 'Australia', 110, 340], ['hobart', 'Hobart', 'Australia', 170, 430],
            ['milford-sound', 'Milford Sound (Scenic)', 'New Zealand', 560, 400], ['dunedin', 'Dunedin', 'New Zealand', 620, 360],
            ['auckland', 'Auckland', 'New Zealand', 640, 140], ['bay-of-islands', 'Bay of Islands', 'New Zealand', 620, 80]] },
  { id: 'indian-coast', name: 'Indian Coast & Sri Lanka', tagline: 'Palm-lined shores, spice ports & island lagoons', region: 'India',
    ports: [['mumbai', 'Mumbai', 'India', 220, 80], ['goa', 'Goa', 'India', 250, 170], ['kochi', 'Kochi', 'India', 300, 300],
            ['lakshadweep', 'Lakshadweep', 'India', 190, 310], ['colombo', 'Colombo', 'Sri Lanka', 430, 420], ['chennai', 'Chennai', 'India', 450, 230]] }
];

const cruiseLines = [
  { id: 'azure-horizon', name: 'Azure Horizon Cruises', short: 'Azure Horizon', color: '#0E5A8A', tier: 'Premium', founded: 1998,
    description: 'Contemporary premium cruising with spacious balconies, award-winning dining and destination-rich itineraries.' },
  { id: 'grand-meridian', name: 'Grand Meridian Line', short: 'Grand Meridian', color: '#7A2E3B', tier: 'Luxury', founded: 1986,
    description: 'All-suite luxury ships, butler service and intimate ports that larger vessels cannot reach.' },
  { id: 'lumina-seaways', name: 'Lumina Seaways', short: 'Lumina', color: '#5B3FA0', tier: 'Contemporary', founded: 2004,
    description: 'Lively resort ships with Broadway-style shows, water parks and great-value fares for every traveller.' },
  { id: 'nordic-star', name: 'Nordic Star Expeditions', short: 'Nordic Star', color: '#1E4D5C', tier: 'Expedition', founded: 2009,
    description: 'Small expedition ships with naturalist guides, zodiac landings and polar-class comfort.' },
  { id: 'coral-crown', name: 'Coral Crown Cruises', short: 'Coral Crown', color: '#C2553A', tier: 'Family', founded: 2001,
    description: 'Family-favourite fleet with kids clubs, splash zones and Indian-friendly dining options on board.' },
  { id: 'pearl-orient', name: 'Pearl Orient Cruises', short: 'Pearl Orient', color: '#A8812E', tier: 'Premium', founded: 1993,
    description: 'Asia-based premium line known for warm hospitality, pan-Asian cuisine and short getaways from India and Singapore.' }
];

const ships = [
  { id: 'azure-odyssey', name: 'Azure Odyssey', lineId: 'azure-horizon', year: 2019, tonnage: 129500, guests: 3100, crew: 1250, decks: 15, length: 319, palette: ['#0E5A8A', '#D4A84B'] },
  { id: 'azure-serenade', name: 'Azure Serenade', lineId: 'azure-horizon', year: 2022, tonnage: 141000, guests: 3400, crew: 1340, decks: 16, length: 330, palette: ['#0E5A8A', '#F2C14E'] },
  { id: 'meridian-majesty', name: 'Meridian Majesty', lineId: 'grand-meridian', year: 2017, tonnage: 54000, guests: 740, crew: 520, decks: 10, length: 224, palette: ['#7A2E3B', '#D4A84B'] },
  { id: 'meridian-aurora', name: 'Meridian Aurora', lineId: 'grand-meridian', year: 2023, tonnage: 61000, guests: 820, crew: 580, decks: 11, length: 232, palette: ['#7A2E3B', '#E8D8A8'] },
  { id: 'lumina-voyager', name: 'Lumina Voyager', lineId: 'lumina-seaways', year: 2018, tonnage: 168000, guests: 4200, crew: 1600, decks: 18, length: 348, palette: ['#5B3FA0', '#36C2CE'] },
  { id: 'lumina-radiance', name: 'Lumina Radiance', lineId: 'lumina-seaways', year: 2024, tonnage: 175000, guests: 4500, crew: 1700, decks: 19, length: 352, palette: ['#5B3FA0', '#F28C38'] },
  { id: 'nordic-polaris', name: 'Nordic Polaris', lineId: 'nordic-star', year: 2021, tonnage: 21000, guests: 260, crew: 150, decks: 7, length: 140, palette: ['#1E4D5C', '#E85D3A'] },
  { id: 'coral-explorer', name: 'Coral Explorer', lineId: 'coral-crown', year: 2016, tonnage: 112000, guests: 2900, crew: 1100, decks: 14, length: 300, palette: ['#C2553A', '#2E86AB'] },
  { id: 'coral-breeze', name: 'Coral Breeze', lineId: 'coral-crown', year: 2020, tonnage: 118000, guests: 3000, crew: 1150, decks: 14, length: 306, palette: ['#C2553A', '#F6D55C'] },
  { id: 'pearl-empress', name: 'Pearl Empress', lineId: 'pearl-orient', year: 2015, tonnage: 77000, guests: 1800, crew: 850, decks: 12, length: 268, palette: ['#A8812E', '#0B1F3A'] }
];

const onboard = [
  ['deck', 'Sun deck with loungers'], ['dining', 'Main dining room'], ['spa', 'Ocean-view spa'],
  ['pool', 'Lido pool with water slide'], ['theatre', 'Grand theatre'], ['kids-club', 'Kids club play zone']
];

const cabins = [
  ['inside', 'Inside cabin'], ['oceanview', 'Ocean view cabin'], ['balcony', 'Balcony cabin'], ['suite', 'Suite']
];

module.exports = { destinations, cruiseLines, ships, onboard, cabins };
