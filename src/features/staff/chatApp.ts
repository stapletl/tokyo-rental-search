// The chat app in the picture: who is signed in, what its window shows, how far each chat has come, and what its search finds.
import type { Team } from "~/domain/agency/index.ts";
import type { StaffWords } from "~/i18n/en/staff.ts";
import { ACCOUNTS, PROJECTS, SCENES, type SceneId, scenesOf, type Turn, type View } from "./scenes.ts";

interface Progress {
  /** How many messages were sent. The first is there from the start. */
  sent: number;
  /** The answer to what the AI asks for at the end of the chat. */
  allowed?: boolean;
  /** How often the chat was started again. */
  again?: number;
}
export interface ChatApp {
  account: Team;
  /** What was opened one after the other, for the arrows at the top, and which of them is shown. */
  views: readonly View[];
  at: number;
  /** By account and chat, because everyone has their own. */
  chats: Readonly<Record<string, Progress>>;
}
export type Action =
  | { type: "open"; view: View }
  /** A link led to this chat, so it takes the place of the first one. */
  | { type: "land"; id: SceneId }
  | { type: "go"; by: -1 | 1 }
  | { type: "switch"; account: Team }
  | { type: "send"; id: SceneId; turns: number }
  | { type: "answer"; id: SceneId; allowed: boolean }
  | { type: "restart"; id: SceneId };

export const START: ChatApp = { account: ACCOUNTS[0], views: [{ kind: "chat", id: scenesOf(ACCOUNTS[0])[0] }], at: 0, chats: {} };

/** The chat that an address names, as in /staff#client. */
export const chatIn = (hash: string) => scenesOf(START.account).find((id) => `#${id}` === hash);

export const viewOf = ({ views, at }: ChatApp) => views[at];
export const progressOf = ({ account, chats }: ChatApp, id: SceneId): Progress => chats[`${account} ${id}`] ?? { sent: 1 };
const sameView = (a: View, b: View) => a.kind === b.kind && ("id" in a ? a.id : "") === ("id" in b ? b.id : "");
/** The project that a view belongs to, if it is one. */
export const projectOf = (view: View): Team | undefined => (view.kind === "chat" ? SCENES[view.id].team : view.kind === "project" ? view.id : undefined);

export function chatApp(app: ChatApp, action: Action): ChatApp {
  const progress = (id: SceneId, change: Partial<Progress>) => ({ ...app, chats: { ...app.chats, [`${app.account} ${id}`]: { ...progressOf(app, id), ...change } } });
  switch (action.type) {
    case "open":
      return sameView(viewOf(app), action.view) ? app : { ...app, views: [...app.views.slice(0, app.at + 1), action.view], at: app.at + 1 };
    case "land":
      return { ...app, views: [{ kind: "chat", id: action.id }], at: 0 };
    case "go":
      return app.views[app.at + action.by] ? { ...app, at: app.at + action.by } : app;
    case "switch": {
      const { account } = action;
      if (account === app.account) return app;
      // What was open stays open if this account has it too. The way there was someone else's.
      const project = projectOf(viewOf(app));
      const view: View = !project || PROJECTS[account].includes(project) ? viewOf(app) : { kind: "chat", id: scenesOf(account)[0] };
      return { ...app, account, views: [view], at: 0 };
    }
    case "send":
      return progress(action.id, { sent: Math.min(action.turns, progressOf(app, action.id).sent + 1) });
    case "answer":
      return progress(action.id, { allowed: action.allowed });
    case "restart":
      return progress(action.id, { sent: 1, allowed: undefined, again: (progressOf(app, action.id).again ?? 0) + 1 });
  }
}

export interface Hit {
  view: View;
  title: string;
  /** Where in the chat it was found, or the project of the chat. */
  note: string;
}

const plain = (text: string) => text.normalize("NFKC").toLowerCase();
const linesOf = ({ ask, brief, say, shows, draft, mail }: Turn) => [
  ask,
  ...(brief ? [brief.said ?? ""] : []),
  say,
  ...(Array.isArray(shows) ? shows.map(({ title, note }) => [title, note].filter(Boolean).join(": ")) : []),
  ...(draft ? [draft.text] : []),
  ...(mail ? [mail.subject, ...(mail.guides ?? []).map(({ title }) => title), ...(mail.homes ?? [])] : []),
];
/** The words around the place, so that they fit into one row. It starts with a whole word where there are spaces. */
function around(line: string, word: string) {
  const place = plain(line).indexOf(word);
  if (place <= 14) return line;
  const space = line.slice(0, place).indexOf(" ", place - 14);
  return `…${line.slice(space < 0 ? place - 10 : space + 1)}`;
}

/** What someone finds: their own projects and chats, by name or by what was said so far. Without a request, all of them. */
export function search({ scenes, teams }: StaffWords, app: ChatApp, request: string): Hit[] {
  const wanted = plain(request).split(/\s+/).filter(Boolean);
  const has = (texts: string[]) => wanted.every((word) => texts.some((text) => plain(text).includes(word)));
  const projects = PROJECTS[app.account]
    .filter((id) => has([teams[id].name, teams[id].about]))
    .map((id): Hit => ({ view: { kind: "project", id }, title: teams[id].name, note: teams[id].about }));
  const mine = scenesOf(app.account);
  const chats = scenes(app.account).flatMap(({ id, name, turns }): Hit[] => {
    const lines = turns.slice(0, progressOf(app, id).sent).flatMap(linesOf);
    const project = teams[SCENES[id].team].name;
    if (!mine.includes(id) || !has([name, project, ...lines])) return [];
    const inside = wanted.filter((word) => !plain(name).includes(word) && !plain(project).includes(word))[0];
    const line = inside && lines.find((text) => plain(text).includes(inside));
    return [{ view: { kind: "chat", id }, title: name, note: line ? around(line, inside) : project }];
  });
  return wanted.length ? [...projects, ...chats] : [...chats, ...projects];
}
