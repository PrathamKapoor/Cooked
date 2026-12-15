"use client";

import Image from "next/image";
import { ArrowDown, ArrowLeft, ArrowRight, ChefHat, CircleCheck, Clock3, MapPin, Search, ShoppingBag, Ticket, Utensils, UsersRound } from "lucide-react";
import { useCallback, useState, useSyncExternalStore, type FormEvent } from "react";
import { campusFallback, delivery, dishes, money, readCampus, remaining, restaurants, slots, subscribeCampus, tiers, updateCampus, type Dish, type Pickup } from "@/lib/campus";

import { PartyBanner, PartyExperience, ReceiptDetails, Spotlight } from "@/components/party/experience";
import { menuInfo } from "@/lib/party";

type View = "Party" | "Instamart" | "Explore" | "Campus pickup" | "Meal pass" | "Group & events" | "Orders" | "Kitchen";
const nav = [["Explore", "Food"], ["Instamart", "Instamart"], ["Party", "Party"], ["Campus pickup", "Pickup"], ["Meal pass", "Meal pass"]] as const;
const categories = ["All dishes", ...new Set(dishes.map((dish) => dish.kind))];
const active = (order: Pickup) => order.status === "Scheduled" || order.status === "Ready";
const bookedAt = (orders: Pickup[], slot: string) => orders.filter((order) => order.slot === slot && active(order)).length;
const makeId = () => crypto.randomUUID().slice(0, 6).toUpperCase();

