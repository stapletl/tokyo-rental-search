// Who sees what in the agency's data. docs/privacy.md has the reasons, and each rule in it that code can keep is tested here.
import { describe, expect, it } from "vitest";
import raw from "../../../data/agency.json" with { type: "json" };
import listings from "../../../data/listings.json" with { type: "json" };
import region from "../../../data/region.json" with { type: "json" };
import { createEngine, type Dataset } from "../engine/index.ts";
import { type Access, type AgencyData, type AgencyTool, createAgency, guarded, type Look, SMALLEST, type Team, toolsFor } from "./index.ts";

const data = raw as unknown as AgencyData;
const engine = createEngine({ ...region, listings } as unknown as Dataset);
const looks: Look[] = [];
const agency = createAgency(engine, data, (look) => looks.push(look));
const AIKO: Access = { team: "sales", staff: "Aiko" };
const OTHERS: Access[] = [
  { team: "listings", staff: "Ken" },
  { team: "marketing", staff: "Maria" },
];
const HIRO: Access = { team: "management", staff: "Hiro" };
const open = data.requests.flatMap(({ client, ...request }) => (client ? [{ ...request, client }] : []));
const NEW_HOME = "TR-1444";
const SAMPLE: Record<AgencyTool, Record<string, unknown>> = {
  list_follow_ups: {},
  get_client: { client: "Emma" },
  match_clients: { home: NEW_HOME },
  check_homes: { ids: [NEW_HOME] },
  most_wanted: { limit: 10 },
  compare_guides: {},
  compare_sources: {},
};

describe("what the agency keeps", () => {
  it("has nothing about a client that finding a home doesn't need", () => {
    const known = ["name", "staff", "reply_in", "stage", "last_contact", "viewing_on", "said", "looking_for", "no_filter_for", "agreed_to_news"];
    for (const { client } of open) for (const key of Object.keys(client)) expect(known).toContain(key);
    expect(JSON.stringify(data)).not.toMatch(/@|phone|address|nationalit|visa|birth|\bage\b|gender|religio|health|disab|income|salary|employer|passport/i);
  });

  it("forgets who it was once a request is closed", () => {
    const closed = data.requests.filter(({ client }) => !client);
    expect(closed.length).toBeGreaterThan(200);
    for (const request of closed) expect(Object.keys(request).sort().join()).toMatch(/^(guide,)?id,reached,received,source$/);
    for (const { reached } of open) expect(reached).not.toBe("contract");
  });

  it("knows on what day someone agreed to hear about new homes", () => {
    for (const { received, client } of open) if (client.agreed_to_news) expect(client.agreed_to_news >= received).toBe(true);
    expect(open.some(({ client }) => !client.agreed_to_news)).toBe(true);
  });

  it("has every client once, with a member of staff", () => {
    expect(new Set(open.map(({ client }) => client.name)).size).toBe(open.length);
    expect(agency.staff.sort()).toEqual(["Aiko", "Daichi", "Mei"]);
  });
});

