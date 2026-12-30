// The 3D view. Drawn without a graphics card, so these are the slow ones: npx playwright test --project 3d
import type { Locator } from "@playwright/test";
import listings from "../../data/listings.json" with { type: "json" };
import { cards, expect, fingers, LAPTOP, leftoverEnglish, named, noSidewaysScroll, open, PHONE, press, type Size, searchFor, test, onDevice as withScreen } from "./page.ts";

test.use({ draws3D: true });
/** The same layout with fewer pixels, because each one is drawn without a graphics card. */
const onDevice = (size: Size) => ({ ...withScreen(size), deviceScaleFactor: 0.5 });

type Page = Parameters<typeof open>[0];
interface Pose {
  /** Turn, tilt, distance, and the point looked at. */
  th: number;
  ph: number;
  r: number;
  x: number;
  y: number;
  z: number;
  fit: number;
}
/** Where the camera is going. */
const pose = (page: Page): Promise<Pose> =>
  page.evaluate(() => {
    const { state } = (document.querySelector("#tour") as unknown as { view: { state: { goal: Pose; fit: number } } }).view;
    return { ...state.goal, fit: state.fit };
  });
const inView = (page: Page) => page.locator("#tour.on").waitFor({ timeout: 40_000 });
const pressed = (at: Locator) => expect(at).toHaveAttribute("aria-pressed", "true");
const photos = (page: Page) => page.locator("#s-body figure canvas");
const thumbs = (page: Page) => page.locator("#s-body .thumbs button");
/** The small picture of a photo, by its name: a compass direction, or a floor and one of its rooms. */
const thumb = (page: Page, k: string) => page.locator(`#s-body .thumbs [data-k="${k}"]`);
/** Waits until every small picture but the floor plan has its photo. */
const allPhotos = async (page: Page) => {
  await thumbs(page).first().waitFor();
  await expect(photos(page)).toHaveCount((await thumbs(page).count()) - 1, { timeout: 60_000 });
};
/** Homes with more than one floor, and a flat. */
const [TWO_FLOORS, THREE_FLOORS, FLAT] = ["TR-1330", "TR-1378", "TR-1007"];

async function visit(page: Page, id: string, size: Size) {
  const { lat, lng } = listings.find((l) => l.id === id) as (typeof listings)[number];
  await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
  await press(page.locator(`[data-home=${id}] [data-tour]`), size);
  await inView(page);
}
/** Opens the 3D view from the photo of a room. */
async function standIn(page: Page, id: string, room: string, size: Size, language = "") {
  await open(page, `${language}/search?home=${id}`);
  await press(thumb(page, room), size);
  await press(page.locator("#s-body .go3"), size);
  await inView(page);
  await pressed(page.locator("#tour [data-do=room]"));
}
/** Where the camera is and what it sees: the angle of the lens, the floors that are there, and how the walls stand. */
const camera = (page: Page) =>
  page.evaluate(() => {
    const { stage } = (
      document.querySelector("#tour") as unknown as { view: { stage: { cam: { position: { x: number; y: number; z: number }; fov: number }; show: boolean[]; mode: string } } }
    ).view;
    const { x, y, z } = stage.cam.position;
    return { x, y, z, lens: stage.cam.fov, floors: stage.show, walls: stage.mode };
  });
