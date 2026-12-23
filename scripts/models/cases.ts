// What people might type, and the filters a good reading of it gives. Used by compare.ts.
import type { SearchArgs, Vibe } from "../../src/domain/engine/index.ts";

export interface Case {
  ask: string;
  /** The filters it asks for, no more and no less. With several, any one of them will do. Null if there is nothing to search for. */
  want: SearchArgs | SearchArgs[] | null;
  /** Feelings and wishes. Each must show up in prefer, vibes or close_to. */
  wishes?: Vibe[];
  /** The filters already on the page, for a follow-up. */
  before?: SearchArgs;
}

const DOG: SearchArgs = { areas: ["Meguro"], min_bedrooms: 2, pet: "dog", max_monthly: 300_000 };
const NEKO: SearchArgs = { commute_to: "Shibuya", max_commute_minutes: 30, pet: "cat", max_monthly: 150_000 };
const CAFES: SearchArgs = { prefer: { cafes: 5 }, close_to: { cafes: 20 }, max_monthly: 140_000 };

/** What the map shows on the start page. The page sends it with every request, so the comparison does too. */
export const VIEW: NonNullable<SearchArgs["map_area"]> = [139.25, 35.35, 140.25, 36.05];
const NEARBY: SearchArgs = { map_area: [139.6, 35.6, 139.7, 35.7], max_monthly: 150_000 };

