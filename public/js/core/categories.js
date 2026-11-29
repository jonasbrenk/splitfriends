// Fixed expense categories and a keyword-based suggestion from the title.

export const CATEGORIES = [
  { id: 'food', name: 'Essen', icon: 'utensils' },
  { id: 'drinks', name: 'Getränke', icon: 'glass' },
  { id: 'groceries', name: 'Einkauf', icon: 'cart' },
  { id: 'stay', name: 'Unterkunft', icon: 'bed' },
  { id: 'transport', name: 'Transport', icon: 'car' },
  { id: 'flight', name: 'Flug', icon: 'plane' },
  { id: 'fun', name: 'Freizeit', icon: 'ticket' },
  { id: 'cash', name: 'Bargeld', icon: 'wallet' },
  { id: 'other', name: 'Sonstiges', icon: 'receipt' },
];

export const category = (id) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES.at(-1);

// Checked in this order: "Uber Flughafen" is transport, "Supermarkt + Taco" is groceries.
const KEYWORDS = [
  ['stay', ['hostel', 'hotel', 'airbnb', 'unterkunft', 'camping', 'apartment', 'zimmer', 'pension']],
  ['transport', ['uber', 'taxi', 'indrive', 'bolt', 'bus', 'zug', 'bahn', 'tank', 'benzin', 'maut', 'parken', 'fähre', 'metro', 'mietwagen', 'auto', 'buggy']],
  ['flight', ['flug', 'airline', 'latam', 'ryanair', 'easyjet', 'lufthansa', 'eurowings']],
  ['cash', ['bargeld', 'geld', 'atm', 'cambio', 'abheben', 'wechsel']],
  ['fun', ['eintritt', 'ticket', 'tour', 'museum', 'kino', 'konzert', 'club', 'sandboard', 'ausflug', 'surf', 'party']],
  ['drinks', ['bier', 'wein', 'drink', 'cocktail', 'pisco', 'getränk', 'wasser', 'shots', 'bar']],
  ['groceries', ['supermarkt', 'markt', 'einkauf', 'rewe', 'lidl', 'aldi', 'edeka', 'spar', 'dm']],
  ['food', ['restaurant', 'essen', 'pizza', 'pita', 'burger', 'café', 'cafe', 'kaffee', 'frühstück', 'mittag', 'abend', 'taco', 'sushi', 'döner', 'konoba', 'dinner', 'ceviche']],
];

export function suggestCategory(title) {
  const words = title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  for (const [id, keys] of KEYWORDS) {
    if (words.some((w) => keys.some((k) => w.startsWith(k) || (k.length > 4 && w.includes(k))))) return id;
  }
  return null;
}