const nameInView = async (page: Page, i = 0) => {
  const box = await page.locator(".names button:not(.off)").nth(i).boundingBox();
  if (!box) throw new Error("no name in view");
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

for (const size of [LAPTOP, PHONE])
  test.describe(named(size), () => {
    test.use(onDevice(size));

    test("from the card, to the details, and back", async ({ page }) => {
      await open(page);
      await press(cards(page).first().locator("[data-tour]"), size);
      await inView(page);
      for (const side of ["n", "e", "s", "w"]) {
        await press(page.locator(`#tour [data-side=${side}]`), size);
        await pressed(page.locator(`#tour [data-side=${side}]`));
      }
      const names = page.locator(".names button:not(.off)");
      await expect(names.first()).toBeVisible();
      await press(page.locator("[data-do=names]"), size);
      await expect(names).toHaveCount(0);
      const before = await pose(page);
      await press(page.locator("[data-do=spin]"), size);
      await expect.poll(async () => (await pose(page)).th).not.toBe(before.th);
      await press(page.locator("[data-do=home]"), size);
      await expect(page.locator("[data-do=spin]")).toHaveAttribute("aria-pressed", "false");

      await press(page.locator("[data-do=details]"), size);
      await expect(page.locator("#sheet")).toBeVisible();
      await allPhotos(page);
      expect(await photos(page).count()).toBeGreaterThanOrEqual(6);
      // Real pictures have many colours.
      const colours = await photos(page).evaluateAll((all) =>
        (all as HTMLCanvasElement[]).map((c) => {
          const seen = new Set<number>();
          const { data } = (c.getContext("2d") as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height);
          for (let i = 0; i < data.length; i += 404) seen.add((data[i] >> 4) * 256 + (data[i + 1] >> 4) * 16 + (data[i + 2] >> 4));
          return seen.size;
        }),
      );
      expect(Math.min(...colours)).toBeGreaterThan(12);
      await press(thumb(page, "e"), size);
      await expect(page.locator("#s-body .cap")).toHaveText("From the east");
      await press(page.locator("#s-body .go3"), size);
      await inView(page);
      await pressed(page.locator("#tour [data-side=e]"));
      await page.keyboard.press("Escape");
      await expect(page.locator("#tour")).toBeHidden();
      await expect(page.locator("#sheet")).toBeVisible();
      await page.goBack();
      await expect(page.locator("#sheet")).toBeHidden();
      await expect(page).toHaveURL("/");
    });

    test("the pictures of a home keep their shape", async ({ page }) => {
      await open(page);
      await press(cards(page).first().locator(".shot"), size);
      await allPhotos(page);
      const shown = await page.evaluate(() => {
        const box = (e: Element | null) => (e as Element).getBoundingClientRect();
        const shape = ({ width, height }: { width: number; height: number }) => width / height;
        return {
          frames: [...document.querySelectorAll("#s-body figure")].map((f) => shape(box(f))),
          // How much each photo is stretched: 1 is not at all.
          stretch: [...document.querySelectorAll<HTMLCanvasElement>("#s-body figure canvas")].map((c) => shape(box(c)) / shape(c)),
          // The floor plan is taller than the photos, so it has to shrink to fit above the caption.
          spare: box(document.querySelector("#s-body .cap")).top - box(document.querySelector("#s-body figure svg")).bottom,
        };
      });
      for (const frame of shown.frames) expect(frame).toBeCloseTo(3 / 2, 2);
      for (const stretch of shown.stretch) expect(stretch).toBeCloseTo(1, 2);
      expect(shown.spare).toBeGreaterThanOrEqual(0);
    });

    test("a long home is seen from its corners, and the 3D view opens at the angle of the photo", async ({ page }) => {
      const { lat, lng } = listings.find((l) => l.id === FLAT) as (typeof listings)[number];
      await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
      await press(page.locator(`[data-home=${FLAT}] .shot`), size);
      await expect(thumbs(page).locator("span")).toHaveText(["Plan", "Living", "Bedroom", "Bath", "North", "Northeast", "South", "Southwest"]);
      await press(thumb(page, "sw"), size);
      await expect(page.locator("#s-body .cap")).toHaveText("From the southwest");
      await press(page.locator("#s-body .go3"), size);
      await inView(page);
      const bearing = await page.evaluate(() => {
        const { stage, state } = (document.querySelector("#tour") as unknown as { view: { stage: { home: { north: [number, number] } }; state: { goal: Pose } } }).view;
        return (((((Math.atan2(...stage.home.north) - state.goal.th) * 180) / Math.PI) % 360) + 360) % 360;
      });
      expect(bearing).toBeCloseTo(225, 1);
      await expect(page.locator("#tour [data-side][aria-pressed=true]")).toHaveCount(0);
      await press(page.locator("#tour [data-side=w]"), size);
      await pressed(page.locator("#tour [data-side=w]"));
    });

    test("no control covers another", async ({ page }) => {
      const clashes = () =>
        page.evaluate(() => {
          const all = [...document.querySelectorAll("#tour .bar3>*, #tour .deck>*, #tour .side>*, #tour .storeys:not([hidden]), #tour .where")]
            .map((e) => [e.className, e.getBoundingClientRect()] as const)
            .filter(([, r]) => r.width);
          const out = all.filter(([, r]) => r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5).map(([name]) => `${name} is off the screen`);
          for (const [i, [name, a]] of all.entries())
            for (const [other, b] of all.slice(i + 1))
              if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) out.push(`${name} covers ${other}`);
          return out;
        });
      await visit(page, TWO_FLOORS, size);
      expect(await clashes()).toEqual([]);
      // From a room there is a switch as well, and other buttons inside than outside.
      await standIn(page, TWO_FLOORS, "0-8", size);
      expect(await clashes()).toEqual([]);
      await press(page.locator("#tour [data-do=whole]"), size);
      await pressed(page.locator("#tour [data-do=whole]"));
      expect(await clashes()).toEqual([]);
    });
  });

