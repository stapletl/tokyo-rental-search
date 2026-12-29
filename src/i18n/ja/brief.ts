import type { Words } from "../index.ts";

export const brief: Words["brief"] = {
  view: () => "内見を申し込む",
  viewOf: (building) => `${building}の内見を申し込む`,
  ask: "スタッフに相談する",
  lead: "実際のサイトなら、この内容がスタッフに届きます。お返事するのはAIではなく、人です。",
  said: (words) => `「${words}」`,
  wants: "ご希望の条件",
  matters: "重視すること",
  open: "絞り込めない条件",
  toView: "内見したい物件",
  home: (layout, cost, walk) => `${layout}、${cost}、${walk}`,
  demo: "これはデモで、物件はすべて架空です。何も送信されず、連絡先もうかがいません。",
  next: "スタッフ側の画面を見る",
};
