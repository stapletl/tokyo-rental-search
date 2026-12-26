// What people might type, and the filters a good reading of it gives. Used by compare.ts.
import type { SearchArgs, Wish } from "../../src/domain/engine/index.ts";

export interface Case {
  ask: string;
  /** The filters it asks for, no more and no less. With several, any one of them will do. Null if there is nothing to search for. */
  want: SearchArgs | SearchArgs[] | null;
  /** Feelings and wishes. Each must show up in prefer, vibes or close_to. */
  wishes?: Wish[];
  /** What no filter covers. The page has to quote something with each of these in it, and nothing else. */
  cannot?: string[];
  /** There is an area drawn on the map. */
  drawn?: boolean;
}

/** What the map shows on the start page. The page sends it with every request, so the comparison does too. */
export const VIEW: NonNullable<SearchArgs["map_area"]> = [139.25, 35.35, 140.25, 36.05];
/** What they have drawn on it, where a case says so. */
export const SHAPE: NonNullable<SearchArgs["map_shape"]> = [
  [139.6, 35.6],
  [139.8, 35.6],
  [139.8, 35.75],
  [139.6, 35.75],
];

export const CASES: Case[] = [
  // The map: only when they mean it
  { ask: "Anything around here under ¥120,000?", want: { map_area: VIEW, max_monthly: 120_000 } },
  { ask: "地図の範囲で猫可の物件", want: { map_area: VIEW, pet: "cat" } },
  { ask: "A flat with parking in the area I drew", drawn: true, want: { map_shape: SHAPE, parking: true } },
  { ask: "地図で囲んだ範囲で15万円以下", drawn: true, want: { map_shape: SHAPE, max_monthly: 150_000 } },
  { ask: "One-bedroom in Bunkyo with a balcony", drawn: true, want: { areas: ["Bunkyo"], min_bedrooms: 1, features: ["balcony"] } },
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
  { ask: "同じ条件で12万円以下", want: { max_monthly: 120_000 } },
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
  // Worded as a change to an earlier search, which the model never sees: only what they say themselves counts
  { ask: "same but up to ¥350,000", want: { max_monthly: 350_000 } },
  { ask: "what about Setagaya instead?", want: { areas: ["Setagaya"] } },
  { ask: "add parking", want: { parking: true } },
  { ask: "actually I'd rather be near parks than cafés", want: {}, wishes: ["green"] },
  // Once unseen, and moved here when their mistakes had been looked at
  { ask: "a top floor flat in Chiba for under 100,000 yen", want: { areas: ["Chiba"], features: ["top floor"], max_monthly: 100_000 } },
  { ask: "20 minutes or less by train to Ueno, somewhere international", want: { commute_to: "Ueno", max_commute_minutes: 20 }, wishes: ["international"] },
  { ask: "犬と暮らせる庭付きの一戸建て", want: { pet: "dog", features: ["garden"], home_types: ["house"] } },
  { ask: "A furnished studio in Nakano", want: { areas: ["Nakano"], furnished: true, max_bedrooms: 0 } },
  { ask: "between ¥120,000 and ¥160,000, at least 40 m2", want: { min_monthly: 120_000, max_monthly: 160_000, min_size_m2: 40 } },
  { ask: "I have a small dog, and I cycle everywhere so I need bike parking", want: { pet: "dog", features: ["bike parking"] } },
  { ask: "最上階の角部屋、板橋区", want: { areas: ["Itabashi"], features: ["top floor", "corner unit"] } },
  { ask: "静かで緑が多いところ、家賃12万円以下", want: { max_monthly: 120_000 }, wishes: ["quiet", "green"] },
  // A real request that found nothing: "good view" had become a sea or river view, and "pet friendly" a dog
  { ask: "A quiet area, pet friendly, good view", want: { pet: "any" }, wishes: ["quiet", "view"] },
  // What no filter covers, which used to be left out without a word
  { ask: "a flat with a gym in the building and a swimming pool, under ¥200,000", want: { max_monthly: 200_000 }, cannot: ["gym", "swimming pool"] },
  { ask: "Quiet, with air conditioning and a gas stove", want: { features: ["air conditioning"] }, wishes: ["quiet"], cannot: ["gas stove"] },
  // Once unseen too: a date in the past, parks left out, and a line that is only for the trip
  { ask: "furnished, moving in by the 15th of January, less than ¥180,000", want: { furnished: true, available_by: "2027-01-15", max_monthly: 180_000 } },
  { ask: "Something with character in an old neighbourhood, near parks, under ¥140,000", want: { max_monthly: 140_000 }, wishes: ["old-town", "green"] },
  { ask: "a small place, 35 square meters at most, near parks", want: { max_size_m2: 35 }, wishes: ["green"] },
  { ask: "I take the Hibiya Line to Ginza every day, half an hour at most", want: { commute_to: "Ginza", max_commute_minutes: 30 } },
];

