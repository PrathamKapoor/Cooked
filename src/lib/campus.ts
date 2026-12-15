import type { Receipt } from "./party";

export const restaurants = [
  { name: "Momo Junction", area: "Vile Parle", cuisine: "Dumplings", image: "momos", eta: "20–30 min" },
  { name: "Wok & Roll", area: "Juhu", cuisine: "Momos and kathi rolls", image: "roll", eta: "25–35 min" },
  { name: "Bandra Fry Co.", area: "Bandra", cuisine: "Fried chicken", image: "chicken", eta: "35–45 min" },
  { name: "Gulmohar Lunch Club", area: "Juhu", cuisine: "North Indian", image: "paneer", eta: "25–35 min" },
  { name: "Parle Pav House", area: "Vile Parle", cuisine: "Mumbai street food", image: "pav-bhaji", eta: "15–25 min" },
  { name: "Irla Dum Kitchen", area: "Irla", cuisine: "Dum biryani", image: "biryani", eta: "25–40 min" },
] as const;

export const dishes = [
  { id: "momos-six", name: "Steamed veg momos", vendor: "Momo Junction", portion: "6 pieces", kind: "Momos", price: 18000, offer: 14500, rating: "4.5", reviews: 84, note: "Thin wrappers with a crunchy vegetable filling.", image: "momos", veg: true },
  { id: "momos-ten", name: "Steamed veg momos", vendor: "Wok & Roll", portion: "10 pieces", kind: "Momos", price: 19800, offer: null, rating: "4.3", reviews: 52, note: "Generous portion. Chilli dip comes on the side.", image: "momos", veg: true },
  { id: "roll", name: "Paneer kathi roll", vendor: "Wok & Roll", portion: "1 roll", kind: "Rolls", price: 13900, offer: null, rating: null, reviews: 0, note: null, image: "roll", veg: true },
  { id: "chicken", name: "Crispy fried chicken", vendor: "Bandra Fry Co.", portion: "4 pieces", kind: "Chicken", price: 21900, offer: null, rating: "4.6", reviews: 109, note: "Crispy coating with a spicy finish.", image: "chicken", veg: false },
  { id: "momos-eight", name: "Steamed veg momos", vendor: "Gulmohar Lunch Club", portion: "8 pieces", kind: "Momos", price: 17200, offer: null, rating: "4.2", reviews: 29, note: "Served with a roasted tomato dip.", image: "momos", veg: true },
  { id: "paneer", name: "Paneer butter masala", vendor: "Gulmohar Lunch Club", portion: "1 bowl", kind: "Curries", price: 17900, offer: 15900, rating: "4.6", reviews: 36, note: null, image: "paneer", veg: true },
  { id: "paneer-rice", name: "Paneer butter masala with rice", vendor: "Gulmohar Lunch Club", portion: "1 meal", kind: "Curries", price: 21800, offer: null, rating: "4.4", reviews: 21, note: null, image: "paneer", veg: true },
  { id: "pav", name: "Butter pav bhaji", vendor: "Parle Pav House", portion: "2 pav", kind: "Pav bhaji", price: 11500, offer: null, rating: "4.7", reviews: 62, note: "Bhaji is packed apart from the pav.", image: "pav-bhaji", veg: true },
  { id: "pav-jain", name: "Jain pav bhaji", vendor: "Parle Pav House", portion: "2 pav", kind: "Pav bhaji", price: 12900, offer: null, rating: "4.5", reviews: 18, note: null, image: "pav-bhaji", veg: true },
  { id: "biryani", name: "Chicken dum biryani", vendor: "Irla Dum Kitchen", portion: "400 g", kind: "Biryani", price: 23500, offer: 21000, rating: "4.6", reviews: 71, note: "Raita on the side.", image: "biryani", veg: false },
  { id: "biryani-share", name: "Chicken dum biryani", vendor: "Irla Dum Kitchen", portion: "750 g", kind: "Biryani", price: 38900, offer: null, rating: null, reviews: 0, note: null, image: "biryani", veg: false },
  { id: "chicken-share", name: "Crispy fried chicken", vendor: "Bandra Fry Co.", portion: "8 pieces", kind: "Chicken", price: 39900, offer: null, rating: "4.4", reviews: 31, note: null, image: "chicken", veg: false },
] as const;
export type Dish = typeof dishes[number];

export const money = (paise: number) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: paise % 100 ? 2 : 0,
}).format(paise / 100);

export const delivery = 2000;
export const tiers = [
  { name: "Mini", meal: 6900, pass: 96000 },
  { name: "Large", meal: 8200, pass: 114000 },
  { name: "Deluxe", meal: 10900, pass: 150000 },
] as const;
export const slots = ["1:05 PM", "1:20 PM", "1:40 PM", "2:00 PM"];

export type Pickup = {
  id: string; name: string; slot: string; variant: string; meal: string;
  status: "Scheduled" | "Ready" | "Collected" | "Cancelled"; pass: boolean; total: number;
};
export type EventOrder = { id: string; name: string; total: number; jain: number; date: string; status: "Requested" | "Confirmed" };
export type FoodOrder = { id: string; detail: string; total: number; orderType?: "Party" | "Instamart"; receipt?: Receipt };
type Pass = { tier: string; used: number; expires: number };
export type CampusData = { pickup: Pickup[]; events: EventOrder[]; food: FoodOrder[]; pass: Pass | null };
const initial: CampusData = { pickup: [], events: [], food: [], pass: null };
const key = "campus-table-demo-v1";
let cachedText: string | null = null;
let cachedData = initial;

export function readCampus() {
  const raw = localStorage.getItem(key);
  if (raw === cachedText) return cachedData;
  cachedText = raw;
  try { cachedData = raw ? JSON.parse(raw) : initial; }
  catch { cachedData = initial; }
  return cachedData;
}
export const campusFallback = () => initial;
export function subscribeCampus(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(key, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(key, listener);
  };
}
export function updateCampus(update: (data: CampusData) => CampusData) {
  localStorage.setItem(key, JSON.stringify(update(readCampus())));
  window.dispatchEvent(new Event(key));
}
export function remaining(data: CampusData, now = Date.now()) {
  if (!data.pass || data.pass.expires <= now) return 0;
  const held = data.pickup.filter((order) => order.pass && ["Scheduled", "Ready"].includes(order.status)).length;
  return 15 - data.pass.used - held;
}
