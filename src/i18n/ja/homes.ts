import type { Reason } from "~/domain/engine/index.ts";
import type { Format } from "../en/format.ts";
import type { Names, Words } from "../index.ts";
import { wishes } from "./filters.ts";
import { eki, format } from "./format.ts";
import { FEATURES } from "./names.ts";

const { duration, size } = format;
const feature = (name: string) => FEATURES[name] ?? name;
const NOISE = { road: "幹線道路のそば", rail: "線路のそば", crowd: "にぎやかなエリア" };

/** The line in brackets would only confuse here: 浅草（つくばエクスプレス） as 浅草駅. */
const shortStop = (name: string, names: Names) => eki(names.station(name).replace(/（.*/, ""));

function reason(r: Reason, names: Names): string {
  switch (r.kind) {
    case "near":
      return `${shortStop(r.station, names)}（${r.wishes.map((w) => wishes[w]).join("・")}）まで${r.on_foot ? "徒歩" : "電車で"}${r.minutes}分`;
    case "quiet": {
      const facts = [r.rail_m === null ? "" : `線路から${r.rail_m}m`, r.road_m === null ? "" : `幹線道路から${r.road_m}m`].filter(Boolean);
      return `静かな立地（${facts.join("、") || "近くに幹線道路なし"}）`;
    }
    case "fairly quiet":
      return "まずまず静か";
    case "noisy":
      return `あまり静かではない（${NOISE[r.by]}）`;
    case "water":
      return r.metres < 20 ? "水辺のすぐそば" : `水辺まで${r.metres}m`;
    case "river":
      return "川の近く";
    case "no water":
      return "水辺は近くにない";
    case "family":
      return "ファミリー向けのエリア";
    case "not family":
      return "ファミリー向けのエリアではない";
    case "commute":
      return `${names.stop(r.to)}まで${r.minutes}分`;
    case "cheap":
      return `全物件の${r.percent}%より安い`;
    case "not cheap":
      return "安いほうではない";
    case "size":
      return `広さ${size(r.m2)}`;
    case "built":
      return `${r.year}年築`;
    case "walk":
      return `駅徒歩${r.minutes}分`;
    case "view":
      return feature("sea or river view");
    case "high floor":
      return `高めの階（${r.floor}階）`;
    case "not high":
      return "高層階ではない";
  }
}

const HOW = { trip: "電車で", walk: "徒歩", bike: "自転車で" };