/** Never used to word the prompt, so they show how a model does on requests it was not tuned for. Keep it that way. */
export const UNSEEN: Case[] = [
  { ask: "3 bed house in Urayasu with a garden", want: { areas: ["Urayasu"], home_types: ["house"], min_bedrooms: 3, features: ["garden"] } },
  { ask: "I work nights and sleep all day", want: {}, wishes: ["quiet"] },
  { ask: "武蔵野市の1LDK、12万円まで", want: { areas: ["Musashino"], layouts: ["1LDK"], max_monthly: 120_000 } },
  {
    ask: "品川駅まで20分以内、駅から徒歩10分以内、ワンルーム",
    want: [
      { commute_to: "Shinagawa", max_commute_minutes: 20, max_walk_minutes: 10, max_bedrooms: 0 },
      { commute_to: "Shinagawa", max_commute_minutes: 20, max_walk_minutes: 10, layouts: ["1R"] },
    ],
  },
  { ask: "and no key money", want: { no_key_money: true } },
  { ask: "もっと広い部屋がいい、50平米以上", want: { min_size_m2: 50 } },
  { ask: "somewhere quiet for a couple, up to ¥190,000", drawn: true, want: { max_monthly: 190_000 }, wishes: ["quiet"] },
  { ask: "Write me a poem about cats", want: null },
  { ask: "今日の天気は？", want: null },
  // December 2026, before the prompt was worded for a model that doesn't think
  {
    ask: "Two bedrooms in Kawasaki, ¥190,000 or less",
    want: [
      { areas: ["Kawasaki"], min_bedrooms: 2, max_monthly: 190_000 },
      { areas: ["Kawasaki"], min_bedrooms: 2, max_bedrooms: 2, max_monthly: 190_000 },
    ],
  },
  { ask: "studio in Shinjuku ward with a separate bath and toilet", want: { areas: ["Shinjuku"], max_bedrooms: 0, features: ["separate bath and toilet"] } },
  { ask: "I'd like a balcony and a walk-in closet, and no more than 12 minutes on foot to the station", want: { features: ["balcony", "walk-in closet"], max_walk_minutes: 12 } },
  { ask: "House with a garden for my dog in Western Tokyo", want: { areas: ["Western Tokyo"], home_types: ["house"], features: ["garden"], pet: "dog" } },
  {
    ask: "one bedroom, 35 minutes or less to Shinagawa, max ¥160,000",
    want: [
      { commute_to: "Shinagawa", max_commute_minutes: 35, min_bedrooms: 1, max_monthly: 160_000 },
      { commute_to: "Shinagawa", max_commute_minutes: 35, min_bedrooms: 1, max_bedrooms: 1, max_monthly: 160_000 },
    ],
  },
  { ask: "Corner unit with fibre internet under ¥130,000", want: { features: ["corner unit", "fiber internet"], max_monthly: 130_000 } },
  { ask: "Built in 2015 or later, with an elevator, in Taito", want: { areas: ["Taito"], built_since: 2015, features: ["elevator"] } },
  { ask: "Somewhere leafy where I can walk to cafés, up to ¥170,000", want: { max_monthly: 170_000 }, wishes: ["green", "cafes"] },
  { ask: "Can move in by 10 March 2027, furnished, in Toshima", want: { areas: ["Toshima"], furnished: true, available_by: "2027-03-10" } },
  { ask: "A flat in a small wooden building, ¥70,000 at most", want: { home_types: ["wood"], max_monthly: 70_000 } },
  { ask: "4 bedrooms with parking in Saitama", want: { areas: ["Saitama"], min_bedrooms: 4, parking: true } },
  { ask: "ground floor only, my knees are bad, Setagaya", want: { areas: ["Setagaya"], max_floor: 1 } },
  { ask: "no more than ¥200,000 in total to move in", want: { max_move_in_cost: 200_000 } },
  { ask: "Within 45 minutes of Yokohama station, at least 50 m2, cat friendly", want: { commute_to: "Yokohama", max_commute_minutes: 45, min_size_m2: 50, pet: "cat" } },
  { ask: "A sea view in Naka ward, Yokohama", want: { areas: ["Yokohama Naka"], features: ["sea or river view"] } },
  { ask: "any homes on the map with floor heating?", want: { map_area: VIEW, features: ["floor heating"] } },
  { ask: "大田区で1K、8万円以下", want: { areas: ["Ota"], layouts: ["1K"], max_monthly: 80_000 } },
  { ask: "寝室2つ以上、猫OK、川崎市、16万円まで", want: { areas: ["Kawasaki"], min_bedrooms: 2, pet: "cat", max_monthly: 160_000 } },
  { ask: "2020年以降に建てられた、宅配ボックス付きの部屋", want: { built_since: 2020, features: ["delivery box"] } },
  { ask: "上野駅まで25分以内、駐車場付き", want: { commute_to: "Ueno", max_commute_minutes: 25, parking: true } },
  {
    ask: "家具付きワンルーム、港区、3月1日までに入居",
    want: [
      { areas: ["Minato"], furnished: true, max_bedrooms: 0, available_by: "2027-03-01" },
      { areas: ["Minato"], furnished: true, layouts: ["1R"], available_by: "2027-03-01" },
    ],
  },
  { ask: "礼金なしで駅から徒歩7分以内、1LDK", want: { no_key_money: true, max_walk_minutes: 7, layouts: ["1LDK"] } },
  {
    ask: "piso de dos habitaciones en Shibuya, máximo 250000 yenes",
    want: [
      { areas: ["Shibuya"], min_bedrooms: 2, max_monthly: 250_000 },
      { areas: ["Shibuya"], min_bedrooms: 2, max_bedrooms: 2, max_monthly: 250_000 },
    ],
  },
  { ask: "What's the capital of France?", want: null },
  // Written after the prompt, the examples and the checks in src/server/ask/ were done
  { ask: "Pet-friendly (I have two cats) in Adachi under ¥95,000", want: { areas: ["Adachi"], pet: "cat", max_monthly: 95_000 } },
  { ask: "Something by the river in Edogawa with a balcony", want: { areas: ["Edogawa"], features: ["balcony"] }, wishes: ["riverside"] },
  { ask: "My office is at Roppongi station and I can't stand more than 20 minutes of commuting", want: { commute_to: "Roppongi", max_commute_minutes: 20 } },
  { ask: "I'm a student, cheapest possible place in Hachioji", want: { areas: ["Hachioji"] } },
  { ask: "Big place for a band, 80 square meters minimum, up to ¥300,000", want: { min_size_m2: 80, max_monthly: 300_000 } },
  { ask: "Newer buildings only, 2018 or later, auto-lock, Koto or Chuo", want: { areas: ["Koto", "Chuo"], built_since: 2018, features: ["auto-lock"] } },
  { ask: "max ¥110,000 with bath dryer and floor heating in Nerima", want: { areas: ["Nerima"], max_monthly: 110_000, features: ["bath dryer", "floor heating"] } },
  { ask: "two-storey house in Saitama with a garden, dog okay", want: { areas: ["Saitama"], home_types: ["house"], two_floors: true, features: ["garden"], pet: "dog" } },
  { ask: "Need to move in by January 20, 2027, studio, Shinagawa ward", want: { areas: ["Shinagawa"], max_bedrooms: 0, available_by: "2027-01-20" } },
  { ask: "Lots of cafés, an international crowd, not too noisy", want: {}, wishes: ["cafes", "international", "quiet"] },
  { ask: "furnished, 5 minutes on foot to the station at most, under 130k", want: { furnished: true, max_walk_minutes: 5, max_monthly: 130_000 } },
  { ask: "1DK or 1LDK in Toshima, up to ¥125,000", want: { areas: ["Toshima"], layouts: ["1DK", "1LDK"], max_monthly: 125_000 } },
  { ask: "Somewhere in this area for less than ¥100,000", want: { map_area: VIEW, max_monthly: 100_000 } },
  { ask: "No key money and fibre internet, Kawasaki", want: { areas: ["Kawasaki"], no_key_money: true, features: ["fiber internet"] } },
  {
    ask: "lively shopping street nearby, one bedroom, max ¥155,000",
    want: [
      { min_bedrooms: 1, max_monthly: 155_000 },
      { min_bedrooms: 1, max_bedrooms: 1, max_monthly: 155_000 },
    ],
    wishes: ["shopping"],
  },
  { ask: "I want a sea view and at least two bedrooms", want: { features: ["sea or river view"], min_bedrooms: 2 } },
  { ask: "Under 40 minutes to Akihabara, 1K, up to ¥75,000", want: { commute_to: "Akihabara", max_commute_minutes: 40, layouts: ["1K"], max_monthly: 75_000 } },
  { ask: "中野区か杉並区で、家賃10万円以内、バストイレ別", want: { areas: ["Nakano", "Suginami"], max_monthly: 100_000, features: ["separate bath and toilet"] } },
  {
    ask: "築5年以内の1LDK、品川区",
    want: [
      { areas: ["Shinagawa"], layouts: ["1LDK"], built_since: 2021 },
      { areas: ["Shinagawa"], layouts: ["1LDK"], built_since: 2022 },
    ],
  },
  {
    ask: "東京駅まで30分以内で家賃9万円以下のワンルーム",
    want: [
      { commute_to: "Tokyo", max_commute_minutes: 30, max_monthly: 90_000, max_bedrooms: 0 },
      { commute_to: "Tokyo", max_commute_minutes: 30, max_monthly: 90_000, layouts: ["1R"] },
    ],
  },
  { ask: "子育てしやすい街で、3LDK、駐車場あり、20万円まで", want: { layouts: ["3LDK"], parking: true, max_monthly: 200_000 }, wishes: ["family"] },
  { ask: "敷金なし、猫と一緒に住める部屋、さいたま市", want: { areas: ["Saitama"], no_deposit: true, pet: "cat" } },
  { ask: "駅から5分以内、南向き、2階以下", want: { max_walk_minutes: 5, features: ["south-facing"], max_floor: 2 } },
  { ask: "在宅勤務なので静かで書斎スペースがある部屋", want: { features: ["home office nook"] }, wishes: ["quiet"] },
  { ask: "Un studio meublé à Shibuya, moins de 150 000 yens", want: { areas: ["Shibuya"], furnished: true, max_bedrooms: 0, max_monthly: 150_000 } },
  { ask: "신주쿠까지 30분 이내, 고양이 가능, 12만엔 이하", want: { commute_to: "Shinjuku", max_commute_minutes: 30, pet: "cat", max_monthly: 120_000 } },
  { ask: "how do I cancel my gym membership", want: null },
  // December 2026, after pets of any kind, views and what no filter covers were added to the prompt
  { ask: "Pets allowed, two bedrooms, Suginami", want: { areas: ["Suginami"], min_bedrooms: 2, pet: "any" } },
  { ask: "ペットと住める、眺めのいい部屋、15万円以下", want: { pet: "any", max_monthly: 150_000 }, wishes: ["view"] },
  { ask: "A high floor with a great view of the city, up to ¥220,000", want: { max_monthly: 220_000 }, wishes: ["view"] },
  { ask: "River view in Sumida, up to ¥180,000", want: { areas: ["Sumida"], features: ["sea or river view"], max_monthly: 180_000 } },
  { ask: "Somewhere in Minato with a sauna and a concierge", want: { areas: ["Minato"] }, cannot: ["sauna", "concierge"] },
  { ask: "防音室のある部屋、渋谷区、30万円以下", want: { areas: ["Shibuya"], max_monthly: 300_000 }, cannot: ["防音"] },
  { ask: "under ¥130,000 with a dishwasher and a balcony", want: { max_monthly: 130_000, features: ["balcony"] }, cannot: ["dishwasher"] },
  { ask: "A place with a fireplace", want: {}, cannot: ["fireplace"] },
  // December 2026, after train lines, a lowest floor, a largest size and air conditioning were added to the prompt
  { ask: "Somewhere on the Odakyu Line, not on the ground floor, up to ¥140,000", want: { lines: ["Odakyu"], min_floor: 2, max_monthly: 140_000 } },
  { ask: "a 1LDK along the Chuo line with a/c", want: { lines: ["Chuo Rapid", "Chuo-Sobu"], layouts: ["1LDK"], features: ["air conditioning"] } },
  { ask: "東横線沿線で2階以上、15万円以下", want: { lines: ["Tokyu Toyoko"], min_floor: 2, max_monthly: 150_000 } },
  { ask: "エアコン付き、30平米以下のワンルーム、中野区", want: { areas: ["Nakano"], features: ["air conditioning"], max_size_m2: 30, max_bedrooms: 0 } },
  { ask: "5th floor or higher with an elevator, in Koto", want: { areas: ["Koto"], min_floor: 5, features: ["elevator"] } },
  { ask: "Cheapest homes on the Yamanote Line for someone who cycles", want: { lines: ["Yamanote"] } },
];