test.describe("with moving pictures", () => {
  test.use({ ...onDevice(LAPTOP), contextOptions: { reducedMotion: "no-preference" } });

  /** Presses a button that opens the 3D view, and says how far its first picture is from where it comes to rest. */
  const firstPicture = (page: Page, button: string) =>
    page.evaluate(
      (at) =>
        new Promise<{ turn: number; tilt: number; distance: number }>((done) => {
          const watch = new MutationObserver(() => {
            const tour = document.querySelector("#tour.on") as unknown as { view: { state: { cur: Pose; goal: Pose } } } | null;
            if (!tour) return;
            watch.disconnect();
            const { cur, goal } = tour.view.state;
            done({ turn: Math.abs(cur.th - goal.th), tilt: Math.abs(cur.ph - goal.ph), distance: cur.r / goal.r });
          });
          watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
          (document.querySelector(at) as HTMLElement).click();
        }),
      button,
    );

  const spinning = (page: Page) => page.locator("#tour [data-do=spin]");

  test("from a card the 3D view turns by itself, in place from the start, until someone takes hold of it", async ({ page }) => {
    const { lat, lng } = listings.find((l) => l.id === FLAT) as (typeof listings)[number];
    await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
    const { turn, tilt, distance } = await firstPicture(page, `[data-home=${FLAT}] [data-tour]`);
    expect([turn, tilt, distance]).toEqual([0, 0, 1]);
    await pressed(spinning(page));
    const before = await pose(page);
    await expect.poll(async () => (await pose(page)).th - before.th).toBeGreaterThan(0.2);
    // It only turns: no closer, no higher, and around the same point.
    const { th: _, ...rest } = await pose(page);
    expect(rest).toEqual({ ...before, th: undefined });

    await page.mouse.move(640, 330);
    await page.mouse.down();
    await page.mouse.move(700, 330, { steps: 4 });
    await page.mouse.up();
    await expect(spinning(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("from a photo the 3D view starts still, at the angle of the photo", async ({ page }) => {
    const { lat, lng } = listings.find((l) => l.id === FLAT) as (typeof listings)[number];
    await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
    await page.locator(`[data-home=${FLAT}] .shot`).click();
    await thumb(page, "sw").click();
    await expect(page.locator("#s-body .cap")).toHaveText("From the southwest");
    const { turn, tilt, distance } = await firstPicture(page, "#s-body .go3");
    expect([turn, tilt, distance]).toEqual([0, 0, 1]);
    await expect(spinning(page)).toHaveAttribute("aria-pressed", "false");
  });

  for (const size of [LAPTOP, PHONE])
    test(`a home that turns by itself stays on the screen all the way round, ${named(size)}`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const id of [FLAT, THREE_FLOORS]) {
        const { lat, lng } = listings.find((l) => l.id === id) as (typeof listings)[number];
        await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
        await page.locator(`[data-home=${id}] [data-tour]`).click();
        await inView(page);
        await pressed(spinning(page));
        // The edges of the home in the picture, from 0 to 1, from 24 sides.
        const edges = await page.evaluate(() => {
          // biome-ignore lint/suspicious/noExplicitAny: the inside of the 3D view has no types
          const { stage, state } = (document.querySelector("#tour") as any).view;
          const { x, y, z, r, ph } = state.goal as Pose;
          const all = Array.from({ length: 24 }, (_, i) => {
            const th = (i * Math.PI) / 12;
            stage.cam.position.set(x + Math.sin(th) * Math.sin(ph) * r, y + Math.cos(ph) * r, z + Math.cos(th) * Math.sin(ph) * r);
            stage.cam.lookAt(x, y, z);
            stage.cam.updateMatrixWorld();
            return stage.spots() as [number, number, number, number][];
          }).flat();
          return {
            left: Math.min(...all.map((e) => e[0])),
            top: Math.min(...all.map((e) => e[1])),
            right: Math.max(...all.map((e) => e[2])),
            bottom: Math.max(...all.map((e) => e[3])),
          };
        });
        const deck = await page.locator("#tour .deck").boundingBox();
        expect(edges.left).toBeGreaterThan(0);
        expect(edges.right).toBeLessThan(1);
        expect(edges.top).toBeGreaterThan(0);
        expect(edges.bottom * size.height).toBeLessThan(deck?.y ?? 0);
      }
    });
});

test.describe("photos of the rooms", () => {
  test.use(onDevice(LAPTOP));

  /** What the 3D view shows, but for the tip, which goes away by itself, and the switch, which is there only after a photo of a room. */
  const view = async (page: Page) => {
    await page.mouse.move(700, 60);
    return page.locator("#tour canvas").screenshot({ style: ".tip, .where, .names { display: none !important; }" });
  };
  /** The names in the picture, by where they are: the browser draws the letters of one that has moved a little differently. */
  const names = (page: Page) => page.locator("#tour .names > *").evaluateAll((all) => all.map((e) => [e.textContent, e.className, (e as HTMLElement).style.transform]));

  test("each says which room it shows, and from outside the home looks the same as ever", async ({ page }) => {
    // First as it looks before any photo was taken.
    await visit(page, TWO_FLOORS, LAPTOP);
    await page.locator("#tour [data-side=s]").click();
    let before = await view(page);
    await expect
      .poll(
        async () => {
          const last = before;
          before = await view(page);
          return before.equals(last);
        },
        { intervals: [1000], timeout: 40_000 },
      )
      .toBe(true);
    const named = await names(page);
    const { goal, walls } = await page.evaluate(() => {
      const { stage, state } = (document.querySelector("#tour") as unknown as { view: { stage: { mode: string }; state: { goal: Pose } } }).view;
      return { goal: { ...state.goal }, walls: stage.mode };
    });

    await page.locator("#tour [data-do=details]").click();
    await allPhotos(page);
    const rooms = [
      ["Living", "Living room"],
      ["Bedroom 1", "Bedroom 1"],
      ["Bedroom 2", "Bedroom 2"],
      ["Bedroom 3", "Bedroom 3"],
      ["Tatami", "Tatami room"],
      ["Bath", "Bathroom"],
    ];
    await expect(thumbs(page).locator("span")).toHaveText(["Plan", ...rooms.map(([short]) => short), "North", "East", "South", "West", "All"]);
    for (const [i, [, name]] of rooms.entries()) {
      await thumbs(page)
        .nth(i + 1)
        .click();
      await expect(page.locator("#s-body .cap")).toHaveText(name);
      await expect(page.getByRole("figure", { name, exact: true }).locator("canvas")).toBeInViewport({ ratio: 0.9 });
    }

    await page.locator("#s-body .go3").click();
    await inView(page);
    await pressed(page.locator("#tour [data-do=room]"));
    await page.locator("#tour [data-side=s]").click();
    await pressed(page.locator("#tour [data-side=s]"));
    // The walls come down with the first picture on the way out.
    await expect.poll(async () => (await camera(page)).walls).toBe(walls);
    const now = await page.evaluate(() => ({ goal: { ...(document.querySelector("#tour") as unknown as { view: { state: { goal: Pose } } }).view.state.goal } }));
    for (const [k, v] of Object.entries(goal)) expect(now.goal[k as keyof Pose], k).toBeCloseTo(v, 4);
    // A test's build stops at the picture drawn while it moves, and the way out ends with one drawn as in a room. The next move draws as ever.
    await page.locator("#tour [data-side=s]").click();
    await expect.poll(async () => (await view(page)).equals(before), { intervals: [1000], timeout: 40_000 }).toBe(true);
    expect(await names(page)).toEqual(named);
  });
});

test.describe("standing in a room", () => {
  test.use(onDevice(LAPTOP));
  /** Its bedroom on the third floor. */
  const BEDROOM = "2-6";
  const inside = (page: Page) => expect(page.locator("#tour")).toHaveClass(/\bin\b/);
  const outside = (page: Page) => expect(page.locator("#tour")).not.toHaveClass(/\bin\b/);

  test("the 3D view starts with the picture of the photo", async ({ page }) => {
    await open(page, `/search?home=${THREE_FLOORS}`);
    await allPhotos(page);
    await thumb(page, BEDROOM).click();
    await page.locator("#s-body .go3").click();
    await inView(page);
    await expect(page.locator("#tour [data-do=room]")).toHaveText("Bedroom 1");
    await pressed(page.locator("#tour [data-floor='2']"));
    expect(await camera(page)).toMatchObject({ floors: [false, false, true], walls: "full" });
    // How far each photo of the home is from what is on the screen, whose middle has the height of the photo.
    const far = await page.evaluate(() => {
      type View = { open: string; albums: Map<string, { k: string; canvas: HTMLCanvasElement }[]>; stage: { draw(): void } };
      const { view } = document.querySelector("#tour") as unknown as { view: View };
      const [w, h] = [60, 40];
      const colours = (picture: HTMLCanvasElement) => {
        const x = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d") as CanvasRenderingContext2D;
        const wide = picture.height * 1.5;
        x.fillStyle = "#efe9df";
        x.fillRect(0, 0, w, h);
        x.drawImage(picture, (picture.width - wide) / 2, 0, wide, picture.height, 0, 0, w, h);
        return x.getImageData(0, 0, w, h).data;
      };
      view.stage.draw();
      const now = colours(document.querySelector("#tour canvas") as HTMLCanvasElement);
      return (view.albums.get(view.open) ?? []).map(({ k, canvas }) => {
        const photo = colours(canvas);
        return { k, by: now.reduce((sum, v, i) => sum + Math.abs(v - photo[i]), 0) / now.length };
      });
    });
    far.sort((a, b) => a.by - b.by);
    expect(far[0].k).toBe(BEDROOM);
    expect(far[0].by).toBeLessThan(8);
    expect(far[1].by).toBeGreaterThan(far[0].by * 2);
  });

  test("what is dragged stays under the pointer, and the lens zooms on the spot", async ({ page }) => {
    await standIn(page, TWO_FLOORS, "0-8", LAPTOP);
    const start = await camera(page);
    /** The direction of what is at a point of the screen. */
    const behind = (x: number, y: number) =>
      page.evaluate(
        ([x, y]) => {
          type Vector = {
            set(x: number, y: number, z: number): Vector;
            unproject(c: unknown): Vector;
            sub(v: Vector): Vector;
            normalize(): Vector;
            clone(): Vector;
            toArray(): number[];
          };
          const { cam } = (document.querySelector("#tour") as unknown as { view: { stage: { cam: { position: Vector } } } }).view.stage;
          return cam.position
            .clone()
            .set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5)
            .unproject(cam)
            .sub(cam.position)
            .normalize()
            .toArray();
        },
        [x, y],
      );
    const apart = (a: number[], b: number[]) => (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;
    const [x, y] = [LAPTOP.width / 2, LAPTOP.height / 2];
    // The first few pixels only tell a drag from a click.
    const held = await behind(x + 4, y);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 4, y);
    await page.mouse.move(x + 90, y + 20);
    await page.mouse.move(x + 180, y + 40);
    await expect.poll(async () => apart(held, await behind(x + 180, y + 40))).toBeLessThan(3);
    await expect.poll(async () => apart(held, await behind(x, y))).toBeGreaterThan(8);
    await page.mouse.up();

    await page.keyboard.press("+");
    await expect.poll(async () => (await camera(page)).lens).toBeLessThan(start.lens - 5);
    // The first press goes back to the whole lens, not out of the room.
    await page.keyboard.press("-");
    await expect.poll(async () => (await camera(page)).lens).toBeCloseTo(start.lens, 1);
    await inside(page);
    const now = await camera(page);
    for (const q of ["x", "y", "z"] as const) expect(now[q]).toBeCloseTo(start[q], 1);
  });

  test("zooming out, a side, a floor and the start view lead out, and the switch leads back", async ({ page }) => {
    await standIn(page, THREE_FLOORS, BEDROOM, LAPTOP);
    const [start, looking] = [await camera(page), await pose(page)];
    const all = page.locator("#tour [data-floor=null]");
    const ways: [string, () => Promise<unknown>, Locator?][] = [
      ["the switch", () => page.locator("#tour [data-do=whole]").click()],
      ["minus", () => page.keyboard.press("-")],
      [
        "the wheel",
        async () => {
          await page.mouse.move(LAPTOP.width / 2, LAPTOP.height / 2);
          await page.mouse.wheel(0, 700);
        },
      ],
      ["a side", () => page.locator("#tour [data-side=w]").click(), page.locator("#tour [data-side=w]")],
      ["the start view", () => page.locator("#tour [data-do=home]").click()],
      ["one floor", () => page.locator("#tour [data-floor='0']").click(), page.locator("#tour [data-floor='0']")],
    ];
    for (const [name, leave, marked = all] of ways) {
      await leave();
      await outside(page);
      await pressed(marked);
      await expect.poll(() => camera(page), name).toMatchObject({ floors: name === "one floor" ? [true, false, false] : [true, true, true], walls: "cut" });
      expect((await camera(page)).lens, name).toBeCloseTo(30, 1);
      const { r, fit } = await pose(page);
      expect(r / fit, name).toBeCloseTo(1, 1);
      await expect(page.locator(".names button:not(.off)").first()).toBeVisible();

      await page.locator("#tour [data-do=room]").click();
      await inside(page);
      await expect(page.locator(".names button:not(.off)")).toHaveCount(0);
      await expect.poll(async () => (await camera(page)).y, name).toBeCloseTo(start.y, 2);
      expect(await camera(page), name).toMatchObject({ floors: [false, false, true], walls: "full" });
      const again = await pose(page);
      expect(Math.cos(again.th - looking.th), name).toBeCloseTo(1, 5);
      expect(again.ph, name).toBeCloseTo(looking.ph, 5);
    }
    // Closed inside, a photo from outside opens outside.
    await page.keyboard.press("Escape");
    await thumb(page, "n").click();
    await page.locator("#s-body .go3").click();
    await inView(page);
    await pressed(page.locator("#tour [data-side=n]"));
    await outside(page);
    await expect(page.locator("#tour .where")).toBeHidden();
  });

  test("the arrow beside its name lists the other rooms, and each opens where its photo was taken", async ({ page }) => {
    await standIn(page, THREE_FLOORS, BEDROOM, LAPTOP);
    const [name, arrow, menu] = [page.locator("#tour [data-do=room]"), page.locator("#tour [data-do=rooms]"), page.locator("#tour .rooms")];
    await arrow.click();
    await expect(menu.getByRole("menuitemradio")).toHaveText(["Living room2F", "Bedroom 13F", "Bedroom 21F", "Bedroom 33F", "Bathroom3F"]);
    await expect(menu.getByRole("menuitemradio", { checked: true })).toHaveText("Bedroom 13F");
    await menu.getByText("Living room").click();
    await expect(menu).toBeHidden();
    await expect(name).toHaveText("Living room");
    await inside(page);
    await pressed(page.locator("#tour [data-floor='1']"));
    await expect.poll(() => camera(page)).toMatchObject({ floors: [false, true, false], walls: "full" });
    // Exactly where the search for its photo put the camera.
    const apart = () =>
      page.evaluate(() => {
        type Point = [number, number, number];
        type View = {
          open: string;
          albums: Map<string, { k: string; spot?: { from: Point } }[]>;
          stage: { cam: { position: { toArray(): Point } }; lift: number[]; shift: [number, number][] };
        };
        const { open, albums, stage } = (document.querySelector("#tour") as unknown as { view: View }).view;
        const from = albums.get(open)?.find(({ k }) => k === "1-0")?.spot?.from;
        if (!from) return 99;
        const [X, Z] = stage.shift[1];
        const eye = stage.cam.position.toArray();
        return Math.hypot(eye[0] - from[0] - X, eye[1] - from[1] - stage.lift[1], eye[2] - from[2] - Z);
      });
    await expect.poll(apart).toBeLessThan(0.02);

    // With the keys: the name opens the list too, the arrows go through it, and Escape closes nothing else.
    const { th } = await pose(page);
    await name.focus();
    await page.keyboard.press("Enter");
    await expect(menu.getByText("Living room")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    expect((await pose(page)).th).toBe(th);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(arrow).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("End");
    await page.keyboard.press("Enter");
    await expect(name).toHaveText("Bathroom");
    await inside(page);

    // From outside the name leads straight back, and the arrow to any other room.
    await page.locator("#tour [data-do=whole]").click();
    await outside(page);
    await name.click();
    await inside(page);
    await expect(menu).toBeHidden();
    await page.locator("#tour [data-do=whole]").click();
    await arrow.click();
    await menu.getByText("Bedroom 2").click();
    await inside(page);
    await pressed(page.locator("#tour [data-floor='0']"));
  });

  test("colours and shadows stay the same when someone starts and stops looking around", async ({ page }) => {
    // A bath full of water, and shadows of the walls on the tiles.
    await standIn(page, TWO_FLOORS, "0-4", LAPTOP);
    const changed = () =>
      page.evaluate(() => {
        type Drawn = { draw(): void; present(k: number): void; n: number };
        const { stage } = (document.querySelector("#tour") as unknown as { view: { stage: Drawn } }).view;
        const canvas = document.querySelector("#tour canvas") as HTMLCanvasElement;
        const patches = () => {
          const x = Object.assign(document.createElement("canvas"), { width: 48, height: 27 }).getContext("2d") as CanvasRenderingContext2D;
          x.imageSmoothingQuality = "high";
          x.drawImage(canvas, 0, 0, 48, 27);
          return x.getImageData(0, 0, 48, 27).data;
        };
        if (stage.n < 2) return 1;
        stage.present(1);
        const still = patches();
        stage.draw();
        const moving = patches();
        let n = 0;
        for (let i = 0; i < still.length; i += 4) if ([0, 1, 2].some((q) => Math.abs(still[i + q] - moving[i + q]) > 8)) n++;
        return n / (still.length / 4);
      });
    await expect.poll(changed, { timeout: 40_000 }).toBeLessThan(0.02);
  });

  test("graphics that are lost while it opens come back in the room", async ({ page }) => {
    await standIn(page, TWO_FLOORS, "0-8", LAPTOP);
    await page.keyboard.press("Escape");
    await page.evaluate(async (id) => {
      type View = { show(id: string, from: object): void; albums: Map<string, unknown>; stage: { r: { getContext(): WebGL2RenderingContext } } };
      const { view } = document.querySelector("#tour") as unknown as { view: View };
      const graphics = view.stage.r.getContext().getExtension("WEBGL_lose_context") as WEBGL_lose_context;
      view.albums.clear();
      view.show(id, { room: "1-6", rooms: [{ k: "1-6", name: "Bedroom 1", short: "Bedroom 1" }] });
      graphics.loseContext();
      await new Promise((r) => setTimeout(r, 300));
      graphics.restoreContext();
    }, TWO_FLOORS);
    await inView(page);
    await inside(page);
    expect(await camera(page)).toMatchObject({ floors: [false, true], walls: "full" });
  });

  test.describe("with moving pictures", () => {
    test.use({ contextOptions: { reducedMotion: "no-preference" } });
    test("someone may change their mind on the way", async ({ page }) => {
      await standIn(page, TWO_FLOORS, "0-8", LAPTOP);
      const start = await camera(page);
      await page.locator("#tour [data-do=whole]").click();
      await expect.poll(async () => (await camera(page)).y).toBeGreaterThan(start.y + 1);
      await page.locator("#tour [data-do=room]").click();
      await expect.poll(async () => (await camera(page)).y).toBeCloseTo(start.y, 2);
      await expect.poll(() => camera(page)).toMatchObject({ floors: [true, false], walls: "full" });
      await page.locator("#tour [data-do=whole]").click();
      await expect.poll(async () => (await camera(page)).y).toBeGreaterThan(start.y + 1);
      await page.locator("#tour [data-side=e]").click();
      await expect.poll(async () => (await camera(page)).lens).toBeCloseTo(30, 1);
      await expect.poll(() => camera(page)).toMatchObject({ floors: [true, true], walls: "cut" });
      const { r, fit } = await pose(page);
      expect(r / fit).toBeCloseTo(1, 1);
      await pressed(page.locator("#tour [data-side=e]"));
    });
  });
});

test.describe("on the smallest phone", () => {
  const small = { width: 320, height: 600, touch: true };
  test.use(withScreen(small));

  test("the names under the pictures have room, and their row scrolls without the page", async ({ page }) => {
    const { lat, lng } = listings.find((l) => l.id === FLAT) as (typeof listings)[number];
    await open(page, searchFor({ near: { lat, lng, km: 0.05 } }));
    await press(page.locator(`[data-home=${FLAT}] .shot`), small);
    await press(thumb(page, "sw"), small);
    await expect(page.locator("#s-body .cap")).toHaveText("From the southwest");
    // Where the words themselves begin and end, which can be wider than the picture above them.
    const [names, controls] = await page.evaluate(() =>
      ["#s-body .thumbs span", "#s-body .cap, #s-body .go3"].map((row) =>
        [...document.querySelectorAll(row)].map((e) => {
          const words = document.createRange();
          words.selectNodeContents(e);
          const { left, right } = (e.matches("span:not(.cap)") ? words : e).getBoundingClientRect();
          return { left, right };
        }),
      ),
    );
    for (const row of [names, controls]) {
      expect(row.length).toBeGreaterThan(1);
      for (const [i, { left }] of row.slice(1).entries()) expect(left).toBeGreaterThan(row[i].right + 3);
      // The picture that was picked is the last one, and the row has moved to it.
      expect(row.at(-1)?.right).toBeLessThan(small.width);
    }
    expect(controls[0].left).toBeGreaterThan(0);
    expect(await page.locator("#s-body .thumbs").evaluate((row) => row.scrollWidth - row.clientWidth)).toBeGreaterThan(100);
    expect(await page.locator("#sheet .scroll").evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth)).toBeLessThanOrEqual(0);
    await noSidewaysScroll(page);
  });
});

test.describe("with a mouse and keys", () => {
  test.use(onDevice({ width: 1280, height: 720 }));
  const laptop = { width: 1280, height: 720 };

  test("drag, wheel, right-drag and double click", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const [x, y] = [640, 330];
    let was = await pose(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 160, y + 40, { steps: 6 });
    await page.mouse.up();
    let now = await pose(page);
    expect(Math.abs(now.th - was.th)).toBeGreaterThan(0.3);
    expect(Math.abs(now.ph - was.ph)).toBeGreaterThan(0.05);
    was = await pose(page);
    await page.mouse.wheel(0, -500);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.75);
    was = await pose(page);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(x + 100, y, { steps: 4 });
    await page.mouse.up({ button: "right" });
    now = await pose(page);
    expect(Math.hypot(now.x - was.x, now.z - was.z)).toBeGreaterThan(0.2);
    expect(now.th).toBeCloseTo(was.th, 5);
    await page.keyboard.press("0");
    await page.waitForTimeout(1500);
    was = await pose(page);
    await page.mouse.dblclick(x + 80, y + 40);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.7);
  });

  test("the names of rooms: wheel, drag and click go through them", async ({ page }) => {
    await visit(page, FLAT, laptop);
    let was = await pose(page);
    await page.mouse.move(...(await nameInView(page)));
    await page.mouse.wheel(0, -300);
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.8);
    await page.keyboard.press("0");
    await page.waitForTimeout(1500);
    const [x, y] = await nameInView(page);
    was = await pose(page);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 120, y, { steps: 5 });
    await page.waitForTimeout(700);
    const held = await pose(page);
    expect(held.th).not.toBe(was.th);
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect((await pose(page)).th).toBeCloseTo(held.th, 2);
    await page.keyboard.press("0");
    await page.waitForTimeout(1800);
    was = await pose(page);
    await page.mouse.click(...(await nameInView(page, 1)));
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.8);
    expect(
      await page.locator(".names button").evaluateAll((all) => (all as HTMLButtonElement[]).every((b) => (b.classList.contains("off") ? b.tabIndex < 0 : b.tabIndex === 0))),
    ).toBe(true);
  });

  test("every key does its work, and zooming stops at its limits", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const keys: [string, (was: Pose, now: Pose) => boolean][] = [
      ["ArrowLeft", (a, b) => a.th !== b.th],
      ["ArrowUp", (a, b) => a.ph !== b.ph],
      ["+", (a, b) => b.r < a.r],
      ["-", (a, b) => b.r > a.r],
      ["Shift+ArrowRight", (a, b) => a.x !== b.x || a.z !== b.z],
      ["e", (a, b) => a.th !== b.th],
      ["t", (_, b) => b.ph < 0.05],
    ];
    for (const [key, works] of keys) {
      const was = await pose(page);
      await page.keyboard.press(key);
      await expect.poll(async () => works(was, await pose(page)), `key ${key}`).toBe(true);
    }
    for (let i = 0; i < 12; i++) await page.keyboard.press("+");
    await expect(page.locator("[data-do=in]")).toHaveAttribute("aria-disabled", "true");
    for (let i = 0; i < 22; i++) await page.keyboard.press("-");
    await expect(page.locator("[data-do=out]")).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("?");
    await expect(page.locator(".help")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".help")).toBeHidden();
    await expect(page.locator("#tour .deck")).toBeVisible();
  });

  test("floors keep the angle", async ({ page }) => {
    await visit(page, THREE_FLOORS, laptop);
    await page.mouse.move(640, 300);
    await page.mouse.down();
    await page.mouse.move(760, 300, { steps: 4 });
    await page.waitForTimeout(120);
    await page.mouse.up();
    await page.waitForTimeout(300);
    const was = await pose(page);
    await page.locator("[data-floor='1']").click();
    await pressed(page.locator("[data-floor='1']"));
    await expect.poll(async () => Math.abs((await pose(page)).th - was.th)).toBeLessThan(0.01);
    await page.keyboard.press("a");
    await pressed(page.locator("[data-floor=null]"));
    expect(Math.abs((await pose(page)).r / was.r - 1)).toBeLessThan(0.02);
  });

  test("Back right after closing 3D closes the details below it", async ({ page }) => {
    await open(page);
    await cards(page).first().locator(".yen").click();
    await page.locator("#s-body .go3").click({ timeout: 40_000 });
    await inView(page);
    await page.evaluate(() => {
      document.querySelector<HTMLElement>("#tour [data-do=close]")?.click();
      history.back();
    });
    await expect(page.locator("#tour")).toBeHidden();
    await expect(page.locator("#sheet")).toBeHidden();
    await expect(page).toHaveURL("/");
  });

  test("graphics that are lost come back, with the same view", async ({ page }) => {
    await visit(page, FLAT, laptop);
    const was = await pose(page);
    const graphics = await page.evaluateHandle(() => {
      const { stage } = (document.querySelector("#tour") as unknown as { view: { stage: { r: { getContext(): WebGL2RenderingContext } } } }).view;
      return stage.r.getContext().getExtension("WEBGL_lose_context") as WEBGL_lose_context;
    });
    await graphics.evaluate((g) => g.loseContext());
    await expect(page.locator("#tour .wait")).toContainText("Reloading");
    await graphics.evaluate((g) => g.restoreContext());
    await inView(page);
    expect((await pose(page)).r).toBeCloseTo(was.r, 1);
  });
});

