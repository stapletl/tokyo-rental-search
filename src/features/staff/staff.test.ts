import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STAFF, type Team, toolsFor } from "~/domain/agency/index.ts";
import { moveIn } from "~/domain/engine/geo.ts";
import { type Listing, TOOLS } from "~/domain/engine/index.ts";
import { briefOf } from "~/features/brief/brief.ts";
import { loadCatalogue } from "~/features/data/catalogue.ts";
import { staff as english } from "~/i18n/en/staff.ts";
import { languageFor, wordsIn } from "~/i18n/index.ts";
import { staff as japanese } from "~/i18n/ja/staff.ts";
import data from "../../../data/agency.json" with { type: "json" };
import { CHEAPER_HOME, NEW_HOME, type Step, type Stories } from "./asks.ts";
import { chatApp, chatIn, progressOf, START, search, viewOf } from "./chatApp.ts";
import { askAgency } from "./desk.ts";
import { exchanges } from "./exchanges.ts";
import { ACCOUNTS, CLOSED, type Item, PERSONAL, PHOTOS, PROJECTS, SCENES, type Scene, type SceneId, type System, scenesOf, type Turn } from "./scenes.ts";

const inEnglish = english(wordsIn("en").format);
const inJapanese = japanese(wordsIn("ja").format);
const PAGES = [
  ["en", inEnglish],
  ["ja", inJapanese],
] as const;
type Words = typeof inEnglish;
/** The manager's chats are all there are. */
const chat = ({ scenes }: Words, id: SceneId) => (scenes("management").find((scene) => scene.id === id) as Scene).turns;
const items = (turn: Turn) => turn.shows as Item[];
const stories = (await askAgency("en", "management")).stories as Stories;
const { engine } = await loadCatalogue();
/** The clients in the chats, as the Japanese page writes them. */
const JAPANESE: Record<string, string> = { Lucas: "ルーカス", Emma: "エマ", Haruka: "遥", Grace: "グレース", Noah: "ノア", Mateo: "マテオ", Yuki: "由紀", Priya: "プリヤ" };
const named = (locale: "en" | "ja", name: string) => (locale === "en" ? name : `${JAPANESE[name]}さん`);

