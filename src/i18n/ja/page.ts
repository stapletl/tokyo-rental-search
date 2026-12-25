import type { Words } from "../index.ts";
import { format } from "./format.ts";

const { count } = format;

export const page: Words["page"] = {
  title: "東京賃貸検索デモ",
  description:
    "東京で探している部屋を、ふだんの言葉で伝えるだけ。間取り図、初期費用、通勤時間と一緒に、条件に合う物件を地図で見られます。制作はLogan Stapleton。試作品のため、1,500件の物件はすべて架空です。",
  share: { request: "猫と暮らせる静かな部屋", picture: "東京の小さなアパートと検索ボックス" },
  notFound: "ページが見つかりません",
  toSearch: "検索ページへ",
  brand: "東京賃貸検索",
  brandLabel: "東京賃貸検索、最初のページに戻る",
  switchTo: "English",
  heading: "東京で、どんな部屋に住みたいですか",
  lead: "ふだんの言葉で伝えるだけ。AIが絞り込み条件に置き換えます。",
  prototype: (homes) => `独自に制作した試作品です。${count(homes)}件の物件はすべて架空ですが、分布・広さ・賃料は実際の成約データをもとにしています。`,
  behind: "上の結果を出した検索条件",
  skip: "物件一覧へ移動",
  close: "閉じる",

  question: "どんな部屋をお探しですか？",
  search: "検索",
  examplesLabel: "検索例",
  orTry: "検索例から選ぶ",
  try: "検索例：",
  examples: [
    { name: "静か・繁華街の近く", question: "繁華街に近くて静かなエリア、15万円以下" },
    { name: "昔ながらの町並み", question: "昔ながらの町の雰囲気があって、いいカフェもあるところ、13万円以下" },
    { name: "猫と静かに暮らす", question: "猫と暮らせる静かな部屋、月25万円以下、渋谷まで40分以内" },
    { name: "家族で一戸建て", question: "駐車場付きで寝室が3部屋ある一戸建て、25万円以下、東京駅まで1時間以内" },
    { name: "横浜の水辺", question: "横浜の水辺に近くて寝室が1部屋以上ある物件、18万円まで" },
    { name: "大手町まで近い", question: "9万円以下のワンルームか1Kで、大手町までできるだけ近いところ" },
    { name: "初期費用を抑える", question: "初期費用は25万円まで、礼金なし" },
    { name: "難しい条件", question: "渋谷区で犬と暮らせる、寝室2部屋以上の物件、30万円以下" },
  ],

  homes: (n) => `${count(n)}件の物件`,
  goodFits: (n) => `ぴったり${count(n)}件`,
  closest: (n) => `希望に近い${count(n)}件`,
  matches: (n) => `該当物件${count(n)}件`,
  ofMatches: (n) => `該当${count(n)}件中`,
  ofHomes: (n) => `全${count(n)}件中`,
  nothing: "すべての条件に合う物件はありません",
  show: (what) => `${what}を表示`,
  noneToShow: "合う物件がありません",
  weakerFits: "マッチ度が低めの物件",
  bestFits: "マッチ度が高い物件",
  sorting: (what) => `${what}を並べ替えています。`,
  sortAll: (n) => `該当する${count(n)}件すべてを並べ替える`,
  showWeaker: (n) => `マッチ度が低めの物件をあと${count(n)}件表示`,
  showMore: (n, left) => `さらに${n}件表示（残り${count(left)}件）`,
  loosen: {
    hopeless: "すべての条件に合う物件はありません。どれか一つを外しても見つかりません。",
    few: "条件に合う物件がわずかです。一つ外すと増えます：",
    none: "すべての条件に合う物件はありません。一つ外すと見つかります：",
  },
};