test.describe("with fingers", () => {
  test.use(onDevice(PHONE));

  test("swipe, pinch and two fingers", async ({ page }) => {
    await visit(page, TWO_FLOORS, PHONE);
    const cdp = await page.context().newCDPSession(page);
    const [x, y] = [195, 380];
    // Few, because each waits until the last one is drawn.
    const steps = [0, 2, 5, 7];
    let was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [[x + i * 15, y]]),
    );
    await expect.poll(async () => Math.abs((await pose(page)).th - was.th)).toBeGreaterThan(0.2);
    was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [
        [x - 40 - i * 8, y],
        [x + 40 + i * 8, y],
      ]),
    );
    await expect.poll(async () => (await pose(page)).r).toBeLessThan(was.r * 0.7);
    was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [
        [x - 40, y + i * 10],
        [x + 40, y + i * 10],
      ]),
    );
    await expect
      .poll(async () => {
        const now = await pose(page);
        return Math.hypot(now.x - was.x, now.z - was.z);
      })
      .toBeGreaterThan(0.2);
    // Pinching a control must not zoom the page itself.
    const box = await page.locator("#tour [data-side=e]").boundingBox();
    if (!box) throw new Error("no button");
    await fingers(
      cdp,
      steps.map((i) => [
        [box.x - i * 9, box.y + 10],
        [box.x + 30 + i * 9, box.y + 10],
      ]),
    );
    expect(await page.evaluate(() => visualViewport?.scale)).toBeCloseTo(1, 1);
  });

  test("in a room a swipe looks around, and pinching leads out", async ({ page }) => {
    await standIn(page, TWO_FLOORS, "0-8", PHONE);
    await expect(page.locator("#tour .sides")).toBeHidden();
    const cdp = await page.context().newCDPSession(page);
    const [x, y] = [195, 380];
    const steps = [0, 2, 5, 7];
    const was = await pose(page);
    await fingers(
      cdp,
      steps.map((i) => [[x + i * 15, y]]),
    );
    // The picture goes with the finger, so the camera turns to the left.
    await expect.poll(async () => (await pose(page)).th - was.th).toBeGreaterThan(0.1);
    await page.locator(".deck [data-do=help]").tap();
    await expect(page.locator(".help h3:visible")).toHaveText(["In a room"]);
    await page.locator(".help .shut").tap();
    await fingers(
      cdp,
      steps.map((i) => [
        [x - 110 + i * 11, y],
        [x + 110 - i * 11, y],
      ]),
    );
    await pressed(page.locator("#tour [data-do=whole]"));
    await expect(page.locator("#tour .sides")).toBeVisible();
  });

  test("help speaks of touch, and the start view restores floors and walls", async ({ page }) => {
    await visit(page, TWO_FLOORS, PHONE);
    await page.locator(".deck [data-do=help]").tap();
    await expect(page.locator(".help h3:visible")).toHaveText(["Touch", "Walls"]);
    await page.locator(".help .shut").tap();
    await expect(page.locator(".help")).toBeHidden();
    await page.locator("[data-floor='1']").tap();
    await page.locator("[data-walls=low]").tap();
    await page.locator("[data-do=home]").tap();
    for (const at of ["[data-floor=null]", "[data-walls=cut]", "[data-side=s]"]) await pressed(page.locator(`#tour ${at}`));
  });
});