export const homes = ({ exact, price }: Format): Words["homes"] => ({
  fit: (percent) => `マッチ度${percent}%`,
  reason,
  way({ to, how, minutes, or }, names, short) {
    const name = "station" in to ? names.stop(to.station) : (to.place.place ?? "指定地点");
    const other = or && !short ? `（${HOW[or.how]}${or.minutes}分）` : "";
    return `${name}まで${HOW[how]}${duration(minutes)}${other}`;
  },
  // The code says it all to a Japanese reader.
  layout: ({ layout }) => [layout === "1R" ? "ワンルーム" : layout, ""],
  layoutAndSize: (layout, m2) => `${layout}・${size(m2)}`,
  layoutMeaning: () => "",
  built: (year) => `${year}年築`,
  listed: (date) => `${format.day(date)}掲載`,
  walkTo: (minutes, station) => `${eki(station)} 徒歩${minutes}分`,
  address: (area, minutes, station) => [`${area} `, eki(station), ` 徒歩${minutes}分`],
  month: { wide: "／月（管理費込）", thin: "／月" },
  aMonth: (cost) => `月額${price(cost)}`,
  toMoveIn: (cost) => `初期費用 ${exact(cost)}`,
  terms(key, deposit) {
    if (key) return deposit ? "敷金・礼金を含む" : "礼金を含む・敷金なし";
    return deposit ? "礼金なし" : "敷金・礼金なし";
  },
  rent: (rent, fee) => `賃料${exact(rent)}、管理費${exact(fee)}`,
  pets: {
    none: { card: "", full: "", compare: "不可" },
    "small dog or cat": { card: "ペット可", full: "小型犬・猫可", compare: "小型犬・猫" },
    "small dog only": { card: "小型犬のみ可", full: "小型犬のみ可", compare: "小型犬" },
    "cat only": { card: "猫のみ可", full: "猫のみ可", compare: "猫" },
  },
  furnished: "家具付き",
  parking: {
    none: "",
    "space for a fee": "",
    "space included": "駐車場込み",
    "carport included": "カーポート付き",
    "built-in garage": "ガレージ付き",
  },
  parkingFee: (fee, full) => `駐車場 ${full ? "月額" : "+"}${exact(fee)}`,
  about: { concrete: "マンション（鉄筋コンクリートなど）", wood: "アパート（木造・軽量鉄骨）", house: "一戸建て" },
  features: (list) => list.map(feature).join("、"),
  feature,
  lines: (station, lines) => `${eki(station)}の路線：${lines.join("、")}`,
  sentences: (list) => list.map((s) => `${s}。`).join(""),

  buttons: { view3d: "3Dで見る", compare: "比較", comparing: "比較中", map: "地図で見る" },
  view3dOf: (building) => `${building}を3Dで見る`,
  compareOf: (building, on) => `${building}を${on ? "比較中" : "比較に追加"}`,
  mapOf: (building) => `${building}を地図で見る`,

  whyFit: (percent) => `マッチ度${percent}%の内訳`,
  ofTen: (n) => `10点中${n}点`,
  fitNote: (most, relative) =>
    `「重視すること」で選んだ項目だけを採点しています。家賃などの絞り込み条件は点数に入りません。弱い項目が一つあると、全体の点数が下がります。${
      most.length ? `ここでは${most.join("と")}を最も重視しています。` : ""
    }${relative.length ? `${relative.join("と")}は、条件に合うほかの物件と比べた点数です。` : ""}`,

  gettingTo: (place) => `${place}までのアクセス`,
  point: "指定地点",
  byTrain: "電車",
  byTrainNote: "玄関から駅まで、待ち時間込み",
  onFoot: "徒歩",
  byBike: "自転車",
  estimates: "所要時間はすべて目安です。",
  moveInCost: "初期費用",
  moveIn: {
    first_month: ["初月の賃料", "賃料と管理費"],
    deposit: ["敷金（預け金）", "退去時に、清掃・修繕費を差し引いて返金"],
    key_money: ["礼金（返金なし）", "貸主に一度だけ支払うお金"],
    agency_fee_with_tax: ["仲介手数料（税込）", "契約を仲介する不動産会社に一度だけ支払う手数料"],
    guarantor_estimate: ["保証会社利用料（目安）", "家賃を払えないときに立て替える会社の費用"],
    locks_and_insurance_estimate: ["鍵交換・保険料（目安）", "鍵の交換と、火災・水漏れの保険"],
  },
  total: "合計",
  // An apartment on two levels is a メゾネット: 階建て is said of a whole building.
  floorsInside: (n, house) => (house ? `${n}階建て` : "メゾネット"),
  theHome: "物件の概要",
  floors: "階数",
  floorsIn: (n) => `${n}階建て`,
  floor: "所在階",
  floorOf: (floor, floors) => `${floor}階（${floors}階建て）`,
  elevator: "エレベーター",
  yes: "あり",
  no: "なし",
  bath: "バス・トイレ",
  bathSeparate: "別",
  bathTogether: "同室",
  availableFrom: "入居可能日",
  listedOn: "掲載日",
  nearby: "周辺環境",
  goodToKnow: "そのほかの情報",
  sample: (id) => `サンプル物件 ${id}`,
  furnitureNote: {
    furnished: "家具はサンプルです。段差・浴槽・家具の高さは実測値ではありません。",
    empty: "家具は広さの目安です。この物件に家具は付いていません。段差や浴槽の高さは実測値ではありません。",
  },

  gallery: {
    label: "この物件の画像",
    plan: ["間取り図", "間取り"],
    n: ["北側から", "北"],
    ne: ["北東側から", "北東"],
    e: ["東側から", "東"],
    se: ["南東側から", "南東"],
    s: ["南側から", "南"],
    sw: ["南西側から", "南西"],
    w: ["西側から", "西"],
    nw: ["北西側から", "北西"],
    all: ["全フロア", "全体"],
    rooms: {
      l: ["リビングダイニング", "リビング"],
      eatIn: ["ダイニングキッチン", "DK"],
      studio: ["洋室", "洋室"],
      r: ["洋室", "洋室"],
      t: ["和室", "和室"],
      k: ["キッチン", "キッチン"],
      b: ["浴室", "浴室"],
      u: ["浴室", "浴室"],
    },
    numbered: (room, n) => `${room}${n}`,
    previous: "前の画像",
    next: "次の画像",
    before: "左へスクロール",
    after: "右へスクロール",
    explore: "3Dで見る",
    no3d: "このブラウザでは3D画像を表示できないため、間取り図だけを表示しています。",
    note: (furniture) => `間取り図から作った3Dモデルの画像です。${furniture}`,
  },

  shortlist: {
    copy: "候補をコピー",
    copied: "コピーしました。メッセージに貼り付けられます。",
    failed: "ブラウザの設定により、コピーできませんでした。",
    heading: (n) => `賃貸物件の候補${n}件（デモのため、物件はすべて架空です）`,
    home: (name, layout, monthly, station) => `・${name}：${layout}、月額${price(monthly)}、${eki(station)}`,
  },
  compare: {
    title: "物件を比較",
    button: "比較する",
    clear: "クリア",
    remove: "外す",
    house: (layout) => `一戸建て・${layout}`,
    onFloor: (floor, layout) => `${floor}階・${layout}`,
    pickOne: "もう1件選んでください",
    homes: (n) => `${n}件`,
    announce: (n) => (!n ? "比較する物件はありません。" : n < 2 ? "比較するには、もう1件選んでください。" : `${n}件を比較できます。`),
    full: (most) => `比較できるのは${most}件までです。先に1件外してください。`,
    note: "各行で最も良いものにチェックを付けています。「2年間の実質月額」は、戻らない費用を2年間に割り振った金額です。敷金は全額戻り、更新料はかからないものとして計算しています。",
    where: "場所",
    place: (area, station) => `${area}・${eki(station)}`,
    fit: "マッチ度",
    percent: (n) => `${n}%`,
    monthly: "月額（管理費込）",
    moveIn: "初期費用",
    real: "2年間の実質月額",
    size: "専有面積",
    layout: "間取り",
    built: "築年",
    year: (year) => `${year}年`,
    bathTogether: "同室",
    pets: "ペット",
    available: "入居可能日",
    walkToStation: "駅からの徒歩",
    to: (station) => `${station}まで`,
    walkTo: (place) => `${place}まで徒歩`,
    cycleTo: (place) => `${place}まで自転車`,
  },
});
