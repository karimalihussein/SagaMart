/** Real Middle East commercial coordinates (source: public geo datasets / OpenStreetMap centroids). */
export const MENA_CITIES: Array<{
  city: string;
  country: string;
  lat: number;
  lng: number;
}> = [
  { city: 'Cairo', country: 'EG', lat: 30.0444, lng: 31.2357 },
  { city: 'Ismailia', country: 'EG', lat: 30.5965, lng: 32.2719 },
  { city: 'Alexandria', country: 'EG', lat: 31.2001, lng: 29.9187 },
  { city: 'Riyadh', country: 'SA', lat: 24.7136, lng: 46.6753 },
  { city: 'Jeddah', country: 'SA', lat: 21.5433, lng: 39.1728 },
  { city: 'Dammam', country: 'SA', lat: 26.4207, lng: 50.0888 },
  { city: 'Dubai', country: 'AE', lat: 25.2048, lng: 55.2708 },
  { city: 'Abu Dhabi', country: 'AE', lat: 24.4539, lng: 54.3773 },
  { city: 'Doha', country: 'QA', lat: 25.2854, lng: 51.531 },
  { city: 'Kuwait City', country: 'KW', lat: 29.3759, lng: 47.9774 },
];

export const GLOBAL_BRAND_PREFIXES = [
  'McDonalds',
  'Burger King',
  'KFC',
  'Pizza Hut',
  'Starbucks',
  'Subway',
  'Dominos',
  'Carrefour',
  'Panda',
  'Virgin',
  'Nike',
  'Adidas',
  'Zara',
  'H&M',
  'Apple Reseller',
  'Samsung Store',
  'Jarir',
  'Extra',
  'Nayomi',
  'Sephora',
  'Lulu',
  'Spinneys',
  'Choithrams',
];

export const LOCAL_CONCEPT_SUFFIXES = [
  'Corniche Branch',
  'Mall Flagship',
  'Airport Express',
  'Downtown Bistro',
  'Business Bay',
  'Marina Walk',
  'Souq Alley',
  'City Center Food Court',
];

export const OFFER_TITLE_TEMPLATES = [
  '50% OFF {item} Meal',
  'Buy 1 Get 1 — {item}',
  'FREE Delivery on {item}',
  '{item} SAR 20 cashback',
  'Family bundle — {item} + sides',
  'Weekend gamer pack — {item}',
  'Morning coffee upgrade — {item}',
  '{item} student discount stack',
];

export const MENU_ITEMS = [
  'Burger',
  'Pizza',
  'Bucket',
  'Latte',
  'Shawarma',
  'Electronics accessory',
  'Running shoes',
  'Console title',
];
