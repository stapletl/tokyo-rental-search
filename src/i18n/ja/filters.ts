import type { Format } from "../en/format.ts";
import type { Words } from "../index.ts";
import { eki } from "./format.ts";
import { FEATURES } from "./names.ts";

export const wishes: Words["filters"]["wishes"] = {
  quiet: "静かさ",
  nightlife: "繁華街",
  cafes: "カフェ",
  green: "公園",
  riverside: "水辺",
  shopping: "買い物",
  "old-town": "下町",
  family: "ファミリー",
  international: "国際的なエリア",
  cheap: "安さ",
  spacious: "広さ",
  view: "眺望",
  new: "築浅",
  short_walk: "駅近",
  short_commute: "通勤の近さ",
};
const MUST: Record<string, string> = {
  quiet: "静か",
  nightlife: "繁華街の近く",
  cafes: "カフェの近く",
  green: "公園の近く",
  riverside: "水辺の近く",
  family: "ファミリー向け",
  shopping: "買い物に便利",
  "old-town": "下町の近く",
  international: "国際的なエリア",
};
const wish = (key: string) => wishes[key as keyof typeof wishes] ?? key;

const homeTypes: Words["filters"]["homeTypes"] = { concrete: "マンション", wood: "アパート", house: "一戸建て" };

function bedrooms(lo?: number, hi?: number) {
  if (hi === undefined) return lo ? `寝室${lo}部屋以上` : "寝室数の指定なし";
  if (!hi) return "ワンルーム・1K";
  if (lo === hi) return `寝室${hi}部屋`;
  return lo ? `寝室${lo}〜${hi}部屋` : `寝室${hi}部屋以下`;
}
const anyOf = (list: string[]) => (list.length > 3 ? `${list[0]}ほか${list.length - 1}件` : list.join("・"));

const sorts: Words["filters"]["sorts"] = {
  best_fit: "希望に合う順",
  best_value: "お得な順",
  monthly_low: "月額が安い順",
  monthly_high: "月額が高い順",
  move_in_low: "初期費用が安い順",
  size_large: "広い順",
  newest: "築年数が新しい順",
  newly_listed: "新着順",
  walk_short: "駅から近い順",
  commute: "通勤時間が短い順",
};