export default function CampusTable() {
  const data = useSyncExternalStore(subscribeCampus, readCampus, campusFallback);
  const [view, setView] = useState<View>("Explore");
  const [sort, setSort] = useState("featured");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All dishes");
  const [vendor, setVendor] = useState("");
  const [minimum, setMinimum] = useState("");
  const [now, setNow] = useState(Date.now);
  const [budget, setBudget] = useState("");
  const [veggie, setVeggie] = useState(false);
  const [selection, setSelection] = useState<Dish[]>([]);
  const [offer, setOffer] = useState<Record<string, boolean>>({});
  const [checkout, setCheckout] = useState<Dish | null>(null);
  const [notice, setNotice] = useState("");
  const [group, setGroup] = useState(false);
  const [person, setPerson] = useState<"You" | "Roommate">("You");
  const [groupBudgets, setGroupBudgets] = useState({ You: "150", Roommate: "250" });
  const [groupCart, setGroupCart] = useState<Partial<Record<"You" | "Roommate", Dish>>>({});
  const [total, setTotal] = useState(160);
  const [jain, setJain] = useState(70);
  const [code, setCode] = useState("");
  const [showSelection, setShowSelection] = useState(false);
  const [starter, setStarter] = useState<Dish | null>(null);

  const navigate = useCallback((page: View) => {
    setNow(Date.now());
    setView(page); setNotice(""); setCheckout(null); setShowSelection(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const openExperience = useCallback((mode: "Party" | "Instamart" | "Explore") => {
    navigate(mode);
    if (mode === "Explore") requestAnimationFrame(() => document.getElementById("food-search")?.focus());
  }, [navigate]);
  const budgetLimit = group ? groupBudgets[person] : budget;
  const mealPrice = (dish: Dish) => dish.id === "momos-six" && (offer[dish.id] ?? true) ? 13000 : dish.offer ?? dish.price;
  const filtered = dishes.filter((dish) =>
    (category === "All dishes" || dish.kind === category) &&
    (!vendor || dish.vendor === vendor) &&
    (!veggie || dish.veg) &&
    (group || !minimum || mealPrice(dish) >= Number(minimum) * 100) &&
    (!budgetLimit || mealPrice(dish) <= Number(budgetLimit) * 100) &&
    `${dish.name} ${dish.vendor}`.toLowerCase().includes(query.toLowerCase().trim()),
  );
  if (sort === "price") filtered.sort((a, b) => mealPrice(a) - mealPrice(b));
  if (sort === "rating") filtered.sort((a, b) => Number(b.rating) - Number(a.rating) || b.reviews - a.reviews);
  const useCredits = remaining(data, now);
  const activePickup = data.pickup.find(active);
  const availableSlots = slots.filter((slot) => bookedAt(data.pickup, slot) < 3);
  const preferredSlot = availableSlots.includes("1:40 PM") ? "1:40 PM" : availableSlots[0] ?? "";
  const groupFirst = groupCart.You;
  const groupSecond = groupCart.Roommate;
  const groupSubtotal = (groupFirst ? mealPrice(groupFirst) : 0) + (groupSecond ? mealPrice(groupSecond) : 0);
  const firstShare = groupFirst ? mealPrice(groupFirst) + Math.round(delivery * mealPrice(groupFirst) / groupSubtotal) : 0;
  const secondShare = groupSecond ? groupSubtotal + delivery - firstShare : 0;
  const groupOverBudget = Boolean((groupBudgets.You && firstShare > +groupBudgets.You * 100) || (groupBudgets.Roommate && secondShare > +groupBudgets.Roommate * 100));
  const selectDish = (dish: Dish) => {
    if (group) {
      if (Object.values(groupCart).some((item) => item?.vendor !== dish.vendor)) {
        setNotice("Choose both meals from the same restaurant.");
        return;
      }
      setVendor(dish.vendor);
      setGroupCart({ ...groupCart, [person]: dish });
      setNotice(`Meal selected for ${person.toLowerCase()}.`);
      setShowSelection(false);
      return;
    }
    setCheckout(dish);
    setShowSelection(false);
  };
  const bookPickup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const tier = tiers.find((item) => item.name === fields.get("tier")) ?? tiers[1];
    const slot = String(fields.get("slot"));
    const pass = fields.get("payment") === "pass";
    const current = readCampus();
    const booked = bookedAt(current.pickup, slot);
    if (!slots.includes(slot) || booked >= 3) { setNotice("That slot is full. Choose another time."); return; }
    if (pass && (current.pass?.tier !== tier.name || !remaining(current))) {
      setNotice("A credit from this thali tier is required. Choose pay per meal or select your pass tier."); return;
    }
    const name = String(fields.get("name")).trim();
    if (!name) { setNotice("Enter a pickup name."); return; }
    const order: Pickup = {
      id: makeId(), name, slot, variant: String(fields.get("variant")), meal: tier.name,
      status: "Scheduled", pass, total: pass ? 0 : tier.meal,
    };
    updateCampus((current) => ({ ...current, pickup: [order, ...current.pickup] }));
    navigate("Orders");
    setNotice(`Pickup booked for ${slot}.`);
  };
  const changePickup = (id: string, status: Pickup["status"]) => {
    updateCampus((current) => {
      const order = current.pickup.find((item) => item.id === id);
      const expected = status === "Collected" ? "Ready" : "Scheduled";
      if (order?.status !== expected) return current;
      return {
        ...current,
        pickup: current.pickup.map((item) => item.id === id ? { ...item, status } : item),
        pass: current.pass && order.pass && status === "Collected" ? { ...current.pass, used: current.pass.used + 1 } : current.pass,
      };
    });
  };
  const foodOrder = (detail: string, total: number) => {
    updateCampus((current) => ({ ...current, food: [{ id: makeId(), detail, total }, ...current.food] }));
    navigate("Orders");
    setNotice("Demo order placed.");
  };

  return <>
    <header className="top"><div className="frame top-inner">
      <button className="brand" onClick={() => navigate("Explore")}><span><Utensils size={20} /></span> Campus Table</button>
      <nav aria-label="Main navigation">{nav.map(([page, label]) => <button key={page} aria-current={view === page ? "page" : undefined} onClick={() => page === "Explore" ? openExperience(page) : navigate(page)}>{label}</button>)}</nav>
      <div className="top-actions"><Spotlight open={openExperience} /><button className="outline orders" onClick={() => navigate("Orders")}><ShoppingBag size={17} /> Orders</button></div>
    </div></header>

    <main className="frame">
      <PartyExperience mode={view === "Party" || view === "Instamart" ? view : null} open={openExperience} restaurant={starter?.vendor ?? vendor} starter={starter} clearStarter={() => setStarter(null)} />
      {view === "Explore" && <>
        <div className="location"><MapPin size={16} /> MPSTME Mumbai <span>·</span> Vile Parle</div>
        <section className="hero">
          <div className="hero-copy">
            <h1>Good food,
            <br />close to campus.</h1>
            <p>Order from nearby restaurants or reserve a thali at the canteen.</p>
            <form className="search" onSubmit={(event) => { event.preventDefault(); document.getElementById("nearby")?.scrollIntoView(); }}>
              <Search size={20} /><input id="food-search" aria-label="Search dishes or restaurants" placeholder="Search for your favourite restaurants" value={query} onChange={(event) => setQuery(event.target.value)} />
              <button className="primary">Search</button>
            </form>
          </div>
          <div className="hero-photo" role="img" aria-label="Indian vegetable thali with rice and dal" />
          <button className="pickup-link" onClick={() => navigate("Campus pickup")}><Clock3 size={17} /> {activePickup ? `Pickup at ${activePickup.slot}` : "Reserve a pickup slot"} <ArrowRight size={17} /></button>
        </section>
        {!group && <PartyBanner open={() => navigate("Party")} />}
        <div className="shortcuts">
          <button onClick={() => navigate("Campus pickup")}><Clock3 /><span><strong>Canteen pickup</strong><small>Pick a time that works for you</small></span><ArrowRight /></button>
          <button onClick={() => navigate("Meal pass")}><Ticket /><span><strong>Thali pass</strong><small>{data.pass ? `${useCredits} credits available` : "15 meals on days you choose"}</small></span><ArrowRight /></button>
          <button onClick={() => navigate("Group & events")}><UsersRound /><span><strong>Group & events</strong><small>Roommate budgets and bulk orders</small></span><ArrowRight /></button>
        </div>
        {!group && <section className="restaurant-section">
          <div className="section-title"><div><h2>Browse restaurants</h2><p>Fictional outlets around campus · Illustrative photography</p></div></div>
          <div className="restaurant-grid">{restaurants.map((restaurant) =>
            <button key={restaurant.name} aria-pressed={vendor === restaurant.name} onClick={() => {
              setVendor(vendor === restaurant.name ? "" : restaurant.name); setCategory("All dishes"); setQuery("");
              document.getElementById("nearby")?.scrollIntoView();
            }}>
              <div className="restaurant-photo"><Image src={`/food/${restaurant.image}.jpg`} alt="" fill sizes="(max-width: 640px) 42vw, 18vw" /></div>
              <strong>{restaurant.name}</strong><small>{restaurant.area} · {restaurant.eta}</small><small>{restaurant.cuisine}</small>
            </button>
          )}</div>
        </section>}
        <section id="nearby">
          <div className="section-title"><div><h2>{group ? "Roommate cart" : "Food near campus"}</h2><p>{group ? "Choose one restaurant and add a meal for each person." : "Compare dishes, portions and what you’ll pay."}</p></div><span className="muted">{filtered.length} sample {filtered.length === 1 ? "dish" : "dishes"}</span></div>
          {group && <div className="panel group-panel">
            <div className="fields">{(["You", "Roommate"] as const).map((member) => <label key={member}>{member} budget (₹)<input type="number" min="0" value={groupBudgets[member]} onChange={(event) => setGroupBudgets({ ...groupBudgets, [member]: event.target.value })} /></label>)}</div>
            <div className="chips">{(["You", "Roommate"] as const).map((member) => <button key={member} className={person === member ? "selected" : ""} onClick={() => setPerson(member)}>Browsing for {member.toLowerCase()}</button>)}</div>
            <p>You {money(firstShare)} · Roommate {money(secondShare)} · fees split by meal value</p>
            {groupOverBudget && <p role="status">A share exceeds its budget.</p>}
            <div className="actions"><button className="outline" onClick={() => { setGroupCart({}); setVendor(""); }}>Clear cart</button><button className="primary" disabled={!groupFirst || !groupSecond || groupOverBudget} onClick={() => { foodOrder(`Roommate order · ${groupFirst?.vendor}`, groupSubtotal + delivery); setGroupCart({}); setGroup(false); setVendor(""); }}>Place demo group order</button></div>
          </div>}
          <div className="filters">
            <div className="chips">{categories.map((name) => <button className={category === name ? "selected" : ""} key={name} onClick={() => setCategory(name)}>{name}</button>)}</div>
            <label className="compact"><span className="sr-only">Restaurant</span><select aria-label="Restaurant" value={vendor} disabled={Boolean(groupFirst || groupSecond)} onChange={(event) => setVendor(event.target.value)}><option value="">All restaurants</option>{[...new Set(dishes.map((dish) => dish.vendor))].map((name) => <option key={name}>{name}</option>)}</select></label>
            {!group && <label className="compact budget">₹ <input type="number" min="0" placeholder="Min price" aria-label="Minimum dish price" value={minimum} onChange={(event) => setMinimum(event.target.value)} /></label>}
            {!group && <label className="compact budget">₹ <input type="number" min="0" placeholder="Max price" aria-label="Maximum dish price" value={budget} onChange={(event) => setBudget(event.target.value)} /></label>}
            <label className="compact"><span className="sr-only">Sort dishes</span><select aria-label="Sort dishes" value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured</option><option value="price">Price: low to high</option><option value="rating">Top dish ratings</option></select></label>
            <label className="check"><input type="checkbox" checked={veggie} onChange={(event) => setVeggie(event.target.checked)} /> Veg only</label>
          </div>
          {notice && <p className="notice" role="status">{notice}</p>}
          <div className="dish-grid">{filtered.map((dish) => <article className="dish" key={dish.id}>
            <div className="dish-image"><Image src={`/food/${dish.image}.jpg`} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 960px) 50vw, 25vw" /><span>{dish.portion}</span></div>
            <div className="dish-body">
              <div className="dish-meta"><span>{dish.vendor}</span><span>{dish.veg ? "Veg" : "Non-veg"}</span></div>
              <h3>{dish.name}</h3>
              <p className="rating">{dish.rating ? `★ ${dish.rating} (${dish.reviews})` : "No dish ratings yet"}</p>
              <div className="price-line"><div><strong>{money(mealPrice(dish))}</strong><small>{money(mealPrice(dish) + delivery)} incl. fees</small></div><button className="outline" onClick={() => selectDish(dish)}>{group ? "Add" : "View bill"}</button></div>
              <label className="check"><input type="checkbox" checked={selection.some((item) => item.id === dish.id)} onChange={(event) => setSelection(event.target.checked ? [...selection, dish] : selection.filter((item) => item.id !== dish.id))} disabled={selection.length >= 3 && !selection.includes(dish)} /> Compare</label>
            </div>
          </article>)}</div>
          {!filtered.length && <p className="empty">No dishes match these filters.</p>}
        </section>
      </>}
      {view !== "Explore" && view !== "Party" && view !== "Instamart" && <section className="subpage">
        <button className="back" onClick={() => navigate("Explore")}><ArrowLeft size={17} /> Explore</button>
        <h1>{view}</h1>
        {notice && <p className="notice" role="status">{notice}</p>}
        {view === "Campus pickup" && <form className="panel form" onSubmit={bookPickup}>
          <h2>Reserve your thali</h2><p>MPSTME canteen · Thali station · Today</p>
          <div className="fields">
            <label>Pickup name<input name="name" required maxLength={32} placeholder="First name" /></label>
            <label>Pickup time<select name="slot" defaultValue={preferredSlot}>{!preferredSlot && <option value="">All slots full</option>}{slots.map((slot) => {
              const count = bookedAt(data.pickup, slot);
              return <option key={slot} value={slot} disabled={count >= 3}>{slot}{count >= 3 ? " · Full" : ""}</option>;
            })}</select></label>
            <label>Thali tier<select name="tier" defaultValue="Large">{tiers.map((tier) => <option value={tier.name} key={tier.name}>{tier.name} · {money(tier.meal)}</option>)}</select></label>
            <label>Preparation<select name="variant"><option>Regular vegetarian</option><option>Jain</option></select></label>
            <label>Payment<select name="payment"><option value="demo">Pay per meal (demo)</option><option value="pass" disabled={!useCredits}>Use one thali credit</option></select></label>
          </div>
          <p className="muted">Demo Jain preparation uses no onion, garlic or root vegetables.</p>
          <button className="primary" disabled={!preferredSlot}>Confirm pickup</button>
        </form>}
        {view === "Meal pass" && <>
          {data.pass && <div className="panel"><h2>{data.pass.tier} thali pass</h2><p>{useCredits} available · {data.pass.used} used</p><p>Valid until {new Date(data.pass.expires).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" })}</p><button className="primary" onClick={() => navigate("Campus pickup")}>Reserve a meal</button></div>}
          <div className="tier-grid">{tiers.map((tier) => <article key={tier.name} className="panel"><Ticket /><h2>{tier.name}</h2><p>15 meals · 30 days</p><p><strong>{money(tier.pass)}</strong> <small className="muted">· {money(tier.meal)} per walk-in meal</small></p><button className="primary" disabled={Boolean(data.pass && (data.pass.expires > now && data.pass.used < 15 || data.pickup.some((order) => order.pass && ["Scheduled", "Ready"].includes(order.status))))} onClick={() => { updateCampus((current) => ({ ...current, pass: { tier: tier.name, used: 0, expires: Date.now() + 30 * 86400000 } })); setNotice("Demo pass activated."); }}>Activate demo pass</button></article>)}</div>
        </>}
        {view === "Group & events" && <div className="stack">
          <div className="panel"><h2>Party order</h2><p>Invite friends and place one order with individual meal packs.</p><button className="primary" onClick={() => navigate("Party")}>Open party ordering</button></div>
          <div className="panel"><h2>Order with a roommate</h2><p>Pick one restaurant and set two different budgets.</p><button className="primary" onClick={() => { setGroup(true); setQuery(""); setCategory("All dishes"); setVeggie(false); setPerson("You"); setSelection([]); navigate("Explore"); }}>Open roommate cart</button></div>
          <form className="panel form" onSubmit={(event) => {
            event.preventDefault();
            if (jain > total || jain < 0 || total < 1) return;
            const fields = new FormData(event.currentTarget);
            const name = String(fields.get("event")).trim();
            if (!name) return;
            updateCampus((current) => ({ ...current, events: [{ id: makeId(), name, total, jain, date: String(fields.get("date")), status: "Requested" }, ...current.events] }));
            navigate("Orders"); setNotice("Bulk request sent to the demo kitchen.");
          }}>
            <h2>Send a bulk order to the canteen</h2>
            <div className="fields"><label>Event name<input name="event" defaultValue="Fall Fest" required /></label><label>Service date<input type="date" name="date" required /></label><label>Total pav bhaji plates<input type="number" min="1" max="1000" required value={total} onChange={(event) => setTotal(event.target.valueAsNumber || 0)} /></label><label>Jain plates<input type="number" min="0" max={total} required value={jain} onChange={(event) => setJain(event.target.valueAsNumber || 0)} /></label></div>
            <p>{jain > total ? "Jain plates exceed the total." : `${jain} Jain + ${total - jain} regular vegetarian · ${total} total`}</p><button className="primary" disabled={jain > total}>Request confirmation</button>
          </form>
        </div>}
        {view === "Orders" && <div className="stack">
          {!data.pickup.length && !data.food.length && !data.events.length && <p className="panel">Your orders will appear here.</p>}
          {data.pickup.map((item) => <article className="panel" key={item.id}><span className="pill">{item.status}</span><h2>{item.meal} thali · {item.slot}</h2><p>{item.name} · {item.variant} · {item.pass ? "Thali pass" : money(item.total)}</p><p>Pickup code <strong>{item.id}</strong></p>{item.status === "Scheduled" && <button className="outline" onClick={() => changePickup(item.id, "Cancelled")}>Cancel reservation</button>}</article>)}
          {data.events.map((item) => <article className="panel" key={item.id}><span className="pill">{item.status}</span><h2>{item.name} · {item.total} pav bhajis</h2><p>{item.date} · {item.jain} Jain · {item.total - item.jain} regular</p></article>)}
          {data.food.map((item) => <article className="panel" key={item.id}><span className="pill">Demo order placed</span><h2>{item.detail}</h2>{item.receipt ? <ReceiptDetails receipt={item.receipt} /> : <p>{money(item.total)} · Order {item.id}</p>}</article>)}
        </div>}
        {view === "Kitchen" && <div className="stack">
          {data.food.filter((item) => item.orderType === "Party" && item.receipt).map((item) => <article className="panel" key={item.id}>
            <h2>{item.detail}</h2><p>Ticket {item.id} · Hand off each pack separately</p>
            <ul>{item.receipt?.batches.map((batch) => <li key={batch.label}>{batch.quantity} × {batch.label}</li>)}</ul>
            <details><summary>Individual pack labels</summary><ul>{item.receipt?.packs.map((pack) => <li key={pack.label}><strong>{pack.label}</strong> · {pack.items}</li>)}</ul></details>
          </article>)}
          <form className="panel form" onSubmit={(event) => {
            event.preventDefault();
            const order = readCampus().pickup.find((item) => item.id === code.trim().toUpperCase());
            if (!order || order.status !== "Ready") { setNotice("Enter a valid code for a ready order."); return; }
            changePickup(order.id, "Collected"); setNotice(`Handed over to ${order.name}.`); setCode("");
          }}><h2>Pickup counter</h2><label>Pickup code<input value={code} onChange={(event) => setCode(event.target.value)} required /></label><button className="primary">Confirm handoff</button></form>
          <div className="panel"><h2>Thali station</h2>{data.pickup.filter((item) => ["Scheduled", "Ready"].includes(item.status)).sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot)).map((item) => <div className="staff-row" key={item.id}><span>{item.slot} · {item.name} · {item.meal} · {item.variant} · {item.id}</span>{item.status === "Scheduled" ? <button className="outline" onClick={() => changePickup(item.id, "Ready")}>Mark ready</button> : <span className="pill">Ready</span>}</div>)}</div>
          <div className="panel"><h2>Event packing sheet</h2>{data.events.map((item) => <div className="staff-row" key={item.id}><span>{item.name} · {item.date} · {item.jain} Jain · {item.total - item.jain} regular</span>{item.status === "Requested" ? <button className="outline" onClick={() => updateCampus((current) => ({ ...current, events: current.events.map((order) => order.id === item.id ? { ...order, status: "Confirmed" } : order) }))}>Confirm quantities</button> : <span className="pill">Confirmed</span>}</div>)}</div>
        </div>}
      </section>}
      <footer><span><Utensils size={15} /> Campus Table · Competition prototype</span><button className="back" onClick={() => navigate("Kitchen")}><ChefHat size={18} /> Demo kitchen</button></footer>
    </main>

    {view === "Explore" && selection.length > 0 && !checkout && !showSelection && <div className="floating"><span>{selection.length} selected</span><button className="primary" onClick={() => setShowSelection(true)} disabled={selection.length < 2}>Compare dishes <ArrowRight size={16} /></button></div>}
    {(checkout || showSelection) && view === "Explore" && <div className="overlay" onClick={() => { setCheckout(null); setShowSelection(false); }}><section className="sheet" role="dialog" aria-modal="true" aria-label={checkout ? "Order bill" : "Dish comparison"} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") { setCheckout(null); setShowSelection(false); } }}>
      <button autoFocus className="back" onClick={() => { setCheckout(null); setShowSelection(false); }}><ArrowDown size={17} /> Close</button>
      {checkout ? <>
        <h2>{checkout.name}</h2><p>{checkout.vendor} · {checkout.portion} · {menuInfo(checkout).serves}</p>
        <p className="muted">Listed allergens: {menuInfo(checkout).allergens}. Shared kitchen; cross-contact is possible.</p>
        {checkout.id === "momos-six" && <fieldset><legend>Price options</legend><label className="check"><input type="radio" name="offer" checked={!(offer[checkout.id] ?? true)} onChange={() => setOffer({ ...offer, [checkout.id]: false })} /> Item offer · ₹145</label><label className="check"><input type="radio" name="offer" checked={offer[checkout.id] ?? true} onChange={() => setOffer({ ...offer, [checkout.id]: true })} /> Regular ₹180 − ₹50 coupon · ₹130</label></fieldset>}
        {checkout.id === "momos-ten" && <p className="muted">Offer unavailable. This order is ₹1 below the ₹199 coupon minimum.</p>}
        <div className="bill"><span>Dish subtotal</span><span>{money(mealPrice(checkout))}</span><span>Delivery and fees</span><span>{money(delivery)}</span><strong>Estimated total</strong><strong key={mealPrice(checkout)} className="price-pop">{money(mealPrice(checkout) + delivery)}</strong></div>
        <div className="actions"><button className="primary" onClick={() => foodOrder(`${checkout.name} · ${checkout.vendor}`, mealPrice(checkout) + delivery)}><CircleCheck size={17} /> Place demo order</button>
        <button className="outline" onClick={() => { setStarter(checkout); navigate("Party"); }}>Pair with Instamart</button></div>
      </> : <><h2>Compare dishes</h2><div className="stack">{selection.map((dish) => <div className="panel" key={dish.id}><strong>{dish.name} · {dish.portion}</strong><p>{dish.vendor} · {dish.rating ? `★ ${dish.rating} (${dish.reviews})` : "No dish ratings"}</p>{dish.note && <p>{dish.note} <small className="muted">· Sample review</small></p>}<p>{money(mealPrice(dish) + delivery)} incl. fees{dish.offer !== null && <> · list price {money(dish.price)}</>}</p><button className="outline" onClick={() => selectDish(dish)}>Choose dish</button></div>)}</div></>}
    </section></div>}
  </>;
}
