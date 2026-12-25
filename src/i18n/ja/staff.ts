import type { Format } from "../en/format.ts";
import { staff as english, type StaffWords } from "../en/staff.ts";

const systems: StaffWords["systems"] = {
  homes: "物件",
  network: "業者間サイト",
  viewings: "内見と鍵",
  applications: "入居申込",
  email: "メール",
  calendar: "カレンダー",
};

/** `letters`: the messages of the English page. They stay as they are sent: to Emma in English, and to the management company in Japanese. */
const scenes = ({ price }: Format, [enquiry, viewings, application]: StaffWords["scenes"][number]["letter"][]): StaffWords["scenes"] => [
  {
    day: "月曜日",
    name: "問い合わせに返信",
    ask: "エマさんに合う物件を探して、返信の下書きを作ってください。",
    email: `3月に猫と引っ越します。渋谷まで35分以内、月${price(200_000)}までの静かな1LDKはありますか？`,
    calls: [
      ["get_message", "エマさんのメールを確認", "email"],
      ["search_listings", "物件を検索", "homes"],
      ["check_availability", "募集状況を確認", "network"],
    ],
    say: "条件に合う物件は7件です。特にお勧めの3件はこちらです。",
    shows: "homes",
    letter: { ...enquiry, to: "エマさんへの返信（英語）" },
    approve: { tool: "send_email", system: "email", title: "エマさんにメールを送ってもよいですか？", done: "エマさんに送信しました。" },
  },
  {
    day: "火曜日",
    name: "内見の手配",
    ask: "エマさんが土曜日に3件とも内見したいそうです。",
    calls: [
      ["check_availability", "募集状況を確認", "network"],
      ["find_free_times", "土曜日の予定を確認", "calendar"],
      ["get_key_instructions", "鍵の受け取り方を確認", "viewings"],
    ],
    say: "ドリフトクラウドガーデンズは、今朝ほかの方の申込が入りました。自社の広告は取り下げましょう。残りの2件は内見できます。",
    shows: [
      { at: "10:30", title: "クレイホイッスルハイツ", note: "現地のキーボックス" },
      { at: "12:15", title: "ロストミトンコーナー", note: "管理会社で名刺を渡して鍵を借りる" },
      { title: "ドリフトクラウドガーデンズ", note: "申込あり", state: "gone" },
    ],
    letter: { ...viewings, to: "1件目の管理会社への内見依頼" },
    approve: { tool: "request_viewings", system: "viewings", title: "2件の内見を依頼してもよいですか？", done: "2件の内見を依頼しました。" },
  },
  {
    day: "翌週",
    name: "申込書類の確認",
    ask: "エマさんの申込書類はそろっていますか？",
    calls: [
      ["read_documents", "書類を確認", "applications"],
      ["get_requirements", "保証会社の必要書類と照合", "applications"],
      ["draft_form", "日本語の申込書を下書き", "applications"],
    ],
    say: "ほぼそろっています。日本語の申込書は下書き済みです。確認が必要なのは2点です。",
    shows: [
      { title: "パスポート" },
      { title: "内定通知書" },
      { title: "ミドルネーム", note: "パスポートにあり、申込書になし", state: "open" },
      { title: "日本在住の緊急連絡先", note: "未記入", state: "open" },
    ],
    letter: { ...application, to: "エマさんへの連絡（英語）" },
    approve: { tool: "send_email", system: "email", title: "エマさんにメールを送ってもよいですか？", done: "エマさんに送信しました。入居審査は、保証会社と貸主が行います。" },
  },
];

export const staff = (format: Format): StaffWords => ({
  heading: "問い合わせから入居申込まで、チャット画面ひとつで",
  lead: "調べものと下書きはAI、確認と判断は人が行います。",
  day: {
    label: "チャットアプリで進める、あるお客様への対応",
    app: "チャットアプリ",
    picture: "イメージ図",
    newChat: "新規チャット",
    recents: "最近",
    user: "愛子",
    used: (n) => `ツールを${n}件使用`,
    real: "実際に動作",
    loading: "物件を検索しています…",
    failed: "物件を読み込めませんでした。ページを再読み込みしてください。",
    away: (stop, minutes) => `${stop}まで${minutes}`,
    allow: "今回だけ許可",
    deny: "許可しない",
    denied: "何も送信していません。",
    again: "月曜日からもう一度見る",
    agency: ["会社のシステム", "1つのMCPサーバーを経由"],
    readyMade: ["メールとカレンダー", "既製のコネクタ"],
    dashed: "点線：アイデア（未実装）",
    note: "構想段階のイメージで、人物は架空です。このページでAIは動いておらず、実際に動くのは物件検索だけです。",
  },
  scenes: scenes(
    format,
    english(format).scenes.map(({ letter }) => letter),
  ),
  systems,
  points: [
    { glyph: "yes", title: "承認なしには送信しない", text: "AIは送信の前に必ず確認します。だれが何をできるかは、会社のサーバーが確認します。" },
    { glyph: "person", title: "決めるのは人", text: "契約前の重要事項説明は、法律により宅地建物取引士が行います。" },
    { glyph: "steps", title: "小さく始める", text: "まずは物件検索から。パスポートなどの書類は、AIの契約と個人情報保護法を確認してから扱います。" },
  ],
});