export const CASES: Case[] = [
  // The map: only when they mean it
  { ask: "Anything around here under ¥120,000?", want: { map_area: VIEW, max_monthly: 120_000 } },
  { ask: "地図の範囲で猫可の物件", want: { map_area: VIEW, pet: "cat" } },
  { ask: "with parking", before: NEARBY, want: { ...NEARBY, parking: true } },
  // Plain requirements
  { ask: "Two bedrooms in Shibuya that take a dog, under ¥300,000", want: { areas: ["Shibuya"], min_bedrooms: 2, pet: "dog", max_monthly: 300_000 } },
  { ask: "1LDK in Setagaya, max 180k", want: { areas: ["Setagaya"], layouts: ["1LDK"], max_monthly: 180_000 } },
  { ask: "I can only pay ¥250,000 up front and I don't want to pay key money", want: { max_move_in_cost: 250_000, no_key_money: true } },
  { ask: "Furnished studio in Minato, budget 20万円", want: { areas: ["Minato"], furnished: true, max_bedrooms: 0, max_monthly: 200_000 } },
  { ask: "At least 60 square metres in Yokohama with an elevator and a balcony", want: { areas: ["Yokohama"], min_size_m2: 60, features: ["elevator", "balcony"] } },
  { ask: "Nothing above the second floor, and at most 8 minutes' walk to the station, in Suginami", want: { areas: ["Suginami"], max_floor: 2, max_walk_minutes: 8 } },
  {
    ask: "Built after the 1981 earthquake code, in Koto ward, below ¥160,000",
    want: [
      { areas: ["Koto"], built_since: 1982, max_monthly: 160_000 },
      { areas: ["Koto"], built_since: 1981, max_monthly: 160_000 },
    ],
  },
  { ask: "A place in Nakano I can move into by 1 February 2027", want: { areas: ["Nakano"], available_by: "2027-02-01" } },
  { ask: "No deposit, no key money, in Kawasaki", want: { areas: ["Kawasaki"], no_deposit: true, no_key_money: true } },
  // Trips
  {
    ask: "Under 30 minutes to Shinjuku, one bedroom, ¥170,000 tops",
    want: [
      { commute_to: "Shinjuku", max_commute_minutes: 30, min_bedrooms: 1, max_monthly: 170_000 },
      { commute_to: "Shinjuku", max_commute_minutes: 30, min_bedrooms: 1, max_bedrooms: 1, max_monthly: 170_000 },
    ],
  },
  { ask: "A studio under ¥90,000 with the shortest possible trip to Otemachi", want: { max_bedrooms: 0, max_monthly: 90_000, commute_to: "Otemachi" } },
  {
    ask: "A house with parking and three bedrooms, under ¥250,000, within an hour of Tokyo Station",
    want: { home_types: ["house"], parking: true, min_bedrooms: 3, max_monthly: 250_000, commute_to: "Tokyo", max_commute_minutes: 60 },
  },
  { ask: "We both work near Shinagawa station and want at most 25 minutes, two bedrooms", want: { commute_to: "Shinagawa", max_commute_minutes: 25, min_bedrooms: 2 } },
  // Feelings
  { ask: "A quiet area that is close to nightlife, under ¥150,000", want: { max_monthly: 150_000 }, wishes: ["quiet", "nightlife"] },
  { ask: "Somewhere that feels like an old village, with good cafés, for under ¥130,000", want: { max_monthly: 130_000 }, wishes: ["old-town", "cafes"] },
  { ask: "I'm writing a novel and need calm and greenery", want: {}, wishes: ["quiet", "green"] },
  { ask: "I want to jog along the river every morning. Up to ¥160,000", want: { max_monthly: 160_000 }, wishes: ["riverside"] },
  { ask: "A safe-feeling neighbourhood for our two kids, three bedrooms", want: { min_bedrooms: 3 }, wishes: ["family"] },
  { ask: "Somewhere lively with lots of foreigners and bars, one-room is fine", want: [{}, { max_bedrooms: 0 }], wishes: ["international", "nightlife"] },
  { ask: "As cheap as possible but still near shops", want: {}, wishes: ["shopping"] },
  // Both
  {
    ask: "A quiet place for me and my cat, under ¥250,000 a month, within 40 minutes of Shibuya",
    want: { pet: "cat", max_monthly: 250_000, commute_to: "Shibuya", max_commute_minutes: 40 },
    wishes: ["quiet"],
  },
  { ask: "A one-bedroom or bigger in Yokohama near the water, up to ¥180,000", want: { areas: ["Yokohama"], min_bedrooms: 1, max_monthly: 180_000 }, wishes: ["riverside"] },
  { ask: "south-facing flat with floor heating in Saitama, somewhere green", want: { areas: ["Saitama"], features: ["south-facing", "floor heating"] }, wishes: ["green"] },
  // Japanese
  { ask: "繁華街に近くて静かなエリア、15万円以下", want: { max_monthly: 150_000 }, wishes: ["quiet", "nightlife"] },
  {
    ask: "駐車場付きで寝室が3部屋ある一戸建て、25万円以下、東京駅まで1時間以内",

    want: { home_types: ["house"], parking: true, min_bedrooms: 3, max_monthly: 250_000, commute_to: "Tokyo", max_commute_minutes: 60 },
  },
  { ask: "初期費用は25万円まで、礼金なし", want: { max_move_in_cost: 250_000, no_key_money: true } },
  { ask: "敷金礼金ゼロ、駅徒歩5分以内、杉並区", want: { areas: ["Suginami"], no_deposit: true, no_key_money: true, max_walk_minutes: 5 } },
  { ask: "横浜市港北区の2LDK、家具付き", want: { areas: ["Yokohama Kohoku"], layouts: ["2LDK"], furnished: true } },
  {
    ask: "新宿まで乗り換え込みで40分以内、1LDK以上、18万円まで",

    want: [
      { commute_to: "Shinjuku", max_commute_minutes: 40, min_bedrooms: 1, max_monthly: 180_000 },
      { commute_to: "Shinjuku", max_commute_minutes: 40, layouts: ["1LDK", "2LDK", "3LDK", "4LDK"], max_monthly: 180_000 },
    ],
  },
  { ask: "子どもが2人いるので、安心して暮らせる3LDK", want: { layouts: ["3LDK"] }, wishes: ["family"] },
  {
    ask: "築10年以内でエレベーター付き、江東区、2月1日までに入居したい",

    want: [
      { areas: ["Koto"], features: ["elevator"], built_since: 2016, available_by: "2027-02-01" },
      { areas: ["Koto"], features: ["elevator"], built_since: 2017, available_by: "2027-02-01" },
    ],
  },
  { ask: "同じ条件で12万円以下", before: NEKO, want: { ...NEKO, max_monthly: 120_000 } },
  { ask: "下町っぽい雰囲気で、川沿いを散歩できるところ", want: {}, wishes: ["old-town", "riverside"] },
  // Other languages, and careless typing
  { ask: "渋谷まで30分以内、ペット（猫）可、家賃15万円以下", want: { commute_to: "Shibuya", max_commute_minutes: 30, pet: "cat", max_monthly: 150_000 } },
  { ask: "静かな2LDK、世田谷区、20万円まで", want: { areas: ["Setagaya"], layouts: ["2LDK"], max_monthly: 200_000 }, wishes: ["quiet"] },
  {
    ask: "chep 1 bedrom meguro w/ dog pls max 200000",
    want: [
      { areas: ["Meguro"], min_bedrooms: 1, pet: "dog", max_monthly: 200_000 },
      { areas: ["Meguro"], min_bedrooms: 1, max_bedrooms: 1, pet: "dog", max_monthly: 200_000 },
    ],
  },
  // Follow-ups
  { ask: "same but up to ¥350,000", before: DOG, want: { ...DOG, areas: ["Meguro"], max_monthly: 350_000 } },
  { ask: "what about Setagaya instead?", before: DOG, want: { ...DOG, areas: ["Setagaya"] } },
  { ask: "add parking", before: CAFES, want: { max_monthly: 140_000, parking: true }, wishes: ["cafes"] },
  { ask: "actually I'd rather be near parks than cafés", before: CAFES, want: { max_monthly: 140_000 }, wishes: ["green"] },
];

