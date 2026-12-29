import { RATE_DATE, YEN_PER_DOLLAR } from "../currency.ts";
import type { Words } from "../index.ts";
import { format } from "./format.ts";

export const site: Words["site"] = {
  pages: "ページ",
  staff: {
    link: "不動産会社向け",
    title: "チャットアプリで仕事を進める不動産会社｜東京賃貸検索デモ",
    description: "不動産会社の各チームが、MCPで社内システムにつないだチャットアプリひとつで仕事を進めるイメージをご紹介します。人物と物件はすべて架空です。",
  },
  about: {
    link: "このデモについて",
    title: "このデモについて｜東京賃貸検索デモ",
    description: "Logan Stapletonが制作した賃貸検索デモの構成、AIが行うことと行わないこと、1,500件の架空の物件を作った方法を説明します。",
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
  by: "制作：",
  builtBy: "制作：",
  portfolio: "ポートフォリオ",
  aboutLong: "このデモについて",
  staffLong: "不動産会社でのAIの使い方",
};
