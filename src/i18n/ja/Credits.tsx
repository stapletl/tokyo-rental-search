import type { CreditsText } from "~/features/site/Footer.tsx";

export const Credits: CreditsText = ({ stations, roads, tiles }) => (
  <>
    独自に制作した試作品です。統計：REINS（東日本不動産流通機構）の賃貸成約データ、東京都、埼玉県、千葉県、横浜市、川崎市の公表データをもとに作成。駅：Seo-4d696b75氏の
    <a href={stations}>station_database</a>（CC BY-SA 4.0）を加工。地図：道路と河川は<a href={roads}>国土地理院</a>のデータ（<a href={tiles}>hfu</a>
    氏の公開版）、境界は国土交通省の国土数値情報を使用し、いずれも簡略化しています。川幅はおおよそのものです。地図の描画にはMapLibreを使用しています。3Dモデルは各間取り図からこのページ内で作り、three.jsで描画しています。色と家具は架空のものです。
  </>
);