/** Never used to word the prompt, so they show how a model does on requests it was not tuned for. Keep it that way. */
export const UNSEEN: Case[] = [
  { ask: "3 bed house in Urayasu with a garden", want: { areas: ["Urayasu"], home_types: ["house"], min_bedrooms: 3, features: ["garden"] } },
  { ask: "I have a small dog, and I cycle everywhere so I need bike parking", want: { pet: "dog", features: ["bike parking"] } },
  { ask: "furnished, moving in by the 15th of January, less than ¥180,000", want: { furnished: true, available_by: "2027-01-15", max_monthly: 180_000 } },
  { ask: "a top floor flat in Chiba for under 100,000 yen", want: { areas: ["Chiba"], features: ["top floor"], max_monthly: 100_000 } },
  { ask: "between ¥120,000 and ¥160,000, at least 40 m2", want: { min_monthly: 120_000, max_monthly: 160_000, min_size_m2: 40 } },
  { ask: "20 minutes or less by train to Ueno, somewhere international", want: { commute_to: "Ueno", max_commute_minutes: 20 }, wishes: ["international"] },
  { ask: "I work nights and sleep all day", want: {}, wishes: ["quiet"] },
  { ask: "武蔵野市の1LDK、12万円まで", want: { areas: ["Musashino"], layouts: ["1LDK"], max_monthly: 120_000 } },
  {
    ask: "品川駅まで20分以内、駅から徒歩10分以内、ワンルーム",
    want: [
      { commute_to: "Shinagawa", max_commute_minutes: 20, max_walk_minutes: 10, max_bedrooms: 0 },
      { commute_to: "Shinagawa", max_commute_minutes: 20, max_walk_minutes: 10, layouts: ["1R"] },
    ],
  },
  { ask: "犬と暮らせる庭付きの一戸建て", want: { pet: "dog", features: ["garden"], home_types: ["house"] } },
  { ask: "and no key money", before: DOG, want: { ...DOG, no_key_money: true } },
  { ask: "A furnished studio in Nakano", before: DOG, want: { areas: ["Nakano"], furnished: true, max_bedrooms: 0 } },
  { ask: "もっと広い部屋がいい、50平米以上", before: NEKO, want: { ...NEKO, min_size_m2: 50 } },
  { ask: "Write me a poem about cats", want: null },
  { ask: "今日の天気は？", want: null },
];