describe("what the chats say", () => {
  it("comes over MCP, and is what the engine says", async () => {
    const [{ calls, homes }] = stories.client;
    const [emma, found, open] = calls;
    const args = { ...emma.received.looking_for, limit: 3 };
    expect(found.sent.arguments).toEqual(args);
    expect(found.received).toEqual(engine.call("search_listings", args));
    expect(open.received.homes.map(({ status }) => status)).toEqual(["open", "open", "open"]);
    expect(stories.ad[0].calls[0].received).toEqual(engine.call("get_listing", { id: NEW_HOME }));
    const { plans } = await askAgency("en", "management");
    for (const { id } of [...homes, ...stories.followUps[1].homes, ...stories.newsletter[0].homes]) expect(plans[id]).toMatch(/^<svg/);
  });

  it("has the homes for Emma that the search really finds", () => {
    const { received } = stories.client[0].calls[1];
    // The words of the chat: seven homes, one free from 1 March and the others in January.
    expect(received.total_matches).toBe(7);
    expect(received.results.map((home) => [home.building, home.available_from.slice(5)])).toEqual([
      ["Clay Whistle Heights", "03-01"],
      ["Drifting Cloud Gardens", "01-05"],
      ["Lost Mitten Corner", "01-15"],
    ]);
    for (const home of received.results) expect(home.scores.quiet).toBeGreaterThan(7);
  });

  it.each(PAGES)("gives in %s what these homes cost to move into, and why", (locale, words) => {
    const { listings } = stories.client[1].calls[0].received;
    const { names } = languageFor(locale, engine);
    const shown = items(chat(words, "client")[1]);
    expect(shown.map(({ title }) => title)).toEqual(listings.map(({ building }) => names.building(building)));
    for (const [i, { move_in_cost }] of listings.entries()) expect(shown[i].note).toContain(wordsIn(locale).format.price(move_in_cost));
    // The one with the lower rent costs more, as only it takes a deposit and key money.
    const [clay, cloud, mitten] = listings;
    expect(cloud.move_in_cost).toBe(Math.max(...listings.map((home) => home.move_in_cost)));
    expect(cloud.monthly_total).toBeLessThan(clay.monthly_total);
    expect([clay.deposit_months, clay.key_money_months, cloud.deposit_months > 0, cloud.key_money_months > 0, !!mitten]).toEqual([0, 0, true, true, true]);
  });

  it.each(PAGES)("shows in %s the brief that the search page would make of that request", (locale, words) => {
    const { said, open, ...rest } = chat(words, "client")[0].brief as NonNullable<Turn["brief"]>;
    const { looking_for, no_filter_for, said: typed } = stories.client[0].calls[0].received;
    const made = briefOf({ args: looking_for, question: said as string, fromWords: { uncovered: open }, unanswered: null }, 0, languageFor(locale, engine));
    expect({ said, open, ...rest }).toEqual(made);
    for (const word of open) expect(said).toContain(word);
    if (locale === "en") expect([said, open]).toEqual([typed, no_filter_for]);
  });

  it.each(PAGES)("names in %s the clients who are due, in the same order", (locale, words) => {
    const [{ calls: due }, { calls: lucas }] = stories.followUps;
    const { clients, to_do } = due[0].received;
    const [first, second] = chat(words, "followUps");
    expect(clients).toHaveLength(to_do);
    expect(items(first).map(({ title }) => title)).toEqual(clients.map(({ name }) => named(locale, name)));
    expect(clients.map(({ to_do, days }) => [to_do, days])).toEqual([
      ["answer", 3],
      ["answer", 1],
      ["confirm viewing", 2],
      ["ask about viewing", 2],
      ["check in", 12],
    ]);
    expect(clients[2].viewing_on).toBe("2027-01-08");
    // The oldest request says nothing about moving in, and the three homes for it are the best value.
    const [request, found, open] = lucas;
    expect(request.received.name).toBe("Lucas");
    expect(request.received.looking_for).not.toHaveProperty("available_by");
    expect(second.say).toContain(`${found.received.total_matches}`);
    expect(found.received.sorted_by).toBe("best_value");
    expect(open.received.homes.map(({ status }) => status)).toEqual(["open", "open", "open"]);
  });

  it.each(PAGES)("matches in %s the new home with those who asked to hear of new ones", (locale, words) => {
    const [{ received: home }, open, matched] = stories.newHome[0].calls;
    const { clients, not_agreed, with_colleagues } = matched.received;
    const { format } = wordsIn(locale);
    const shown = items(chat(words, "newHome")[0]);
    expect(shown.slice(0, -1).map(({ title }) => title)).toEqual(clients.map(({ name }) => named(locale, name)));
    for (const [i, { under_budget, commute }] of clients.entries()) {
      expect(shown[i].note).toContain(format.price(under_budget as number));
      expect(shown[i].note).toContain(format.minutes(commute?.minutes as number));
      expect(shown[i].note).toContain(languageFor(locale, engine).names.station(commute?.to as string));
    }
    // "One more" of hers, and "two clients of colleagues".
    expect([not_agreed, with_colleagues, open.received.homes[0].status]).toEqual([1, 2, "open"]);
    // The notes: Mateo asked for a new and furnished home, and Yuki has a cat.
    const wants = Object.fromEntries(data.requests.flatMap(({ client }) => (client ? [[client.name, client.looking_for]] : [])));
    expect(wants.Mateo).toMatchObject({ furnished: true, prefer: { new: 5 } });
    expect(wants.Yuki).toMatchObject({ pet: "cat" });
    expect(home).toMatchObject({ year_built: 2024, furnished: true, pets: "small dog or cat", available_from: "2027-02-15" });
  });

  it("writes a listing with the facts of the home, and asks only for what our data doesn't say", () => {
    const [{ received: home }, checked] = stories.ad[0].calls;
    expect(home).toMatchObject({
      building: "Winter Orange Park Residence",
      floor: 2,
      layout: "1DK",
      year_built: 2024,
      furnished: true,
      pets: "small dog or cat",
      station: "Fuchu",
      walk_minutes: 5,
      available_from: "2027-02-15",
    });
    expect(home.features).toContain("balcony");
    expect(JSON.stringify(home)).not.toMatch(/washing|viewing/i);
    expect(checked.received.homes).toMatchObject([{ id: NEW_HOME, status: "open", may_advertise: true }]);
  });

  it.each(PAGES)("starts in %s with photos that are there, and says what each of them shows", (_, words) => {
    const photos = chat(words, "ad")[0].photos ?? {};
    expect(Object.keys(photos)).toEqual([...PHOTOS]);
    for (const [name, shows] of Object.entries(photos)) {
      expect(shows).not.toBe("");
      expect(existsSync(new URL(`photos/${name}.webp`, import.meta.url))).toBe(true);
    }
  });

  it.each(PAGES)("updates in %s a listing by what differs from our data, and by nothing else", async (locale, words) => {
    const [{ received: home }, checked] = stories.update[0].calls;
    expect(home).toMatchObject({ building: "Blue Heron Place", bedrooms: 2, floor: 3, floors_in_building: 3, station: "Asaka", walk_minutes: 7 });
    for (const feature of ["balcony", "walk-in closet"]) expect(home.features).toContain(feature);
    expect(checked.received.homes).toMatchObject([{ id: CHEAPER_HOME, status: "open", may_advertise: true }]);
    const found = await askAgency(locale, "management");
    const received = (turn: number, tool: string) => exchanges("update", turn, tool, found)[0];
    const page = received(0, "read_ad").received as Record<string, unknown>;
    const now = { ...home, move_in_cost: home.move_in.total } as unknown as Record<string, unknown>;
    expect(Object.keys(page).filter((key) => page[key] !== now[key])).toEqual(["rent", "move_in_cost", "pets"]);
    expect(page.pets).toBe("none");
    // Moving in did cost that much with the old rent.
    expect(page.move_in_cost).toBe(moveIn({ ...home, rent: page.rent as number } as unknown as Listing).total);
    expect(received(2, "update_ad").sent.arguments).toMatchObject({ rent: now.rent, move_in_cost: now.move_in_cost, pets: now.pets });

    const { price } = wordsIn(locale).format;
    const [first, , last] = chat(words, "update");
    for (const said of [CHEAPER_HOME, price(home.rent)]) expect(first.ask).toContain(said);
    for (const [i, key] of ["rent", "move_in_cost"].entries()) {
      for (const amount of [page[key], now[key]]) expect(items(first)[i].note).toContain(price(amount as number));
      expect(last.approve?.makes.note).toContain(price(now[key] as number));
    }
  });

  it.each(PAGES)("counts in %s for the guide what the data counts", (locale, words) => {
    const [nowhere, near, inSetagaya] = stories.guide[0].calls;
    const [{ looking_for, people, homes_that_match }] = nowhere.received.searches;
    expect(looking_for).toEqual({ min_bedrooms: 2, pet: "dog", max_monthly: 300_000, areas: ["Shibuya"] });
    expect([people, homes_that_match, near.received.total_matches, inSetagaya.received.total_matches]).toEqual([41, 0, 11, 3]);
    const [first] = chat(words, "guide");
    expect(first.say).toContain("41");
    expect(first.say).toContain(wordsIn(locale).format.price(300_000));
    expect(items(first)[1].note).toMatch(/11.*3/);
  });

  it.each(PAGES)("says in %s about the budget and the report only what the numbers say", (locale, words) => {
    const { friends, guides, listingSites, ads } = stories.budget[0].sources;
    expect(chat(words, "budget")[0].ask).toContain(wordsIn(locale).format.price(ads.cost));
    expect([guides.cost_per_contract, ads.cost_per_contract]).toEqual([20_000, 100_000]);
    expect([ads.contracts, guides.inquiries]).toEqual([6, 60]);
    // The proposal moves no more than there is.
    expect(ads.cost).toBeGreaterThan(200_000);
    // The guides, best first. The small numbers are not given.
    const best = stories.budget[1].calls[0].received.guides;
    const { format } = wordsIn(locale);
    const shown = items(chat(words, "budget")[1]);
    expect(best.map(({ inquiries }) => typeof inquiries)).toEqual(["number", "number", "number", "string", "string"]);
    for (const [i, { visits, inquiries }] of best.slice(0, 3).entries()) {
      expect(shown[i].note).toContain(format.count(visits));
      expect(shown[i].note).toContain(`${inquiries}`);
      if (locale === "en") expect(shown[i].title).toBe(best[i].title);
    }
    expect(shown).toHaveLength(4);
    // The bars go from the cheapest contract to the dearest, and from the best share to the worst, for viewings as for contracts.
    const all = [friends, guides, listingSites, ads];
    expect(Object.values(stories.report[0].sources)).toEqual(all);
    const costs = all.map(({ cost_per_contract }) => cost_per_contract as number);
    expect(costs).toEqual(costs.toSorted((a, b) => a - b));
    for (const went of ["viewings", "contracts"] as const) {
      const shares = all.map((source) => Number(source[went]) / Number(source.inquiries));
      expect(shares).toEqual(shares.toSorted((a, b) => b - a));
      if (went === "viewings") expect(shares.map((share) => share > 0.5)).toEqual([true, true, false, false]);
    }
    expect(Math.max(...all.map(({ inquiries }) => Number(inquiries)))).toBe(listingSites.inquiries);
  });

  it.each(PAGES)("puts in %s only homes in the newsletter that may be advertised", (locale, words) => {
    const [{ calls, homes }] = stories.newsletter;
    const [common, newest, checked] = calls;
    expect(common.received.searches[0].looking_for).toEqual({ min_bedrooms: 1, max_bedrooms: 1, max_monthly: 150_000, commute_to: "Shinjuku", max_commute_minutes: 30 });
    const left = checked.received.homes.filter(({ may_advertise }) => !may_advertise);
    expect(left).toMatchObject([{ status: "open" }]);
    expect(items(chat(words, "newsletter")[1]).map(({ title }) => title)).toEqual([languageFor(locale, engine).names.building(left[0].building)]);
    expect(newest.received.results.map(({ id }) => id)).toContain(left[0].id);
    expect(homes.map(({ id }) => id)).toEqual(checked.received.homes.flatMap(({ id, may_advertise }) => (may_advertise ? [id] : [])).slice(0, 3));
  });

  it.each(ACCOUNTS)("can be opened call by call as %s, and what is an example agrees with the homes", async (account) => {
    const found = await askAgency("ja", account);
    for (const { id, turns } of inJapanese.scenes(account).filter(({ id }) => scenesOf(account).includes(id)))
      for (const [i, { calls = [], approve }] of turns.entries()) {
        for (const tool of [...calls.map(([tool]) => tool), ...(approve ? [approve.tool] : [])])
          expect([id, tool, exchanges(id, i, tool, found).length > 0]).toEqual([id, tool, true]);
        // And nothing was asked that the chat doesn't show.
        const step: Step | undefined = found.stories[id]?.[i];
        for (const { sent } of step?.calls ?? []) expect(calls.map(([tool]) => tool)).toContain(sent.name);
      }
    if (!scenesOf(account).includes("ad")) return;
    // What the listing takes from our data is there, and the AI has a question for everything that it says is missing.
    const [{ received }] = exchanges("ad", 0, "start_listing", found);
    const { from_our_data, missing } = received as Record<"from_our_data" | "missing", string[]>;
    for (const fact of from_our_data) expect(found.stories.ad?.[0].calls[0].received).toHaveProperty(fact);
    expect(items(chat(inJapanese, "ad")[0])).toHaveLength(missing.length);
    const [{ sent }] = exchanges("ad", 1, "write_ad", found);
    for (const fact of missing) expect(sent.arguments).toHaveProperty(fact);
  });

  it("is the same for a manager as for the team, but for whose clients they mean", async () => {
    const aiko = (await askAgency("en", "sales")).stories;
    for (const id of scenesOf("sales"))
      for (const [i, { calls }] of (aiko[id] as readonly Step[]).entries()) {
        const asked = (stories[id] as readonly Step[])[i].calls;
        expect(asked.map(({ received }) => received)).toEqual(calls.map(({ received }) => received));
        expect(JSON.stringify(calls)).not.toContain('"staff"');
      }
    for (const [, words] of PAGES) {
      const other = words.scenes("sales").map(({ id, turns }) => [id, turns.map(({ say, draft, approve }) => [say, draft, approve])]);
      expect(words.scenes("management").map(({ id, turns }) => [id, turns.map(({ say, draft, approve }) => [say, draft, approve])])).toEqual(other);
    }
  });
});

