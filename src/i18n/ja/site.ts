import { RATE_DATE, YEN_PER_DOLLAR } from "../currency.ts";
import type { Words } from "../index.ts";
import { format } from "./format.ts";

export const site: Words["site"] = {
  pages: "ページ",
  staff: {
    link: "仲介会社向け",
    title: "チャットアプリで仕事を進める賃貸仲介会社｜東京賃貸検索デモ",
    description: "賃貸仲介会社のスタッフが、MCPで社内システムにつないだチャットアプリひとつで仕事を進めるアイデアです。人物と物件はすべて架空です。",
  },
  about: {
    link: "このデモについて",
    title: "このデモについて｜東京賃貸検索デモ",
    description: "この賃貸検索デモの構成、AIが行うことと行わないこと、1,500件の架空の物件を作った方法を説明します。",
  },
  skip: "本文へ移動",
  settings: {
    title: "設定",
    language: "言語",
    currency: "通貨",
    currencies: { yen: "¥ 円", usd: "$ ドル" },
    theme: "テーマ",
    themes: { auto: "自動", light: "ライト", dark: "ダーク" },
    rate: `1ドル＝${YEN_PER_DOLLAR}円で換算（${format.date(RATE_DATE)}のレート）`,
  },
  footer: "サンプルデータを使ったデモです。物件はすべて架空です。",
  aboutLong: "このデモについて",
  staffLong: "仲介会社でのAIの使い方",
};
