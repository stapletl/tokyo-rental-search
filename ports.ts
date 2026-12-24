import { createHash } from "node:crypto";
import { statSync } from "node:fs";

/** In a git worktree `.git` is a file. In the main copy of the code it is a folder. */
const folder = import.meta.dirname;
const worktree = statSync(`${folder}/.git`, { throwIfNoEntry: false })?.isFile();
/** Worked out from the folder's path, so that a worktree keeps its ports and two of them hardly ever share any. */
const first = 20_000 + 3 * (createHash("sha256").update(folder).digest().readUInt32BE() % 3000);

/** Every copy of the code has ports of its own, so that many can run and be tested side by side. */
export const PORTS = worktree ? { dev: first, test: first + 1, fakeModel: first + 2 } : { dev: 8787, test: 8126, fakeModel: 8127 };