describe("who may see what", () => {
  it("gives clients to Sales and managers only", () => {
    for (const tool of ["list_follow_ups", "get_client", "match_clients"] as const) {
      expect(toolsFor("sales").map(({ name }) => name)).toContain(tool);
      for (const access of OTHERS) expect(() => agency.call(tool, access, SAMPLE[tool])).toThrow(`Unknown tool "${tool}"`);
    }
  });

  it("asks managers whose clients they mean, and shows no others", () => {
    expect(() => agency.call("list_follow_ups", HIRO)).toThrow('"staff" is required');
    expect(() => agency.call("get_client", HIRO, { staff: "Ken", client: "Emma" })).toThrow('"Ken" has no clients. Choose from: ');
    expect(() => agency.call("get_client", HIRO, { staff: "Mei", client: "Emma" })).toThrow('No client "Emma" there');
    // For Aiko's clients they get what she gets, and it is on record who looked.
    looks.length = 0;
    for (const tool of ["list_follow_ups", "get_client", "match_clients"] as const)
      expect(agency.call(tool, HIRO, { ...SAMPLE[tool], staff: "Aiko" })).toEqual(agency.call(tool, AIKO, SAMPLE[tool]));
    expect(looks.map(({ staff }) => staff)).toEqual(["Hiro", "Aiko", "Hiro", "Aiko", "Hiro", "Aiko"]);
  });

  it("names no client to any other team", () => {
    for (const access of OTHERS)
      for (const { name } of toolsFor(access.team)) {
        const said = JSON.stringify(agency.call(name, access, SAMPLE[name]));
        expect(said).not.toMatch(/RQ-\d/);
        for (const { client } of open) expect(said).not.toMatch(new RegExp(`"${client.name}"`));
      }
  });

  it("shows staff their own clients, and answers the same for a colleague's as for nobody", () => {
    const own = open.filter(({ client }) => client.staff === "Aiko");
    for (const { client } of own) expect(agency.call("get_client", AIKO, { client: client.name }).name).toBe(client.name);
    const answer = (client: string) => {
      try {
        return agency.call("get_client", AIKO, { client });
      } catch (error) {
        return (error as Error).message.replace(client, "…");
      }
    };
    const { id, client } = open.find((request) => request.client.staff === "Mei") as (typeof open)[number];
    expect([answer(client.name), answer(id)]).toEqual([answer("Nobody"), answer("Nobody")]);
    for (const { name } of agency.call("list_follow_ups", AIKO).clients) expect(own.map((request) => request.client.name)).toContain(name);
  });

  it("offers a new home only to those who agreed to hear of new ones", () => {
    const { clients, not_agreed, with_colleagues } = agency.call("match_clients", AIKO, { home: NEW_HOME });
    // The same with the engine alone.
    const fit = open.filter(({ client }) => engine.match(client.looking_for, true).hits.some(({ id }) => id === NEW_HOME));
    const own = fit.filter(({ client }) => client.staff === "Aiko");
    expect(clients.map(({ id }) => id).sort()).toEqual(
      own
        .filter(({ client }) => client.agreed_to_news)
        .map(({ id }) => id)
        .sort(),
    );
    expect([not_agreed, with_colleagues]).toEqual([own.length - clients.length, fit.length - own.length]);
    expect(not_agreed).toBeGreaterThan(0);
  });

  it("keeps a record of every look at a client, without what was in it", () => {
    looks.length = 0;
    agency.call("get_client", AIKO, { client: "Emma" });
    agency.call("list_follow_ups", AIKO);
    agency.call("check_homes", AIKO, { ids: [NEW_HOME] });
    expect(looks.map(({ tool, staff }) => [tool, staff])).toEqual([
      ["get_client", "Aiko"],
      ["list_follow_ups", "Aiko"],
    ]);
    for (const { requests } of looks) for (const id of requests) expect(id).toMatch(/^RQ-\d+$/);
    expect(JSON.stringify(looks)).not.toContain("Emma");
  });
});

describe("counts", () => {
  it("hides the small ones, and what they could be worked out from", () => {
    const FEW = "too few to show";
    expect(guarded([24, 16, 11, 6, 3])).toEqual([24, 16, 11, FEW, FEW]);
    expect(guarded([24, 4, 3])).toEqual([24, FEW, FEW]);
    expect(guarded([30, 60, 5])).toEqual([30, 60, 5]);
    expect(guarded([2])).toEqual([FEW]);
  });

  it("agrees with the requests", () => {
    const { sources } = agency.call("compare_sources", OTHERS[1]);
    const from = (source: string) => data.requests.filter((request) => request.source === source && request.received.startsWith(data.month));
    for (const [source, { inquiries, viewings, contracts, cost, cost_per_contract }] of Object.entries(sources)) {
      expect(inquiries).toBe(from(source).length);
      expect(viewings).toBe(from(source).filter(({ reached }) => reached !== "inquiry").length);
      expect(contracts).toBe(from(source).filter(({ reached }) => reached === "contract").length);
      expect(cost_per_contract).toBe(Math.round(cost / (contracts as number)));
    }
  });

  it("leaves out what fewer than five people searched for", () => {
    const { searches, smaller_groups_left_out } = agency.call("most_wanted", OTHERS[1], { limit: 10 });
    for (const { people, looking_for, homes_that_match } of searches) {
      expect(people).toBeGreaterThanOrEqual(SMALLEST);
      expect(homes_that_match).toBe(engine.match(looking_for).passed);
    }
    expect(smaller_groups_left_out).toBe(data.searches.filter(({ people }) => people < SMALLEST).length);
  });
});

describe("ads", () => {
  it("allows none for a home that someone has applied for, or whose agency says no", () => {
    const { applied_for, no_ads } = data.network;
    const refused = no_ads.find((id) => !applied_for.includes(id)) as string;
    expect(agency.call("check_homes", OTHERS[1], { ids: [applied_for[0], refused, NEW_HOME] }).homes.map(({ status, may_advertise }) => [status, may_advertise])).toEqual([
      ["applied for", false],
      ["open", false],
      ["open", true],
    ]);
  });
});

it("takes only arguments that it knows", () => {
  expect(() => agency.call("get_client", AIKO, {})).toThrow('"client" is required');
  expect(() => agency.call("get_client", AIKO, { client: "Emma", staff: "Mei" })).toThrow('Unknown argument "staff"');
  expect(() => agency.call("most_wanted", OTHERS[1], { limit: -1 })).toThrow("whole number");
  expect(() => agency.call("check_homes", AIKO, { ids: [] })).toThrow("1 to 10");
  expect(() => agency.call("check_homes", AIKO, { ids: ["TR-1"] })).toThrow('No home "TR-1"');
  const teams: Team[] = ["sales", "listings", "marketing", "management"];
  for (const team of teams) for (const { description } of toolsFor(team)) expect(description.length).toBeLessThan(400);
});