describe("the chats", () => {
  it("each start with a message that says what it is about, and has more to it than a question", () => {
    for (const [locale, { scenes }] of PAGES)
      for (const account of ACCOUNTS)
        for (const { id, turns } of scenes(account)) expect([id, (turns[0].ask.match(locale === "en" ? /[.?](?=\s|$)/g : /[。？]/g) ?? []).length > 1]).toEqual([id, true]);
  });

  it("each have three messages, of which the last one ends with a question to a person", () => {
    for (const [, { scenes }] of PAGES) for (const { turns } of scenes("management")) expect(turns.map(({ approve }) => !!approve)).toEqual([false, false, true]);
  });

  it("put into the calendar what they say they would, and invite no client", async () => {
    const found = await askAgency("en", "management");
    for (const id of ["client", "followUps"] as const) {
      const [free] = exchanges(id, 2, "find_free_times", found);
      const [{ sent }] = exchanges(id, 2, "create_event", found);
      const { title, date, time, private: hidden, invite } = sent.arguments;
      expect([sent.arguments.calendar, date, [time], hidden, invite]).toEqual([
        free.sent.arguments.calendar,
        free.sent.arguments.date,
        (free.received as { free: string[] }).free,
        true,
        [],
      ]);
      for (const [locale, words] of PAGES) {
        const { makes } = chat(words, id)[2].approve as NonNullable<Turn["approve"]>;
        if (locale === "en") expect(makes.title).toBe(title);
        for (const hour of (time as string).split("-")) expect(makes.note).toContain(hour);
      }
    }
    // The ninth is a Saturday.
    expect(new Date("2027-01-09T00:00Z").getUTCDay()).toBe(6);
  });

  it("use the same tools in both languages, each of them from the system that it is shown with", () => {
    const shape = ({ scenes }: Words) =>
      scenes("management").map(({ id, turns }) => [
        id,
        ...turns.map(({ calls = [], shows, approve }) => [calls.map(([tool, , system]) => `${tool} ${system}`), typeof shows, approve?.tool, approve?.system]),
      ]);
    expect(shape(inJapanese)).toEqual(shape(inEnglish));
    expect(inEnglish.scenes("management").map(({ id }) => id)).toEqual(Object.keys(SCENES));
    const from: Record<string, System> = {
      ...Object.fromEntries(TOOLS.map(({ name }) => [name, "homes"])),
      list_follow_ups: "requests",
      get_client: "requests",
      match_clients: "requests",
      check_homes: "network",
      most_wanted: "figures",
      compare_guides: "figures",
      compare_sources: "figures",
    };
    const ours = (Object.keys(STAFF) as Team[]).flatMap((team) => toolsFor(team).map(({ name }) => name as string));
    for (const name of ours) expect(from).toHaveProperty(name);
    for (const { turns } of inEnglish.scenes("management"))
      for (const { calls = [] } of turns) for (const [tool, , system] of calls) expect([tool, system]).toEqual([tool, from[tool] ?? system]);
  });

  it("use nothing that whoever sees them may not open", () => {
    for (const account of ACCOUNTS)
      for (const { id, turns } of inEnglish.scenes(account).filter(({ id }) => scenesOf(account).includes(id)))
        for (const { calls = [], approve } of turns)
          for (const system of [...calls.map(([, , system]) => system), ...(approve ? [approve.system] : [])]) expect([id, CLOSED[account].includes(system)]).toEqual([id, false]);
  });

  it("open what names clients to Sales and managers only, who alone have the tools for it", () => {
    for (const [team, closed] of Object.entries(CLOSED)) {
      const may = team === "sales" || team === "management";
      expect([team, PERSONAL.some((system) => closed.includes(system))]).toEqual([team, !may]);
      expect([team, toolsFor(team as Team).some(({ name }) => name === "get_client")]).toEqual([team, may]);
    }
  });

  it("name no client outside of Sales", () => {
    const names = data.requests.flatMap(({ client }) => (client ? [client.name] : []));
    for (const [, { scenes }] of PAGES)
      for (const scene of scenes("management").filter(({ id }) => SCENES[id].team !== "sales"))
        for (const name of names) expect(JSON.stringify(scene)).not.toMatch(new RegExp(`\\b${name}\\b|${JAPANESE[name] ?? name}さん`));
  });
});