test.describe("in Japanese", () => {
  test.use(onDevice(LAPTOP));
  test("the rooms, the controls and the help are too", async ({ page }) => {
    await open(page, "/ja");
    await cards(page).first().locator("[data-tour]").click();
    await inView(page);
    await expect(page.locator("#tour .names")).toContainText("洋室");
    await page.locator(".deck [data-do=help]").click();
    await expect(page.locator(".help h3:visible").first()).toHaveText("マウス");
    expect(await leftoverEnglish(page)).toEqual([]);

    await standIn(page, FLAT, "0-6", LAPTOP, "/ja");
    await expect(page.locator("#tour .where")).toContainText("家全体");
    await page.locator("#tour [data-do=rooms]").click();
    await expect(page.locator("#tour .rooms button").first()).toHaveText("リビングダイニング");
    expect(await leftoverEnglish(page)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(page.locator("#tour .tip")).toHaveText("ドラッグで見回せます。");
    await page.locator(".deck [data-do=help]").click();
    await expect(page.locator(".help h3:visible").first()).toHaveText("部屋の中");
    expect(await leftoverEnglish(page)).toEqual([]);
  });
});

test.describe("when it can't load", () => {
  test.use({ ...onDevice(LAPTOP), allowErrors: /ERR_FAILED/ });

  test("a failed download says so, and the next try works", async ({ page }) => {
    await open(page);
    await page.route("**/view3d*.js", (route) => route.abort());
    const button = cards(page).first().locator("[data-tour]");
    await button.click();
    await expect(page.locator("#toast")).toContainText("didn't load");
    await page.unroute("**/view3d*.js");
    await button.click();
    await inView(page);
  });

  test("a late 3D view does not open over something else", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/view3d*.js", async (route) => {
      await held;
      await route.continue();
    });
    await open(page);
    await cards(page).first().locator("[data-tour]").click();
    await expect(page.locator("[data-tour][aria-busy=true]")).toHaveCount(1);
    await cards(page).nth(1).locator(".yen").click();
    release();
    await expect.poll(() => photos(page).count(), { timeout: 40_000 }).toBeGreaterThan(0);
    await expect(page.locator("#sheet")).toBeVisible();
    await expect(page.locator("#tour")).toBeHidden();
  });

  test("a light runs over the photos until they are drawn, and stops if none are coming", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    let release = () => {};
    const held = new Promise<void>((done) => {
      release = done;
    });
    await page.route("**/view3d*.js", async (route) => {
      await held;
      await route.abort();
    });
    await open(page, `/search?home=${TWO_FLOORS}`);
    const lights = () => page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === "soon").length);
    // On each photo and its small picture. The plan needs none, as it is there from the start.
    await thumbs(page).first().waitFor();
    const all = (await thumbs(page).count()) - 1;
    await expect.poll(lights).toBe(2 * all);
    release();
    await expect.poll(lights).toBe(0);
    await expect(page.locator("#s-body .soon")).toHaveCount(2 * all);

    // The next home tries again, and each photo takes the place of its light.
    await page.unroute("**/view3d*.js");
    await page.keyboard.press("Escape");
    await cards(page).first().locator(".yen").click();
    await allPhotos(page);
    await expect(page.locator("#s-body .soon")).toHaveCount(0);
    await expect.poll(lights).toBe(0);
  });

  test("without 3D graphics the plan stands alone", async ({ page }) => {
    await page.addInitScript(() => Reflect.deleteProperty(window, "WebGL2RenderingContext"));
    await open(page);
    await cards(page).first().locator(".yen").click();
    await expect(page.locator("#s-body figure")).toHaveCount(1);
    await expect(page.locator("#s-body .go3")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(cards(page).first().locator("[data-view]")).toBeVisible();
    await expect(page.locator("[data-tour]")).toHaveCount(0);
  });
});
