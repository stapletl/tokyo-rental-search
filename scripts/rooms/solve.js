// Works out the furniture of every home ahead of time and writes data/rooms.json.
//   npm run solve-rooms                 every home, a few minutes
//   npm run solve-rooms -- 1K#0,1R#3    only the homes that use these templates
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { templateNamed } from "../../src/domain/plans/plan.ts";
import { assignTemplates } from "./assign.js";
import { packRoom } from "./settle.js";

const FILE = new URL("../../data/rooms.json", import.meta.url);
const listings = JSON.parse(readFileSync(new URL("../../data/listings.json", import.meta.url), "utf8"));
const names = assignTemplates(listings);

if (isMainThread) {
  const only = process.argv[2]?.split(",");
  const old = only && existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
  const todo = listings.filter((home) => !only || !old[home.id] || only.includes(names.get(home.id))).map((home) => home.id);
  const started = Date.now();
  const count = Math.max(1, Math.min(availableParallelism() - 1, todo.length));
  const parts = await Promise.all(
    Array.from(
      { length: count },
      (_, n) =>
        new Promise((resolve, reject) => {
          new Worker(new URL(import.meta.url), { workerData: todo.filter((_, i) => i % count === n) }).on("message", resolve).on("error", reject);
        }),
    ),
  );
  const solved = Object.assign({}, old, ...parts.map((p) => p.rooms));
  const text = JSON.stringify(Object.fromEntries(listings.map((home) => [home.id, solved[home.id]])));
  writeFileSync(FILE, `${text.replaceAll('],"', '],\n"')}\n`);
  console.log(`${todo.length} homes in ${Math.round((Date.now() - started) / 1000)} seconds, ${text.length >> 10} KB`);
  // A few small rooms have no arrangement that passes every check. They keep the template's own; check.js measures how they turned out.
  const stuck = Object.groupBy(
    parts.flatMap((p) => p.stuck),
    (s) => s.room,
  );
  for (const [room, homes] of Object.entries(stuck).sort()) console.log(`no good arrangement for ${room}: ${homes.length} homes, such as ${homes[0].id}`);
} else {
  const mine = new Set(workerData);
  const rooms = {};
  const stuck = [];
  for (const home of listings) {
    if (!mine.has(home.id)) continue;
    const name = names.get(home.id);
    rooms[home.id] = [name, ...packRoom(home, templateNamed(name), (room, kind) => stuck.push({ id: home.id, room: `${name} room ${room} (${kind})` }))];
  }
  parentPort.postMessage({ rooms, stuck });
}
