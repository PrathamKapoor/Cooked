import { delivery, dishes, type Dish } from "./campus";

export const diets = ["Any", "Vegetarian", "No onion or garlic", "Jain"] as const;
export type Diet = typeof diets[number];
export type Member = { id: string; name: string; diet: Diet; budget: number | null; ready: boolean };
export type Line = { id: string; member: string; dish: string; prep: string; note: string; quantity: number };
export type Basket = Record<string, number>;
export type Party = {
  id: string; vendor: string; host: string; members: Member[]; lines: Line[];
  grocery: Basket; timing: Timing; combined: boolean; receipt?: Receipt;
};
export const timings = ["On route", "Store delayed", "Long detour"] as const;
export type Timing = typeof timings[number];
export type Receipt = {
  id: string; total: number; food: number; grocery: number; fees: number;
  packs: { label: string; items: string }[]; batches: { label: string; quantity: number }[];
  stops: string[]; eta: number; payout: number[]; mode: string;
  groceries: { name: string; quantity: number }[]; shares: { name: string; amount: number }[];
};

export const groceries = [
  { id: "tea", name: "Masala chai", size: "250 g", price: 12900, icon: "☕", color: "#efd8c4", shelf: "Tea break" },
  { id: "green-tea", name: "Lemon green tea", size: "25 bags", price: 14500, icon: "🍵", color: "#dce7cb", shelf: "Tea break" },
  { id: "chips", name: "Sea salt chips", size: "90 g", price: 4500, icon: "🥔", color: "#ffe4a5", shelf: "Deals of the day" },
  { id: "soda", name: "Lime soda", size: "750 ml", price: 5500, icon: "🍋", color: "#e4edc5", shelf: "Deals of the day" },
  { id: "chocolate", name: "Dark chocolate", size: "80 g", price: 8900, icon: "🍫", color: "#ead4ef", shelf: "Chocolates & treats" },
  { id: "cookies", name: "Chocolate cookies", size: "150 g", price: 6900, icon: "🍪", color: "#f6dec5", shelf: "Chocolates & treats" },
] as const;
export const groceryFee = 1500;

export function groceryItems(basket: Basket) {
  return groceries.flatMap((product) => basket[product.id] ? [{ ...product, quantity: basket[product.id] }] : []);
}
export function groceryTotal(basket: Basket) {
  return groceryItems(basket).reduce((sum, item) => sum + item.quantity * item.price, 0);
}

export function menuInfo(dish: Dish) {
  const prep = dish.kind === "Momos" ? ["Steamed · dip on the side", "Steamed · skip the dip"]
    : dish.id === "pav-jain" ? ["Jain · pav packed separately", "Jain · less butter"]
    : dish.id === "pav" ? ["Regular · pav packed separately", "Regular · less butter"]
    : dish.kind === "Rolls" ? ["Regular", "No onion or garlic · sauce omitted"]
    : ["Regular", "Mild"];
  const allergens = dish.kind === "Pav bhaji" || dish.kind === "Rolls" ? "Wheat, milk"
    : dish.kind === "Momos" ? "Wheat, soy" : dish.kind === "Chicken" ? "Wheat, egg" : "Milk";
  const serves = dish.id.endsWith("-share") || dish.id === "momos-ten" ? "Serves 2" : "Serves 1";
  return { prep, allergens, serves };
}
export function eligible(dish: Dish, prep: string, diet: Diet) {
  if (diet === "Any") return true;
  if (diet === "Vegetarian") return dish.veg;
  if (diet === "Jain") return dish.id === "pav-jain";
  return dish.id === "pav-jain" || prep.startsWith("No onion or garlic");
}
export function partyDish(id: string) {
  const dish = dishes.find((item) => item.id === id);
  if (!dish) throw new Error("This dish is unavailable.");
  return dish;
}
export function partyPrice(dish: Dish) { return dish.offer ?? dish.price; }

export function partyBill(party: Party) {
  const food = party.lines.reduce((sum, line) => sum + partyPrice(partyDish(line.dish)) * line.quantity, 0);
  const grocery = groceryTotal(party.grocery);
  const packs = party.lines.reduce((sum, line) => sum + line.quantity, 0);
  const units = groceryItems(party.grocery).reduce((sum, item) => sum + item.quantity, 0);
  const hasBoth = food > 0 && grocery > 0;
  const reason = !hasBoth ? "Add dishes and groceries to compare delivery options."
    : packs + units > 10 ? "This basket is too large for the demo’s one-rider load limit."
    : party.timing === "Store delayed" ? "The grocery pickup would keep hot food waiting too long."
    : party.timing === "Long detour" ? "The grocery store adds too much travel time."
    : "";
  const canCombine = hasBoth && !reason;
  const combined = canCombine && party.combined;
  const foodFee = food ? delivery : 0;
  const marketFee = grocery ? groceryFee : 0;
  const fees = foodFee + marketFee;
  const previous = { subtotal: 0, fee: 0 };
  const shares = party.members.map((member) => {
    const subtotal = party.lines.filter((line) => line.member === member.id)
      .reduce((sum, line) => sum + partyPrice(partyDish(line.dish)) * line.quantity, 0);
    previous.subtotal += subtotal;
    const cumulativeFee = food ? Math.round(foodFee * previous.subtotal / food) : 0;
    const foodShare = subtotal + cumulativeFee - previous.fee;
    previous.fee = cumulativeFee;
    return { name: member.name, foodShare, amount: foodShare + (member.id === party.host ? grocery + marketFee : 0), over: member.budget !== null && foodShare > member.budget };
  });
  const stops = [party.vendor, ...(combined ? ["Instamart pickup"] : []), "MPSTME handoff"];
  const eta = combined ? 32 : grocery && party.timing === "Store delayed" ? 38 : 28;
  return {
    food, grocery, fees, shares, total: food + grocery + fees, canCombine, combined, reason, stops, eta,
    payout: combined ? [4200, 2800, 800] : grocery ? [4200, 2800] : [4200],
  };
}

export function batchesFor(party: Party) {
  const batches = new Map<string, number>();
  for (const line of party.lines) {
    const label = `${partyDish(line.dish).name} · ${line.prep}`;
    batches.set(label, (batches.get(label) ?? 0) + line.quantity);
  }
  return [...batches].map(([label, quantity]) => ({ label, quantity }));
}

export function packsFor(party: Party) {
  return party.members.flatMap((member, index) => party.lines.filter((line) => line.member === member.id).flatMap((line, lineIndex) =>
    Array.from({ length: line.quantity }, (_, unit) => ({
      label: `${member.name} · ${index + 1}-${lineIndex + 1}-${unit + 1}`,
      items: `${partyDish(line.dish).name} · ${line.prep}${line.note ? ` · Kitchen note: ${line.note}` : ""}`,
    })),
  ));
}

export function marketShelfNames(hour: number, date: string, teaDay: boolean) {
  return [
    { key: "Tea break", title: teaDay || date.endsWith("-05-21") ? "Celebrate International Tea Day" : hour >= 20 || hour < 5 ? "Nighttime picks" : hour < 11 ? "Morning tea break" : "Take a tea break" },
    { key: "Deals of the day", title: "Deals of the day" },
    { key: "Chocolates & treats", title: "Chocolates & treats" },
  ];
}