export const filters = ({ date, price, size }: Format): Words["filters"] => ({
  title: "絞り込み",
  button: "絞り込み",
  clearAll: "すべて解除",
  clearFilters: "条件をすべて解除",
  undo: { cleared: "解除しました。", replaced: "前の場所の条件を、新しい範囲に置き換えました。", button: "元に戻す" },
  active: "設定中の条件。選ぶと解除します",
  remove: (label) => `条件を解除：${label}`,
  more: (n) => `ほか${n}件`,
  without: (label) => `「${label}」を外す`,
  matters: "重視すること",
  mustHave: "必須の条件",
  alsoSet: "そのほかの条件",
  wishes,
  homeTypes,
  homeTypeChoices: { concrete: "マンション（鉄筋コンクリートなど）", wood: "アパート（木造・軽量鉄骨）", house: "一戸建て" },
  layoutChoices: { "1R": "ワンルーム", "1K": "1K", "1DK": "1DK", "1LDK": "1LDK", "2LDK": "2LDK", "3LDK": "3LDK", "4LDK": "4LDK" },
  chips: {
    close_to: (v) =>
      Object.entries(v)
        .map(([k, m]) => `${wish(k)}まで${m}分以内`)
        .join("、"),
    prefer: (v) =>
      `重視：${Object.entries(v)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => wish(k))
        .join("、")}`,
    // Not with ・, which 中央・総武線 has inside.
    lines: (v, _, names) => (v.length > 3 ? `${names.line(v[0])}ほか${v.length - 1}路線の沿線` : `${v.map(names.line).join("、")}${v.length > 1 ? "の" : ""}沿線`),
    map_area: () => "地図の表示範囲",
    map_shape: () => "地図で囲んだ範囲",
    near: (v) => `${v.place ?? "指定地点"}から${v.km ?? 1}km以内`,
    areas: (v, _, names) => anyOf(v.map(names.area)),
    home_types: (v) => v.map((x) => homeTypes[x]).join("・"),
    two_floors: (v) => (v ? "2階建て・メゾネット" : "室内に階段なし"),
    parking: () => "駐車場あり",
    stations: (v, _, names) =>
      v.length > 3 ? `${eki(names.station(v[0]))}〜${eki(names.station(v.at(-1) ?? ""))}など${v.length}駅` : `${v.map((s) => eki(names.station(s))).join("・")}周辺`,
    vibes: (v) => `必須：${v.map((k) => MUST[k] ?? k).join("、")}`,
    max_monthly: (v) => `月額${price(v)}以下`,
    min_monthly: (v) => `月額${price(v)}以上`,
    max_move_in_cost: (v) => `初期費用${price(v)}以下`,
    min_bedrooms: (v, a) => bedrooms(v, a.max_bedrooms),
    max_bedrooms: (v, a) => bedrooms(a.min_bedrooms, v),
    min_size_m2: (v) => `${size(v)}以上`,
    max_size_m2: (v) => `${size(v)}以下`,
    max_walk_minutes: (v) => `駅徒歩${v}分以内`,
    commute_to: (v, a, names) => (a.max_commute_minutes ? `${names.stop(v)}まで${a.max_commute_minutes}分以内` : `通勤先：${names.stop(v)}`),
    no_key_money: () => "礼金なし",
    no_deposit: () => "敷金なし",
    pet: (v) => ({ cat: "猫可", dog: "小型犬可", any: "ペット可" })[v],
    furnished: (v) => (v ? "家具付き" : "家具なし"),
    features: (v) => v.map((f) => FEATURES[f] ?? f).join("、"),
    built_since: (v) => `${v}年以降築`,
    layouts: (v) => anyOf(v),
    min_floor: (v) => `${v}階以上`,
    max_floor: (v) => (v === 1 ? "1階のみ" : `${v}階以下`),
    available_by: (v) => `${date(v)}までに入居可`,
    max_commute_minutes: null,
    sort: null,
    limit: null,
  },
  commuteLimit: (n) => `通勤${n}分以内`,
  bedrooms,
  anyOf,
  sort: "並べ替え",
  sortBy: "物件の並べ替え",
  sorts,
  needsCommute: (name) => `${name}（先に絞り込みで通勤先を設定）`,
  fields: {
    areas: "エリア",
    lines: "沿線",
    min_monthly: "月額（管理費込）の下限",
    home_types: "建物の種類",
    max_monthly: "月額（管理費込）の上限",
    max_move_in_cost: "初期費用の上限",
    beds: "寝室の数",
    layouts: "間取り",
    min_size_m2: "専有面積の下限",
    max_size_m2: "専有面積の上限",
    min_floor: "階数の下限",
    max_floor: "階数の上限",
    commute_to: "通勤・通学先の駅",
    max_commute_minutes: "通勤時間の上限",
    max_walk_minutes: "駅からの徒歩",
    built_since: "築年",
    pet: "ペット",
    available_by: "入居時期",
  },
  ticks: {
    no_key_money: "礼金なし",
    no_deposit: "敷金なし",
    parking: "駐車場あり",
    furnished: "家具付き",
    two_floors: "2階建て・メゾネット",
  },
  tickGroups: { costs: "費用", building: "建物・設備", inside: "室内", outside: "位置・屋外" },
  operators: {
    JR: "JR",
    "Tokyo Metro": "東京メトロ",
    Toei: "都営",
    Tokyu: "東急",
    Keio: "京王",
    Odakyu: "小田急",
    Seibu: "西武",
    Tobu: "東武",
    Keisei: "京成",
    Keikyu: "京急",
    Sotetsu: "相鉄",
    Other: "その他の路線",
  },
  any: "指定なし",
  noPet: "ペットなし",
  pets: { any: "種類を問わない", cat: "猫", dog: "小型犬" },
  allOf: (region) => `${region}全域`,
  beds: { "0-0": "ワンルーム・1K", "1-1": "1部屋", "2-2": "2部屋", "1-": "1部屋以上", "2-": "2部屋以上", "3-": "3部屋以上" },
  floor: (n) => (n === 1 ? "1階のみ" : `${n}階`),
  floorUp: (n) => `${n}階以上`,
  since: (year) => `${year}年以降${year === 1982 ? "（新耐震基準）" : ""}`,
  commuteChoice: (n) => `${n}分`,
  walkChoice: (n) => `${n}分以内`,
  anyStation: "駅名を入力",
  unknownStation: (typed, some) => `「${typed}」という駅は見つかりません。${some ? "次の駅ではありませんか？" : "入力中に出る一覧から選んでください。"}`,
});