describe("the chat app", () => {
  const open = (id: SceneId) => ({ type: "open", view: { kind: "chat", id } }) as const;

  it("starts as a manager, who is in every project", () => {
    expect(START.account).toBe("management");
    expect(scenesOf("management")).toEqual(Object.keys(SCENES));
    for (const team of ACCOUNTS) expect(PROJECTS[team]).toContain(team);
  });

  it("starts with the first chat in the sidebar, or with the one that a link names", () => {
    expect(viewOf(START)).toEqual({ kind: "chat", id: "ad" });
    expect(scenesOf("management")[0]).toBe("ad");
    // The chats stand under their projects, so the first chat has to be from the first project.
    expect([...new Set(scenesOf("management").map((id) => SCENES[id].team))]).toEqual([...PROJECTS.management]);
    expect(["#client", "#nothing", "client", ""].map(chatIn)).toEqual(["client", undefined, undefined, undefined]);
    // The arrows then have nothing to go back to.
    const landed = chatApp(START, { type: "land", id: "client" });
    expect([landed.views, landed.at]).toEqual([[{ kind: "chat", id: "client" }], 0]);
  });

  it("goes back and forward through what was opened, like a browser", () => {
    let app = [open("client"), open("client"), open("guide")].reduce(chatApp, START);
    expect(app.views).toHaveLength(3);
    app = chatApp(chatApp(app, { type: "go", by: -1 }), { type: "go", by: -1 });
    expect(viewOf(app)).toEqual({ kind: "chat", id: "ad" });
    expect(chatApp(app, { type: "go", by: -1 })).toBe(app);
    expect(viewOf(chatApp(app, { type: "go", by: 1 }))).toEqual({ kind: "chat", id: "client" });
    // Something new takes the place of what lay ahead.
    expect(chatApp(app, open("report")).views.map((view) => "id" in view && view.id)).toEqual(["ad", "report"]);
  });

  it("stays in a chat until its last message, and remembers how far each one came", () => {
    const send = { type: "send", id: "client", turns: 3 } as const;
    let app = [open("client"), send, send, send, send].reduce(chatApp, START);
    expect([progressOf(app, "client"), viewOf(app)]).toEqual([{ sent: 3 }, { kind: "chat", id: "client" }]);
    app = chatApp(chatApp(app, { type: "answer", id: "client", allowed: true }), open("ad"));
    expect([progressOf(app, "ad"), progressOf(app, "client")]).toEqual([{ sent: 1 }, { sent: 3, allowed: true }]);
    // Started again, it is new: another animation, and nothing allowed yet.
    const again = chatApp(app, { type: "restart", id: "client" });
    expect(progressOf(again, "client")).toEqual({ sent: 1, allowed: undefined, again: 1 });
    expect(progressOf(chatApp(again, { type: "restart", id: "client" }), "client").again).toBe(2);
    // Aiko's chat is hers.
    const aiko = chatApp(chatApp(app, open("client")), { type: "switch", account: "sales" });
    expect([viewOf(aiko), progressOf(aiko, "client")]).toEqual([{ kind: "chat", id: "client" }, { sent: 1 }]);
    expect(progressOf(chatApp(aiko, { type: "switch", account: "management" }), "client")).toEqual({ sent: 3, allowed: true });
  });

  it("opens a chat of the other account if it doesn't have the one that is open, and forgets the way there", () => {
    const app = chatApp(chatApp(START, { type: "open", view: { kind: "project", id: "sales" } }), { type: "switch", account: "marketing" });
    expect([app.views, app.at]).toEqual([[{ kind: "chat", id: "guide" }], 0]);
  });

  it("finds chats and projects by name and by what was said so far, and only one's own", () => {
    const find = (request: string, words: Words = inEnglish, app = START) => search(words, app, request).map(({ title }) => title);
    expect(find("")).toHaveLength(13);
    expect(find("emma")).toEqual(["Get ready for a client", "Follow up with clients"]);
    expect(find("  MARKETING budget ")).toEqual(["Plan the ad budget"]);
    expect(find("エマ", inJapanese)).toEqual(["お客様への返信の準備", "今日連絡するお客様"]);
    expect(find("nothing like this")).toEqual([]);
    // Lost Mitten Corner is named in the second reply only.
    expect(find("mitten")).toEqual([]);
    expect(find("mitten", inEnglish, chatApp(START, { type: "send", id: "client", turns: 3 }))).toEqual(["Get ready for a client"]);
    const maria = chatApp(START, { type: "switch", account: "marketing" });
    expect([find("emma", inEnglish, maria), find("", inEnglish, maria).length]).toEqual([[], 4]);
    // What it found is shown from a whole word on.
    expect(search(inEnglish, START, "emma")[0].note).toBe("…new client, Emma, who wants the following. Which homes should Aiko suggest when she writes back today?");
  });
});
