import { Library } from "./library.js";
import { Quotebook } from "./book.js";

export async function get_connections_of_a_question(theka, topic, question) {
  const libraryFolder = "urbotheka";
  const question2 = "supermarket";

  const library = await Library.fromLibraryFolder(libraryFolder);

  const answers = library.getAnswersToQuestion(question2);
  const quotes = library.getQuotesToQuestion(question2);

  // create a Quotebook from the Quote objects returned by library
  const quotebook = new Quotebook(quotes);

  // choose deepness (number of quotes), e.g. 10
  const deepness = 100;

  const { text, footnotes, title } = quotebook.buildText(true, deepness);

  const filter = PLACES;

  // Filter the words in the generated text by PLACES
  // Extract words, including hyphenated
  const words = text.toLowerCase().match(/\b\w+(?:-\w+)?\b/g) || [];
  const filtered = words.filter((word) => filter.includes(word));
  let narrative = filtered.join(" ");

  // Clean up extra whitespaces in the narrative
  narrative = clean_whitespaces(narrative);

  // Get the connections of the words
  const connections = get_connection_of_word(narrative);

  console.log(connections);
  return connections;
}

function clean_whitespaces(text) {
  return text.replace(/\s+/g, " ").trim();
}

// JavaScript version of get_connection_of_word
function get_connection_of_word(text) {
  const list_of_words = text.split(/\s+/);
  const connections = [];
  for (let i = 0; i < list_of_words.length - 1; i++) {
    connections.push([list_of_words[i], list_of_words[i + 1]]);
  }
  // Return the array of (word, word) tuples directly
  return connections;
}

const PLACES = [
  // Residential Areas
  "apartment",
  "house",
  "condominium",
  "townhouse",
  "dormitory",
  "suburb",
  "loft",
  "home",
  "co-op",

  // Commercial Areas
  "mall",
  "shop",
  "restaurant",
  "cafe",
  "bar",
  "pub",
  "market",
  "supermarket",
  "store",
  "fast-food",
  "bank",
  "atm",
  "gas station",
  "pharmacy",
  "bookstore",

  // Entertainment & Leisure
  "theater",
  "arcade",
  "fitness",
  "spa",
  "salon",

  // Recreational Areas
  "park",
  "playground",
  "field",
  "garden",
  "greenhouse",
  "orchard",

  // Sports & Activity
  "gym",
  "pool",
  "trail",
  "zoo",
  "aquarium",
  "museum",
  "gallery",
  "cinema",
  "arena",
  "rink",
  "beach",
  "skatepark",
  "stadium",

  // City Area
  "skyscraper",
  "street",
  "river",
  "lake",
  "sea",
  "waterfront",
  "boulevard",
  "alley",
  "plaza",
  "square",
  "park",
  "downtown",
  "harbor",
  "canal",
  "bridge",
  "tunnel",
  "sidewalk",
  "esplanade",
  "promenade",
  "crosswalk",
  "lane",
  "courtyard",
  "pavement",
  "underpass",
  "overpass",
  "roundabout",
  "square",
  "avenue",
  "intersection",
  "street",
  "corner",
  "waterway",
  "marina",
  "dock",
  "pier",
  "port",
  "garden",
  "lane",
  "forest",

  // Educational & Institutional Areas
  "school",
  "college",
  "library",
  "research",
  "clinic",
  "hospital",
  "daycare",
  "court",
  "police station",
  "police",
  "policestation",
  "firestation",
  "prison",
  "office",
  "voting station",
  "voting",

  // Transportation & Infrastructure
  "road",
  "highway",
  "subway",
  "station",
  "airport",
  "parking",
  "garage",
  "bridge",
  "canal",

  // Religious & Spiritual Places
  "church",
  "mosque",
  "temple",
  "synagogue",
  "shrine",
  "chapel",
  "cemetery",
  "monastery",
  "prayer",

  // Government & Legal Buildings
  "courthouse",
  "embassy",
  "consulate",

  // Healthcare & Medical
  "hospital",
  "clinic",
  "doctor",
  "pharmacy",
  "vet clinic",
  "veterinarian",

  // Financial Institutions
  "bank",
  "atm",
  "credit union",
  "investment firm",
  "insurance office",

  // Public Services
  "post office",
  "post",
  "recycling",
  "garbage dump",
  "dump",
  "garbage",
  "sewage",
  "treatment",
  "plant",
  "sewage treatment plant",
  "utility office",

  // Industrial & Manufacturing Areas
  "factory",
  "warehouse",
  "port",
  "depot",
  "power plant",

  // Miscellaneous
  "market",
  "flea market",
  "flea",
  "vendor",
  "car wash",
  "laundromat",
  "barber",
  "tattoo",
  "event hall",
  "casino",
  "whorehouse",
  "castle",
  "villa",
  "tower",
  "worksite",
  "atelier",
  "farm",
  "mountain",
  "hill",
  "plain",
  "valley",
];
