import type { Words } from "../index.ts";
import { format } from "./format.ts";

export const assistant: Words["assistant"] = {
  problems: {
    off: "ここではAI検索が有効になっていないため、文章での検索は使えません。検索例、地図、絞り込みは使えます。",
    busy: "検索が集中しています。1分ほど待ってから、もう一度お試しください。",
    daily_limit: "このデモで本日使える文章検索の回数を超えました。検索例、地図、絞り込みは引き続き使えます。",
    refused: "AIがこのリクエストに応じませんでした。別の言い方でお試しください。",
    empty: "AIから回答がありませんでした。別の言い方でお試しください。",
    invalid: "リクエストを読み取れませんでした。ページを再読み込みして、もう一度お試しください。",
    failed: "検索できませんでした。もう一度試すか、絞り込みで条件を設定してください。",
  },
  reading: "ご希望を読み取っています…",
  found: (homes, good) => `${good ? "ぴったりの" : ""}物件が${format.count(homes)}件見つかりました。おすすめを選んでいます…`,
  nothing: "まだ見つかりません。どの条件を変えるとよいか調べています…",
  cutOff: "条件に合う物件はこちらです。コメントは途中で切れました。",
  stop: "中止",
  showAll: "すべて表示",
};
