"use client";

import Image from "next/image";
import { ArrowRight, ChefHat, CircleHelp, Copy, MapPin, Minus, PackageCheck, Plus, Search, ShoppingBasket, Sparkles, UsersRound, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { dishes, money, restaurants, updateCampus, type Dish } from "@/lib/campus";
import { batchesFor, diets, eligible, groceries, groceryFee, groceryTotal, marketShelfNames, menuInfo, packsFor, partyBill, partyDish, partyPrice, timings, type Basket, type Member, type Party, type Receipt } from "@/lib/party";
import { Disco } from "./disco";

type Session = { id: string; token: string };
type Result = { party: Party; member: string; token?: string };
type Mode = "Party" | "Instamart" | "Explore";
const cartKey = "campus-market-v3";
const storageKey = "campus-party-memberships-v3";

function snapshot<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; }
}

async function partyRequest<T>(id: string, token?: string, payload?: Record<string, unknown>): Promise<T> {
  const headers = new Headers();
  if (token) headers.set("authorization", token);
  if (payload) headers.set("content-type", "application/json");
  const response = await fetch(`/api/party?id=${encodeURIComponent(id)}`, {
    headers, cache: "no-store", method: payload ? "POST" : "GET", body: payload ? JSON.stringify({ id, ...payload }) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Could not reach the party.");
  return data;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="table-dialog" onCancel={(event) => { event.preventDefault(); onClose(); }} aria-label={title}>
    <div className="table-dialog-head"><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>;
}

export function ReceiptDetails({ receipt }: { receipt: Receipt }) {
  return <div className="receipt-detail">
    <p>{receipt.mode} · {receipt.eta} min demo ETA</p>
    {receipt.stops.length > 0 && <p>{receipt.stops.join(" → ")}{receipt.mode === "Two deliveries" ? " · Instamart arrives separately" : ""}</p>}
    <dl className="receipt-bill">
      <dt>Restaurant</dt><dd>{money(receipt.food)}</dd><dt>Instamart</dt><dd>{money(receipt.grocery)}</dd>
      <dt>Delivery fees</dt><dd>{money(receipt.fees)}</dd><dt>Total</dt><dd>{money(receipt.total)}</dd>
    </dl>
    {receipt.packs.length > 0 && <details open><summary>Individual packs ({receipt.packs.length})</summary><ul>{receipt.packs.map((pack) => <li key={pack.label}><strong>{pack.label}</strong> · {pack.items}</li>)}</ul></details>}
    {receipt.batches.length > 0 && <details><summary>Kitchen preparation batches</summary><ul>{receipt.batches.map((batch) => <li key={batch.label}>{batch.quantity} × {batch.label}</li>)}</ul></details>}
    {receipt.groceries.length > 0 && <details><summary>Grocery checklist</summary><ul>{receipt.groceries.map((item) => <li key={item.name}>{item.quantity} × {item.name}</li>)}</ul></details>}
    {receipt.shares.length > 0 && <details><summary>Personal shares</summary><ul>{receipt.shares.map((item) => <li key={item.name}>{item.name} · {money(item.amount)}</li>)}</ul></details>}
    <details><summary>Rider payout example</summary><p>{receipt.payout.map(money).join(" + ")} = {money(receipt.payout.reduce((a, b) => a + b, 0))}. Illustrative amounts.</p></details>
  </div>;
}

export function PartyExperience({ mode, open, restaurant, starter, clearStarter }: {
  mode: Mode | null; open: (mode: Mode) => void; restaurant: string; starter: Dish | null; clearStarter: () => void;
}) {
  const [party, setParty] = useState<Party | null>(null);
  const [memberId, setMemberId] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [invite, setInvite] = useState<{ id: string; vendor: string; closed: boolean } | null>(null);
  const [basket, setBasket] = useState<Basket>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dish, setDish] = useState<Dish | null>(null);
  const [search, setSearch] = useState("");
  const [matchesOnly, setMatchesOnly] = useState(true);
  const [shelf, setShelf] = useState("");
  const [grocerySearch, setGrocerySearch] = useState("");
  const [preview, setPreview] = useState("now");
  const [groceryReceipt, setGroceryReceipt] = useState<Receipt | null>(null);
  const [time, setTime] = useState({ hour: 12, date: "" });
  const pending = useRef(false);
  const revision = useRef(0);
  const owner = party?.host === memberId;
  const me = party?.members.find((member) => member.id === memberId);
  const activeParty = party && !party.receipt ? party : null;
  const groceryBasket = activeParty?.grocery ?? basket;

  const apply = useCallback((data: Result) => {
    setParty(data.party);
    setMemberId(data.member);
    if (data.token) {
      const membership = { id: data.party.id, token: data.token };
      setSession(membership);
      const existing = snapshot<Record<string, string>>(storageKey, {});
      localStorage.setItem(storageKey, JSON.stringify({ ...existing, [membership.id]: membership.token }));
      localStorage.setItem("campus-active-party", membership.id);
      const url = new URL(location.href);
      url.searchParams.set("party", membership.id);
      history.replaceState(null, "", url);
    }
    if (data.party.receipt) {
      const receipt = data.party.receipt;
      updateCampus((current) => current.food.some((order) => order.id === receipt.id) ? current : {
        ...current, food: [{ id: receipt.id, orderType: "Party", detail: `Party order · ${data.party.vendor}`, total: receipt.total, receipt }, ...current.food],
      });
    }
  }, []);

  useEffect(() => {
    let stop = false;
    const boot = async () => {
      setBasket(snapshot(cartKey, {}));
      const idFromLink = new URLSearchParams(window.location.search).get("party");
      const id = idFromLink ?? localStorage.getItem("campus-active-party");
      const requestRevision = revision.current;
      if (!id) return;
      if (idFromLink) open("Party");
      const token = snapshot<Record<string, string>>(storageKey, {})[id];
      try {
        if (token) {
          const result = await partyRequest<Result>(id, token);
          if (!stop && revision.current === requestRevision) { apply(result); setSession({ id, token }); }
        } else if (idFromLink) {
          const result = await partyRequest<{ invite: { vendor: string; closed: boolean } }>(id);
          if (!stop && revision.current === requestRevision) setInvite({ id, ...result.invite });
        }
      } catch (error) {
        if (!stop && idFromLink) setMessage((error as Error).message);
      }
    };
    void boot();
    return () => { stop = true; };
  }, [apply, open]);

  useEffect(() => {
    if (mode !== "Instamart") return;
    function readLocalTime() {
      const now = new Date();
      const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hourCycle: "h23" }).format(now);
      const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" }).format(now);
      setTime({ hour: Number(hour), date });
    }
    const kickoff = window.setTimeout(readLocalTime, 0);
    const clock = window.setInterval(readLocalTime, 60_000);
    return () => { window.clearTimeout(kickoff); window.clearInterval(clock); };
  }, [mode]);

  useEffect(() => {
    if (!session || party?.receipt) return;
    let stop = false;
    let reading = false;
    const timer = window.setInterval(async () => {
      if (pending.current || reading || document.hidden) return;
      const version = revision.current;
      reading = true;
      try {
        const result = await partyRequest<Result>(session.id, session.token);
        if (!stop && revision.current === version && !pending.current) apply(result);
      } catch { /* A failed poll does not interrupt an in-progress selection. */ }
      finally { reading = false; }
    }, 1500);
    return () => { stop = true; window.clearInterval(timer); };
  }, [session, apply, party?.receipt]);

  async function send(payload: Record<string, unknown>, id = session?.id ?? "") {
    if (pending.current) return false;
    pending.current = true;
    revision.current++;
    setBusy(true);
    setMessage("");
    try {
      const created = payload.action === "create";
      const result = await partyRequest<Result>(id, created || payload.action === "join" ? undefined : session?.token, payload);
      apply(result);
      if (created) {
        setBasket({}); localStorage.removeItem(cartKey);
        if (starter?.vendor === result.party.vendor) setDish(starter);
        clearStarter();
      }
      return true;
    } catch (error) { setMessage((error as Error).message); return false; }
    finally { pending.current = false; setBusy(false); }
  }

  function reset() {
    revision.current++;
    setParty(null); setSession(null); setInvite(null); setSearch(""); setMessage("");
    const url = new URL(location.href);
    url.searchParams.delete("party");
    history.replaceState(null, "", url);
    localStorage.removeItem("campus-active-party");
  }

  function changeGrocery(product: string, delta: number) {
    if (activeParty) { void send({ action: "grocery", product, delta }); return; }
    const quantity = Math.max(0, Math.min(10, (basket[product] ?? 0) + delta));
    const next = { ...basket, [product]: quantity };
    setBasket(next);
    localStorage.setItem(cartKey, JSON.stringify(next));
  }

  function placeGrocery() {
    if (!groceryTotal(basket)) return;
    const items = groceries.filter((product) => basket[product.id]).map((product) => ({ name: product.name, quantity: basket[product.id] }));
    const receipt: Receipt = { id: crypto.randomUUID().slice(0, 8).toUpperCase(), total: groceryTotal(basket) + groceryFee, food: 0,
      grocery: groceryTotal(basket), fees: groceryFee, packs: [], batches: [], stops: ["Instamart pickup", "MPSTME handoff"],
      eta: 18, payout: [2800], mode: "Grocery delivery", groceries: items, shares: [] };
    updateCampus((current) => ({ ...current, food: [{ id: receipt.id, orderType: "Instamart", detail: "Instamart demo order", total: receipt.total, receipt }, ...current.food] }));
    setBasket({}); localStorage.removeItem(cartKey); setGroceryReceipt(receipt);
  }

  if (!mode || mode === "Explore") return null;

  if (mode === "Instamart") {
    const shelves = marketShelfNames(preview === "night" ? 23 : time.hour, time.date, preview === "tea");
    const itemCount = Object.values(groceryBasket).reduce((sum, count) => sum + count, 0);
    return <section className="experience market">
      <div className="market-hero">
        <div><span className="experience-location"><MapPin size={16} /> MPSTME Mumbai</span>
          <h1>{shelves[0].title}</h1><p>Tea, snacks and essentials for your next food order.</p>
          <button className="market-cta" onClick={() => { setShelf("Tea break"); document.getElementById("market-shelves")?.scrollIntoView(); }}>Shop tea <ArrowRight size={17} /></button></div>
        <div className="market-visual" aria-hidden="true"><span>☕</span><span>🍪</span><span>🍋</span></div>
      </div>
      <div className="market-controls" id="market-shelves">
        <label className="search"><Search size={18} /><input aria-label="Search Instamart" value={grocerySearch} onChange={(event) => setGrocerySearch(event.target.value)} placeholder="Search Instamart" /></label>
        <label className="demo-preview">Shelf preview <select value={preview} onChange={(event) => setPreview(event.target.value)}><option value="now">Mumbai local time</option><option value="night">Nighttime</option><option value="tea">International Tea Day</option></select></label>
      </div>
      <article className="market-promo"><div><small>Sponsored demo</small><h2>Chai and cookies</h2><p>Shop chocolate cookies and other treats for the group.</p></div>
        <button className="outline" onClick={() => { setGrocerySearch(""); setShelf("Chocolates & treats"); requestAnimationFrame(() => document.getElementById("market-treats")?.scrollIntoView()); }}>Shop treats</button></article>
      <div className="chips market-chips"><button className={!shelf ? "selected" : ""} onClick={() => setShelf("")}>All groceries</button>{shelves.map(({ key, title }) => <button key={key} className={shelf === key ? "selected" : ""} onClick={() => setShelf(key)}>{title}</button>)}</div>
      {activeParty && <p className="notice">{owner ? `Groceries go into your ${activeParty.vendor} party cart.` : "The party host manages groceries."} <button className="text-button" onClick={() => open("Party")}>View party</button></p>}
      {message && <p className="notice" role="status">{message}</p>}
      {!groceries.some((item) => (!shelf || item.shelf === shelf) && item.name.toLowerCase().includes(grocerySearch.trim().toLowerCase())) && <p className="empty">No groceries match your search.</p>}
      {shelves.filter(({ key }) => !shelf || key === shelf).map(({ key, title }) => {
        const products = groceries.filter((item) => item.shelf === key && item.name.toLowerCase().includes(grocerySearch.trim().toLowerCase()));
        return products.length > 0 && <section className="market-shelf" id={key === "Chocolates & treats" ? "market-treats" : undefined} key={key}><h2>{title}</h2>
          <div className="grocery-grid">{products.map((item) => <article className="grocery-card" key={item.id}>
            <div className="grocery-photo" style={{ background: item.color }} aria-hidden="true">{item.icon}</div>
            <div><h3>{item.name}</h3><p className="muted">{item.size}</p><strong>{money(item.price)}</strong></div>
            <div className="stepper">{groceryBasket[item.id] ? <><button aria-label={`Remove ${item.name}`} disabled={busy || Boolean(activeParty && !owner)} onClick={() => changeGrocery(item.id, -1)}><Minus size={16} /></button><span>{groceryBasket[item.id]}</span></> : null}
              <button aria-label={`Add ${item.name}`} disabled={busy || groceryBasket[item.id] >= 10 || Boolean(activeParty && !owner)} onClick={() => changeGrocery(item.id, 1)}>{groceryBasket[item.id] ? <Plus size={16} /> : "Add"}</button></div>
          </article>)}</div>
        </section>;
      })}
      {itemCount > 0 && <div className="market-cart"><ShoppingBasket size={19} /><strong>{itemCount} {itemCount === 1 ? "item" : "items"} · {money(groceryTotal(groceryBasket))}</strong>
        <button className="outline" onClick={() => open("Party")}>{activeParty ? "Review party" : "Pair with food"}</button>
        {!activeParty && <button className="primary" onClick={placeGrocery}>Demo checkout · {money(groceryTotal(basket) + groceryFee)}</button>}</div>}
      {groceryReceipt && <Modal title="Grocery order placed" onClose={() => setGroceryReceipt(null)}><ReceiptDetails receipt={groceryReceipt} /></Modal>}
    </section>;
  }

  if (!party) return <section className="experience">
    <div className="party-hero">
      <div><span className="experience-location"><UsersRound size={17} /> Shared restaurant order</span><h1>{invite ? `Join ${invite.vendor}` : "Start a party order"}</h1>
        <p>One restaurant, a shared cart and separately packed meals with everyone’s name and preparation.</p></div><Disco />
    </div>
    {message && <p className="notice" role="status">{message}</p>}
    {invite?.closed ? <p className="empty">This party has already checked out.</p> :
    <form className="panel form party-start" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      void send(invite ? { action: "join", name: fields.get("name") }
        : { action: "create", name: fields.get("name"), vendor: fields.get("vendor"), basket }, invite?.id ?? "");
    }}>
      <h2>{invite ? "Your place at the table" : "Choose a restaurant"}</h2>
      {!invite && <label>Restaurant<select name="vendor" defaultValue={restaurant || "Parle Pav House"}>{restaurants.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>}
      <label>Your name<input name="name" autoComplete="given-name" required maxLength={32} placeholder="First name" /></label>
      {!invite && groceryTotal(basket) > 0 && <p>{money(groceryTotal(basket))} in Instamart items will come along to review.</p>}
      <button className="primary" disabled={busy}>{invite ? "Join party" : "Create party"}</button>
    </form>}
  </section>;

  const bill = partyBill(party);
  if (party.receipt) return <section className="experience"><h1 className="experience-title">Party order placed</h1><article className="panel party-receipt">
    <p className="pill">Demo receipt · {party.receipt.id}</p><h2>{party.vendor}</h2><ReceiptDetails receipt={party.receipt} />
    <button className="outline" onClick={reset}>Start another party</button></article></section>;

  const menu = dishes.filter((item) => item.vendor === party.vendor && `${item.name} ${item.kind}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!matchesOnly || !me || menuInfo(item).prep.some((prep) => eligible(item, prep, me.diet))));
  const canPlace = party.members.every((member) => member.ready) && !bill.shares.some((share) => share.over) && (!party.combined || bill.canCombine);
  const ownLines = party.lines.filter((line) => line.member === memberId);

  return <section className="experience">
    <div className="party-room-header">
      <div><span className="experience-location"><UsersRound size={17} /> Party order · {party.members.length} joined</span><h1>{party.vendor}</h1><p>MPSTME Mumbai · Individually packed</p></div>
      <button className="outline" onClick={async () => {
        const link = new URL("/", window.location.href);
        link.searchParams.set("party", party.id);
        try { await navigator.clipboard.writeText(link.href); setMessage("Invite link copied."); }
        catch { window.prompt("Copy the invite link", link.href); }
      }}><Copy size={16} /> Copy invite link</button>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
    <div className="party-grid">
      <div className="stack">
        {me && <Profile key={me.id} member={me} busy={busy} save={(diet, budget) => { void send({ action: "profile", diet, budget }); }} />}
        <section className="panel party-menu">
          <h2>Restaurant menu</h2>
          <div className="party-menu-controls"><label className="search"><Search size={17} /><input aria-label="Search party menu" placeholder="Search this menu" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
            <label className="check"><input type="checkbox" checked={matchesOnly} onChange={(event) => setMatchesOnly(event.target.checked)} /> Fits my preference</label></div>
          {!menu.length && <p className="empty">No matching dishes. Try clearing the search or check the restaurant’s other preparations.</p>}
          {menu.map((item) => <article className="menu-row" key={item.id}>
            <div><span className="menu-diet">{item.veg ? "Vegetarian" : "Non-vegetarian"}{item.id === "pav-jain" ? " · Jain preparation" : ""}</span>
              <h3>{item.name}</h3><p>{item.portion} · {menuInfo(item).serves} · {money(partyPrice(item))}</p>
              <p className="muted">Listed allergens: {menuInfo(item).allergens}</p>
              {!matchesOnly && !menuInfo(item).prep.some((prep) => eligible(item, prep, me?.diet ?? "Any")) && <small>Outside your current preference</small>}
            </div>
            <div className="menu-img"><Image src={`/food/${item.image}.jpg`} alt="" width={116} height={86} />
              <button className="outline" onClick={() => { setDish(item); setMessage(""); }} aria-label={`Customize ${item.name}`}>Customize</button></div>
          </article>)}
        </section>
        {owner && <section className="panel route-panel"><h2>Delivery</h2>
          <button className="outline" onClick={() => open("Instamart")}><ShoppingBasket size={17} /> {bill.grocery ? "Edit Instamart items" : "Add Instamart items"}</button>
          {bill.grocery > 0 && <>
            <label className="demo-preview">Pickup scenario <select disabled={busy} value={party.timing} onChange={(event) => void send({ action: "delivery", timing: event.target.value, combined: party.combined })}>{timings.map((timing) => <option key={timing}>{timing}</option>)}</select></label>
            <label className="check"><input type="radio" name="party-delivery" checked={!party.combined} disabled={busy} onChange={() => void send({ action: "delivery", timing: party.timing, combined: false })} /> Separate food and grocery deliveries</label>
            <label className="check"><input type="radio" name="party-delivery" checked={party.combined} disabled={busy || !bill.canCombine} onChange={() => void send({ action: "delivery", timing: party.timing, combined: true })} /> One rider, two stops</label>
            {bill.reason && <p className="notice">{bill.reason}{party.combined && " Select separate deliveries to continue."}</p>}
            {bill.combined ? <><ol className="route-stops">{bill.stops.map((stop, index) => <li key={stop}><span>{index + 1}</span>{stop}</li>)}</ol>
              <p>{bill.eta} min · +4 min over food-only estimate</p><p>Example payout · {bill.payout.map(money).join(" + ")} = {money(bill.payout.reduce((a, b) => a + b, 0))}</p></> :
              <p>Food estimate 28 min · Instamart estimate {party.timing === "Store delayed" ? 38 : party.timing === "Long detour" ? 24 : 18} min</p>}
          </>}
        </section>}
      </div>
      <aside className="panel party-cart"><h2>Party cart</h2>
        {party.members.map((member, index) => <div className="member-card" key={member.id}>
          <div><strong>{member.name}{member.id === memberId ? " (you)" : ""}</strong><span>{member.ready ? "Ready" : "Choosing"}</span></div>
          {party.lines.filter((line) => line.member === member.id).map((line) => <div className="cart-line" key={line.id}>
            <p>{line.quantity} × {partyDish(line.dish).name}<small>{line.prep}{line.note ? ` · ${line.note}` : ""}</small></p>
            {member.id === memberId && <button className="text-button" disabled={busy} onClick={() => void send({ action: "remove", lineId: line.id })} aria-label={`Remove ${partyDish(line.dish).name} from cart`}>Remove</button>}
          </div>)}
          <p className="member-share">{money(bill.shares[index].amount)}{bill.shares[index].over && " · Food budget exceeded"}</p>
        </div>)}
        <p className="muted">Food delivery split by item value. The host covers groceries and their delivery.</p>
        {bill.grocery > 0 && <p>Instamart items · {money(bill.grocery)}</p>}
        <p>Delivery fees · {money(bill.fees)}</p><p className="cart-total">Total <strong>{money(bill.total)}</strong></p>
        <button className="outline" disabled={busy || !ownLines.length} onClick={() => void send({ action: "ready", ready: !me?.ready })}>{me?.ready ? "Keep editing" : "I’m ready"}</button>
        {owner && <button className="primary" disabled={busy || !canPlace || !bill.food} onClick={() => void send({ action: "checkout" })}>Place demo party order</button>}
        {owner && !canPlace && <small className="muted">{party.members.some((member) => !member.ready) ? "Checkout opens once everyone is ready." : "Review budgets and delivery before confirming."}</small>}
        {party.lines.length > 0 && <details><summary>Prep and packing preview</summary>
          <ul>{batchesFor(party).map((batch) => <li key={batch.label}>{batch.quantity} × {batch.label}</li>)}</ul>
          <p>{packsFor(party).length} separate, named packs</p></details>}
      </aside>
    </div>
    {dish && me && <DishSheet dish={dish} member={me} busy={busy} message={message} close={() => setDish(null)} add={async (prep, note, quantity) => {
      if (await send({ action: "add", dish: dish.id, prep, note, quantity, lineId: crypto.randomUUID() })) setDish(null);
    }} />}
  </section>;
}

function Profile({ member, busy, save }: { member: Member; busy: boolean; save: (diet: Member["diet"], budget: number | null) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const budget = fields.get("budget");
    save(fields.get("diet") as Member["diet"], budget === "" ? null : Math.round(Number(budget) * 100));
  }
  return <form className="panel profile-form" onSubmit={submit}>
    <h2>My meal preferences</h2><div className="fields">
      <label>Dietary preference<select name="diet" defaultValue={member.diet}>{diets.map((diet) => <option key={diet}>{diet}</option>)}</select></label>
      <label>Food budget (₹)<input name="budget" type="number" min="0" max="10000" step=".01" defaultValue={member.budget === null ? "" : member.budget / 100} placeholder="Optional" /></label>
    </div><button className="outline" disabled={busy}>Save preferences</button>
  </form>;
}

function DishSheet({ dish, member, busy, message, close, add }: { dish: Dish; member: Member; busy: boolean; message: string; close: () => void; add: (prep: string, note: string, quantity: number) => void }) {
  const info = menuInfo(dish);
  const options = info.prep.filter((prep) => eligible(dish, prep, member.diet));
  return <Modal title={dish.name} onClose={close}>
    <p className="muted">{dish.portion} · {info.serves} · Listed allergens: {info.allergens}. Shared kitchen; cross-contact is possible.</p>
    {dish.id === "pav-jain" && <p>Demo Jain recipe omits onion, garlic and root vegetables.</p>}
    {message && <p className="notice" role="alert">{message}</p>}
    {options.length ? <form className="form customize-form" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      add(String(fields.get("prep")), String(fields.get("note")), Number(fields.get("quantity")));
    }}>
      <label>Preparation<select aria-label="Preparation" name="prep">{options.map((prep) => <option key={prep}>{prep}</option>)}</select></label>
      <label>Separately packed quantity<input name="quantity" type="number" min="1" max="6" defaultValue="1" required /></label>
      <label>Note for the kitchen (optional)<input name="note" maxLength={160} placeholder="For example, less butter" /></label>
      <p className="muted">Free-text requests need kitchen confirmation. Choose a listed preparation for dietary changes.</p>
      <button className="primary" disabled={busy}><PackageCheck size={17} /> Add to my packs · {money(partyPrice(dish))} each</button>
    </form> : <p className="empty">This dish has no preparation that matches your preference.</p>}
  </Modal>;
}

const highlights = [
  { title: "Party orders", description: "Send an invite so everyone can add their own meal and get a pack with their name.", action: "Start a party", mode: "Party" },
  { title: "Find your next meal", description: "Search menus by dish or restaurant. Compare portions before picking.", action: "Search food", mode: "Explore" },
  { title: "Two stops, one delivery", description: "Add groceries to the party cart and check if both pickups fit one route.", action: "Browse Instamart", mode: "Instamart" },
] as const;

export function Spotlight({ open }: { open: (mode: Mode) => void }) {
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!localStorage.getItem("campus-spotlight-v3") && !new URLSearchParams(location.search).has("party")) setVisible(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);
  function dismiss() { setVisible(false); localStorage.setItem("campus-spotlight-v3", "seen"); }
  const card = highlights[index];
  return <>
    <button className="icon-button guide-button" onClick={() => setVisible(!visible)} aria-label="Show Campus Table highlights" aria-expanded={visible}><CircleHelp size={20} /></button>
    {visible && <aside className="spotlight" aria-label="Campus Table highlights">
      <div className="spotlight-top"><Sparkles size={19} /><button className="icon-button" aria-label="Dismiss highlights" onClick={dismiss}><X size={20} /></button></div>
      <div key={card.title} className="spotlight-content" aria-live="polite"><h2>{card.title}</h2><p>{card.description}</p></div>
      <div className="spotlight-actions"><button className="primary" onClick={() => { dismiss(); open(card.mode); }}>{card.action}</button>
        <button className="text-button" onClick={() => setIndex((index + 1) % highlights.length)}>Next highlight</button></div>
    </aside>}
  </>;
}

export function PartyBanner({ open }: { open: () => void }) {
  return <section className="party-banner">
    <div><span className="experience-location"><ChefHat size={16} /> For roommates, friends and clubs</span><h2>One table. Everyone’s order.</h2>
      <p>Choose the same restaurant. Get your own preparation and a pack with your name.</p>
      <button onClick={open} className="banner-button">Start a party order <ArrowRight size={17} /></button></div>
    <Disco />
  </section>;
}
