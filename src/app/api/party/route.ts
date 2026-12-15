import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { restaurants } from "@/lib/campus";
import { batchesFor, diets, eligible, groceries, groceryItems, menuInfo, packsFor, partyBill, partyDish, timings, type Basket, type Diet, type Member, type Party, type Timing } from "@/lib/party";

const directory = process.env.CAMPUS_PARTY_DIR || join(process.cwd(), ".campus-parties");
type Room = Party & { tokens: Record<string, string> };
type Fields = Record<string, unknown>;
class RequestError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}
function fail(message: string, status?: number): never { throw new RequestError(message, status); }
function string(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function file(id: string) { return join(directory, `${id}.json`); }

function loadRoom(id: unknown): Room {
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) fail("This invite is invalid.", 404);
  try { return JSON.parse(readFileSync(file(id), "utf8")); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") fail("This party could not be found.", 404);
    throw error;
  }
}
function save(room: Room) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temp = file(room.id) + "." + randomUUID();
  writeFileSync(temp, JSON.stringify(room), { mode: 0o600 });
  renameSync(temp, file(room.id));
}
function respond(room: Room, member?: Member, token?: string) {
  const party: Party = {
    id: room.id, vendor: room.vendor, host: room.host, members: room.members, lines: room.lines,
    grocery: room.grocery, timing: room.timing, combined: room.combined, receipt: room.receipt,
  };
  if (!member) return Response.json({ invite: { vendor: room.vendor, closed: Boolean(room.receipt) } });
  return Response.json({ party, member: member.id, ...(token ? { token } : {}) });
}
function authenticated(room: Room, token: unknown) {
  const member = room.members.find((item) => typeof token === "string" && room.tokens[item.id] === token);
  return member ?? fail("Join the party to continue.", 403);
}
function handle(error: unknown) {
  if (error instanceof RequestError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  return Response.json({ error: "The party service is unavailable. Try again." }, { status: 500 });
}
function readBasket(input: unknown): Basket {
  if (typeof input !== "object" || !input || Array.isArray(input)) return {};
  const fields = input as Fields;
  return Object.fromEntries(groceries.flatMap(({ id }) =>
    Number.isInteger(fields[id]) && Number(fields[id]) >= 1 && Number(fields[id]) <= 10 ? [[id, Number(fields[id])]] : [],
  ));
}
function addMember(room: Room, name: unknown) {
  if (room.members.length >= 12) fail("This demo party is full.");
  const trimmed = string(name, 32);
  if (!trimmed) fail("Enter your name.");
  if (room.members.some((item) => item.name.toLowerCase() === trimmed.toLowerCase())) fail("Choose a name that will distinguish your packs.");
  const member: Member = { id: randomUUID(), name: trimmed, diet: "Any", budget: null, ready: false };
  const token = randomUUID();
  room.tokens[member.id] = token;
  room.members.push(member);
  return { member, token };
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const room = loadRoom(params.get("id"));
    const token = request.headers.get("authorization");
    return respond(room, token ? authenticated(room, token) : undefined);
  } catch (error) { return handle(error); }
}

