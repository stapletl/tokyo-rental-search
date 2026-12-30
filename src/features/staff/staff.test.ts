import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHECK_DAYS, STAFF, type Team, toolsFor } from "~/domain/agency/index.ts";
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
import { exchanges, TODAY } from "./exchanges.ts";
import { ACCOUNTS, CLOSED, type Item, type Mail, PERSONAL, PHOTOS, PROJECTS, SCENES, type Scene, type SceneId, type System, scenesOf, type Turn } from "./scenes.ts";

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
    for (const { id } of [...homes, ...stories.followUps[1].homes, ...stories.fourHomes[0].homes]) expect(plans[id]).toMatch(/^<svg/);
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

  it.each(PAGES)("gives in %s the averages for the guide that the data gives, and leaves out what rests on too few homes", (locale, words) => {
    const { format } = wordsIn(locale);
    const { names } = languageFor(locale, engine);
    const [{ calls, averages }] = stories.guide;
    const [{ looking_for, people }] = calls[0].received.searches;
    expect(looking_for).toEqual({ min_bedrooms: 1, max_bedrooms: 1, max_monthly: 150_000, commute_to: "Shinjuku", max_commute_minutes: 30 });
    const [first, second, last] = chat(words, "guide");
    // From the center outward homes get bigger, so the first and the last are the ones to name.
    const rows = averages.averages;
    expect(rows.map(({ size_m2 }) => size_m2)).toEqual(rows.map(({ size_m2 }) => size_m2).toSorted((x, y) => x - y));
    const [small, big] = [rows[0], rows[rows.length - 1]];
    for (const text of [first.say, second.draft?.text as string])
      for (const said of [format.price(150_000), ...[small, big].flatMap(({ area, size_m2 }) => [names.area(area), format.size(size_m2)])]) expect(text).toContain(said);
    expect(first.say).toContain(`${people}`);
    expect(averages.too_few_homes).toEqual([{ area: "Minato", homes: 3 }]);
    expect(first.say).toContain(names.area("Minato"));
    expect(first.shows).toBe("sizes");
    // What moving in costs, from the lowest average to the highest, and how many homes and what day are behind the figures.
    const costs = rows.map(({ move_in_cost }) => Math.round(move_in_cost / 10_000) * 10_000);
    for (const cost of [Math.min(...costs), Math.max(...costs)]) expect(second.draft?.text).toContain(format.price(cost));
    expect(second.draft?.text).toMatch(new RegExp(`\\b${rows.reduce((sum, { homes }) => sum + homes, 0)}`));
    expect(second.draft?.text).toContain(format.date(averages.as_of));
    for (const said of [format.price(150_000), names.area(small.area), names.area(big.area)]) expect(last.draft?.text).toContain(said);
    // The averages take in homes a little above the price, so nothing may read as if all of them cost no more than that.
    const [from, to] = averages.monthly_between as [number, number];
    expect([from, to]).toEqual([135_000, 165_000]);
    for (const text of [first.say, second.draft?.text]) for (const price of [from, to]) expect(text).toContain(format.price(price));
    for (const text of [first.say, second.draft?.text, last.draft?.text]) expect(text).toMatch(locale === "en" ? /around/ : /前後/);
  });

  it("asks for another check of the new guide when its facts would be due", async () => {
    const [{ sent }] = exchanges("guide", 2, "send_to_editor", await askAgency("en", "marketing"));
    expect(Date.parse(sent.arguments.check_facts_by as string) - Date.parse(TODAY)).toBe(CHECK_DAYS * 86_400_000);
    expect(chat(inEnglish, "guide")[2].approve?.makes.note).toContain("6 July");
    expect(chat(inJapanese, "guide")[2].approve?.makes.note).toContain("7月6日");
  });

  it.each(PAGES)("puts in %s the guides into the weekly email that readers haven't had for a month", async (locale, words) => {
    const { format } = wordsIn(locale);
    const { guides } = stories.weekly[0].calls[0].received;
    const due = guides.filter(({ last_emailed }) => !last_emailed || Date.parse(TODAY) - Date.parse(last_emailed) > 31 * 86_400_000);
    const [first, second, last] = chat(words, "weekly");
    const mail = last.mail as Mail;
    expect(due).toHaveLength(3);
    expect(due.map(({ check_facts }) => check_facts)).toEqual([false, false, true]);
    expect(items(first).map(({ sign }) => sign)).toEqual([undefined, undefined, "look"]);
    for (const [i, { title, topics, last_emailed, facts_checked, check_facts }] of due.entries()) {
      const day = check_facts ? facts_checked : last_emailed;
      if (day) expect(items(first)[i].note).toContain(format.day(day));
      expect(mail.guides?.[i].title).toBe(items(first)[i].title);
      if (locale === "en") expect([mail.guides?.[i].title, mail.guides?.[i].topics]).toEqual([title, topics.join(", ")]);
    }
    // The guide says what was right half a year ago, and the email what is right today.
    const [furnished, not] = stories.weekly[1].calls.map(({ received }) => received.averages[0]);
    const more = furnished.monthly_total - not.monthly_total;
    const found = await askAgency(locale, "marketing");
    const before = (exchanges("weekly", 1, "read_guide", found)[0].received as { furnished_costs_more: number }).furnished_costs_more;
    expect(before).toBeLessThan(more);
    expect(exchanges("weekly", 2, "draft_guide", found)[0].sent.arguments.changed).toEqual({ furnished_costs_more: more });
    expect(exchanges("weekly", 2, "draft_email", found)[0].sent.arguments.guides).toEqual(due.map(({ id }) => id));
    const [old, now] = items(second);
    expect(old.note).toContain(format.exact(before));
    for (const amount of [more, furnished.monthly_total, not.monthly_total]) expect(now.note).toContain(format.exact(amount));
    expect(mail.subject).toBe(second.draft?.text);
    expect(mail.subject).toContain(format.exact(more * 12));
    for (const amount of [not.monthly_total, not.move_in_cost]) expect(mail.guides?.[0].text).toContain(format.exact(amount));
    expect(mail.guides?.[2].text).toContain(format.exact(more));
    expect(mail.small).toContain(format.date(TODAY));
  });

  it.each(PAGES)("puts in %s only homes into the email that may be advertised, and says what speaks against each", (locale, words) => {
    const { format } = wordsIn(locale);
    const { names } = languageFor(locale, engine);
    const [{ calls, homes }, { calls: compared }] = stories.fourHomes;
    const [common, newest, checked] = calls;
    expect(common.received.searches[0].looking_for).toEqual({ min_bedrooms: 1, max_bedrooms: 1, max_monthly: 150_000, commute_to: "Shinjuku", max_commute_minutes: 30 });
    const left = checked.received.homes.filter(({ may_advertise }) => !may_advertise);
    expect(left).toMatchObject([{ status: "open" }]);
    expect(newest.received.results.map(({ id }) => id)).toContain(left[0].id);
    expect(homes.map(({ id }) => id)).toEqual(checked.received.homes.flatMap(({ id, may_advertise }) => (may_advertise ? [id] : [])));
    expect(homes).toHaveLength(4);
    expect(stories.fourHomes[2].homes).toEqual(homes);
    const [first, second, last] = chat(words, "fourHomes");
    const mail = last.mail as Mail;
    expect(first.say).toContain(names.building(left[0].building));
    expect(items(second).map(({ title }) => title)).toEqual(homes.map(({ building }) => names.building(building)));
    expect(mail.homes).toHaveLength(homes.length);
    const lowest = Math.min(...homes.map(({ monthly_total }) => monthly_total));
    expect(mail.subject).toContain(format.price(lowest));
    for (const { commute } of homes) expect(commute?.minutes).toBeLessThanOrEqual(30);
    const OLD = locale === "en" ? "older earthquake standard" : "旧耐震基準";
    const GROUND = locale === "en" ? "ground floor" : /(^|[、。の])1階/;
    for (const [i, home] of homes.entries()) {
      const line = (mail.homes as string[])[i];
      const { ad_should_say } = checked.received.homes.find(({ id }) => id === home.id) as (typeof checked.received.homes)[number];
      for (const point of ad_should_say) {
        expect(point).toMatch(/^(built in|on the ground)/);
        expect(line).toMatch(point.startsWith("built in") ? OLD : GROUND);
        if (point.startsWith("built in")) for (const text of [line, items(second)[i].note]) expect(text).toContain(`${home.year_built}`);
      }
      // What only one of the four has: the longest walk, the highest cost of moving in, the lowest rent.
      const { walk_minutes, move_in_cost, monthly_total, furnished, features, pets, key_money_months } = home;
      const only = (is: boolean, en: string, ja: string) => expect([home.id, en, line.includes(locale === "en" ? en : ja)]).toEqual([home.id, en, is]);
      only(walk_minutes === Math.max(...homes.map((other) => other.walk_minutes)), "longest of the four", "いちばん長く");
      only(monthly_total === lowest, "lowest rent", "いちばん低い");
      only(furnished, "urnished", "家具付き");
      only(features.includes("corner unit"), "corner home", "角部屋");
      only(pets === "small dog only", "small dog", "小型犬");
      only(key_money_months === 2, "two months of key money", "礼金が2か月分");
      if (move_in_cost === Math.max(...compared[0].received.listings.map((other) => other.move_in_cost))) expect(items(second)[i].note).toContain(format.price(move_in_cost));
    }
    expect(mail.small).toContain(format.date(TODAY));
  });

  it("tells whoever gets an email why they get it, and how to stop it", () => {
    for (const [locale, { scenes }] of PAGES) {
      const mails = scenes("marketing").flatMap(({ turns }) => turns.flatMap(({ mail }) => (mail ? [mail.small] : [])));
      expect(mails).toHaveLength(2);
      for (const small of mails) expect(small).toMatch(locale === "en" ? /you signed up, and can unsubscribe/ : /登録した方.*停止できます/);
    }
  });

  it.each(PAGES)("says in %s about the report only what the numbers say", (_locale, words) => {
    expect(chat(words, "report").map(({ shows }) => shows)).toEqual(["became", "viewed", undefined]);
    const { friends, guides, listingSites, ads } = stories.report[0].sources;
    // The bars go from the best share to the worst, for viewings as for contracts.
    const all = [friends, guides, listingSites, ads];
    expect(Object.values(stories.report[0].sources)).toEqual(all);
    for (const went of ["viewings", "contracts"] as const) {
      const shares = all.map((source) => Number(source[went]) / Number(source.inquiries));
      expect(shares).toEqual(shares.toSorted((a, b) => b - a));
      if (went === "viewings") expect(shares.map((share) => share > 0.5)).toEqual([true, true, false, false]);
    }
    expect(Math.max(...all.map(({ inquiries }) => Number(inquiries)))).toBe(listingSites.inquiries);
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
        ...turns.map(({ calls = [], shows, mail, approve }) => [
          calls.map(([tool, , system]) => `${tool} ${system}`),
          typeof shows,
          Object.keys(mail ?? {}),
          approve?.tool,
          approve?.system,
        ]),
      ]);
    expect(shape(inJapanese)).toEqual(shape(inEnglish));
    expect(inEnglish.scenes("management").map(({ id }) => id)).toEqual(Object.keys(SCENES));
    const from: Record<string, System> = {
      ...Object.fromEntries(TOOLS.map(({ name }) => [name, "homes"])),
      list_follow_ups: "requests",
      get_client: "requests",
      match_clients: "requests",
      check_homes: "network",
      average_rents: "homes",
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
    expect(find("  MARKETING email ")).toEqual(["Fill the weekly email", "Email four homes"]);
    // What an email says is found once it is there.
    expect([find("corner home"), find("corner home", inEnglish, chatApp(START, { type: "send", id: "fourHomes", turns: 3 }))]).toEqual([[], []]);
    const sent = [1, 2].reduce((app) => chatApp(app, { type: "send", id: "fourHomes", turns: 3 }), START);
    expect(find("corner home", inEnglish, sent)).toEqual(["Email four homes"]);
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