export async function POST(request: Request) {
  try {
    let fields: Fields;
    try {
      const payload = await request.text();
      if (payload.length > 8192) fail("This request is too large.", 413);
      fields = JSON.parse(payload);
      if (!fields || typeof fields !== "object" || Array.isArray(fields)) fail("Invalid party request.");
    } catch (error) {
      if (error instanceof RequestError) throw error;
      fail("Invalid party request.");
    }

    // A single local Node process owns writes. Read, validate and replace the room
    // synchronously so two requests cannot overwrite each other's edits.
    if (fields.action === "create") {
      const vendor = restaurants.find((item) => item.name === fields.vendor)?.name ?? fail("Choose a restaurant.");
      const room: Room = { id: randomUUID(), vendor, host: "", tokens: {}, members: [], lines: [], grocery: readBasket(fields.basket), timing: "On route", combined: false };
      const { member, token } = addMember(room, fields.name);
      room.host = member.id;
      save(room);
      return respond(room, member, token);
    }
    const room = loadRoom(fields.id);
    if (fields.action === "join") {
      if (room.receipt) fail("This party has already checked out.", 409);
      const { member, token } = addMember(room, fields.name);
      save(room);
      return respond(room, member, token);
    }
    const member = authenticated(room, request.headers.get("authorization"));
    const host = member.id === room.host;
    if (room.receipt) {
      if (host && fields.action === "checkout") return respond(room, member);
      fail("This party has already checked out.", 409);
    }

    switch (fields.action) {
      case "profile": {
        const diet = fields.diet as Diet;
        if (!diets.includes(diet)) fail("Choose a dietary preference.");
        const budget = fields.budget;
        if (budget !== null && (typeof budget !== "number" || !Number.isInteger(budget) || budget < 0 || budget > 1_000_000)) fail("Enter a food budget between ₹0 and ₹10,000.");
        if (room.lines.some((line) => line.member === member.id && !eligible(partyDish(line.dish), line.prep, diet))) {
          fail("Remove dishes that conflict with the new preference before saving.");
        }
        member.diet = diet;
        member.budget = budget;
        member.ready = false;
        break;
      }
      case "add": {
        const id = string(fields.lineId, 36);
        if (!/^[0-9a-f-]{36}$/.test(id)) fail("Invalid pack ID.");
        if (room.lines.some((line) => line.id === id && line.member === member.id)) return respond(room, member);
        if (room.lines.length >= 48) fail("This demo party has reached its item limit.");
        let dish;
        try { dish = partyDish(string(fields.dish, 40)); } catch { fail("This dish is unavailable."); }
        if (dish.vendor !== room.vendor) fail("Choose a dish from the party’s restaurant.");
        const prep = string(fields.prep, 80);
        if (!menuInfo(dish).prep.includes(prep) || !eligible(dish, prep, member.diet)) fail("Choose a preparation that fits your dietary preference.");
        const quantity = Number(fields.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 6) fail("Choose between one and six packs.");
        room.lines.push({ id, member: member.id, dish: dish.id, prep, note: string(fields.note, 160), quantity });
        member.ready = false;
        break;
      }
      case "remove":
        room.lines = room.lines.filter((line) => line.id !== fields.lineId || line.member !== member.id);
        member.ready = false;
        break;
      case "ready":
        if (!room.lines.some((line) => line.member === member.id)) fail("Add a dish before marking yourself ready.");
        member.ready = fields.ready === true;
        break;
      case "grocery": {
        if (!host) fail("Only the host can edit groceries.", 403);
        const product = groceries.find((item) => item.id === fields.product);
        const delta = fields.delta;
        if (!product || (delta !== 1 && delta !== -1)) fail("Invalid grocery change.");
        const next = (room.grocery[product.id] ?? 0) + delta;
        if (next < 0 || next > 10) fail("Choose between zero and ten units.");
        if (next) room.grocery[product.id] = next;
        else delete room.grocery[product.id];
        break;
      }
      case "delivery":
        if (!host) fail("Only the host can choose delivery.", 403);
        if (!timings.includes(fields.timing as Timing)) fail("Invalid pickup scenario.");
        room.timing = fields.timing as Timing;
        room.combined = fields.combined === true;
        break;
      case "checkout": {
        if (!host) fail("Only the host can check out.", 403);
        const bill = partyBill(room);
        if (!bill.food || room.members.some((item) => !item.ready)) fail("Every participant needs to add dishes and mark ready.");
        if (bill.shares.some((item) => item.over)) fail("A food share exceeds its budget.");
        if (room.combined && !bill.canCombine) fail("Review delivery and choose separate deliveries before placing this order.");
        room.receipt = {
          id: randomUUID().slice(0, 8).toUpperCase(), total: bill.total, food: bill.food,
          grocery: bill.grocery, fees: bill.fees, packs: packsFor(room), batches: batchesFor(room),
          stops: bill.stops, eta: bill.eta, payout: bill.payout,
          mode: bill.combined ? "One rider · two pickups" : bill.grocery ? "Two deliveries" : "Restaurant delivery",
          groceries: groceryItems(room.grocery).map(({ name, quantity }) => ({ name, quantity })),
          shares: bill.shares.map(({ name, amount }) => ({ name, amount })),
        };
        break;
      }
      default: fail("Unknown party action.");
    }
    save(room);
    return respond(room, member);
  } catch (error) { return handle(error); }
}
