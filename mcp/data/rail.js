// Rail knowledge layered on top of the open station database: English line names, speeds,
// express services, lines that run through onto each other, and what areas are known for.
export const LINES = {
  11301: "Tokaido", 11302: "Yamanote", 11303: "Nambu", 11304: "Tsurumi", 11305: "Musashino", 11306: "Yokohama", 11307: "Negishi", 11308: "Yokosuka", 11309: "Sagami", 11312: "Chuo Rapid", 11313: "Chuo-Sobu", 11314: "Sobu Rapid", 11315: "Ome", 11316: "Itsukaichi", 11317: "Hachiko", 11319: "Utsunomiya", 11320: "Joban", 11321: "Saikyo", 11322: "Kawagoe", 11323: "Takasaki", 11324: "Sotobo", 11325: "Uchibo", 11326: "Keiyo", 11327: "Narita", 11332: "Keihin-Tohoku", 11333: "Shonan-Shinjuku", 11343: "Ueno-Tokyo",
  21001: "Tobu Tojo", 21002: "Tobu Skytree", 21003: "Tobu Nikko", 21004: "Tobu Urban Park", 21005: "Tobu Kameido", 21006: "Tobu Daishi", 22001: "Seibu Ikebukuro", 22003: "Seibu Yurakucho", 22004: "Seibu Toshima", 22005: "Seibu Sayama", 22007: "Seibu Shinjuku", 22008: "Seibu Haijima", 22009: "Seibu-en", 22010: "Seibu Kokubunji", 22011: "Seibu Tamako", 22012: "Seibu Tamagawa", 23001: "Keisei", 23002: "Keisei Oshiage", 23003: "Keisei Kanamachi", 23004: "Keisei Chiba", 23005: "Keisei Chihara", 23007: "Keisei Matsudo",
  24001: "Keio", 24002: "Keio Sagamihara", 24003: "Keio Takao", 24006: "Keio Inokashira", 25001: "Odakyu", 25002: "Odakyu Enoshima", 25003: "Odakyu Tama", 26001: "Tokyu Toyoko", 26002: "Tokyu Meguro", 26003: "Den-en-toshi", 26004: "Oimachi", 26005: "Ikegami", 26006: "Tokyu Tamagawa", 26007: "Setagaya", 26008: "Kodomonokuni", 26009: "Tokyu Shin-Yokohama", 27001: "Keikyu", 27002: "Keikyu Airport", 27003: "Keikyu Daishi", 27004: "Keikyu Zushi",
  28001: "Ginza", 28002: "Marunouchi", 28003: "Hibiya", 28004: "Tozai", 28005: "Chiyoda", 28006: "Yurakucho", 28008: "Hanzomon", 28009: "Namboku", 28010: "Fukutoshin", 29001: "Sotetsu", 29002: "Sotetsu Izumino", 29003: "Sotetsu Shin-Yokohama",
  99301: "Oedo", 99302: "Asakusa", 99303: "Mita", 99304: "Shinjuku", 99305: "Toden Arakawa tram", 99307: "Saitama Railway", 99309: "Tsukuba Express", 99310: "Minatomirai", 99311: "Yurikamome", 99316: "Yokohama Blue", 99317: "Seaside", 99321: "New Shuttle", 99331: "Chiba Monorail 1", 99332: "Chiba Monorail 2", 99333: "Ryutetsu", 99334: "Tama Monorail", 99336: "Tokyo Monorail", 99337: "Rinkai", 99338: "Toyo Rapid", 99340: "Hokuso", 99342: "Nippori-Toneri Liner", 99343: "Yokohama Green",
};
// Cruising speed in km/h and minutes lost per stop.
export function pace(code) {
  if (code === 11333) return [70, 1.4];
  if ([11301, 11308, 11314, 11319, 11323, 11343, 11320].includes(code)) return [82, 1.2];
  if (code === 99309) return [92, 1.1];
  if ([99305, 26007, 99311, 99317, 99321, 99331, 99332, 99334, 99342, 99333].includes(code)) return [38, 0.8];
  if (code >= 11302 && code < 11400) return [66, 0.95];
  if ((code >= 28001 && code <= 28010) || (code >= 99301 && code <= 99304)) return [50, 0.85];
  return [58, 0.95];
}
// Stopping patterns that skip stations: [line, name, stops]
export const EXPRESS = [
  [26001, "Tokyu Toyoko", "渋谷 中目黒 自由が丘 武蔵小杉 菊名 横浜"],
  [26002, "Tokyu Meguro", "目黒 武蔵小山 大岡山 田園調布 武蔵小杉 日吉"],
  [26003, "Den-en-toshi", "渋谷 三軒茶屋 二子玉川 溝の口 鷺沼 たまプラーザ あざみ野 青葉台 長津田 南町田グランベリーパーク 中央林間"],
  [26004, "Oimachi", "大井町 旗の台 大岡山 自由が丘 二子玉川 溝の口"],
  [25001, "Odakyu", "新宿 代々木上原 下北沢 登戸 新百合ヶ丘 町田 相模大野 海老名"],
  [25001, "Odakyu", "新宿 代々木上原 下北沢 経堂 成城学園前 登戸 向ヶ丘遊園 新百合ヶ丘 町田 相模大野"],
  [24001, "Keio", "新宿 笹塚 明大前 千歳烏山 調布 府中 分倍河原 聖蹟桜ヶ丘 高幡不動 北野 京王八王子"],
  [24002, "Keio Sagamihara", "調布 京王稲田堤 京王永山 京王多摩センター 南大沢 橋本"],
  [24006, "Keio Inokashira", "渋谷 下北沢 明大前 永福町 久我山 吉祥寺"],
  [22001, "Seibu Ikebukuro", "池袋 石神井公園 ひばりヶ丘 所沢 小手指 入間市 飯能"],
  [22007, "Seibu Shinjuku", "西武新宿 高田馬場 鷺ノ宮 上石神井 田無 花小金井 小平 久米川 東村山 所沢 新所沢 狭山市 本川越"],
  [21001, "Tobu Tojo", "池袋 成増 和光市 朝霞台 志木 ふじみ野 川越 川越市"],
  [21002, "Tobu Skytree", "浅草 とうきょうスカイツリー 曳舟 北千住 西新井 草加 新越谷 越谷 せんげん台 春日部"],
  [23001, "Keisei", "日暮里 青砥 京成高砂 京成八幡 京成船橋 京成津田沼 八千代台 勝田台"],
  [27001, "Keikyu", "泉岳寺 品川 京急蒲田 京急川崎 横浜 上大岡 金沢文庫 金沢八景"],
  [11312, "Chuo Rapid", "東京 神田 御茶ノ水 四ツ谷 新宿 中野 三鷹 国分寺 立川 日野 豊田 八王子 西八王子 高尾"],
  [29001, "Sotetsu", "横浜 西谷 二俣川 大和 海老名"],
  [28004, "Tozai", "東陽町 浦安 西船橋"],
  [99309, "Tsukuba Express", "秋葉原 新御徒町 浅草 北千住 南流山 流山おおたかの森 柏の葉キャンパス"],
  [11332, "Keihin-Tohoku", "田端 上野 秋葉原 東京 浜松町 田町 品川"],
];
// Trains run straight through between these lines, so changing costs almost nothing.
export const THROUGH = [[26001, 99310], [26001, 28010], [21001, 28010], [21001, 28006], [22001, 22003], [22003, 28006], [22003, 28010], [26003, 28008], [28008, 21002], [25001, 28005], [28005, 11320], [26002, 28009], [26002, 99303], [28009, 99307], [28004, 11313], [28004, 99338], [24001, 99304], [23001, 23002], [23002, 99302], [99302, 27001], [27001, 27002], [27001, 27004], [28003, 21002], [29002, 29001], [29003, 29001], [29003, 26009], [26009, 26001], [26009, 26002], [24001, 24002], [23001, 23004], [23004, 23005], [23001, 99340], [11332, 11307], [11307, 11306], [99337, 11321], [11321, 11322], [25001, 25003], [25001, 25002], [11319, 11343], [11323, 11343], [11343, 11301], [11320, 11343], [11314, 11308], [11315, 11312], [21003, 21002], ];
// Tourist, office, port and airport stops where almost nobody rents.
export const NO_HOMES = "東京 大手町 霞ケ関 国会議事堂前 桜田門 二重橋前 日比谷 有楽町 銀座 銀座一丁目 東銀座 永田町 国際展示場 東京ビッグサイト 青海 テレコムセンター 東京国際クルーズターミナル 市場前 流通センター 整備場 昭和島 新整備場 天空橋 大井競馬場前 新木場 羽田空港第１ターミナル 羽田空港第２ターミナル 羽田空港第３ターミナル 羽田空港第１・第２ターミナル 海芝浦 新芝浦 浅野 安善 武蔵白石 浜川崎 昭和 扇町 大川 弁天橋 産業振興センター 福浦 市大医学部 幸浦 八景島 海の公園南口 海の公園柴口 南部市場 鳥浜 並木北 府中競馬正門前 多摩動物公園 西武球場前 遊園地西 西武園ゆうえんち 高尾山口 明治神宮前 高輪ゲートウェイ リゾートゲートウェイ・ステーション 東京ディズニーランド・ステーション ベイサイド・ステーション 東京ディズニーシー・ステーション こどもの国 舞浜 八丁堀 越中島".split(" ");
// What areas are known for, by station. "family" also comes from the figures; "quiet" is worked out per home in engine.js.
export const VIBES = {
  nightlife: "銀座 新橋 有楽町 恵比寿 中目黒 三軒茶屋 下北沢 高田馬場 四谷三丁目 新宿三丁目 五反田 中野 高円寺 大塚 蒲田 浅草 渋谷 新宿 池袋 六本木 錦糸町 北千住 赤羽 吉祥寺 荻窪 阿佐ケ谷 神泉 学芸大学 祐天寺 横浜 関内 日ノ出町 桜木町 川崎 京急川崎 武蔵小杉 溝の口 立川 町田 大宮 川口 西川口 柏 船橋 千葉 十条 大井町 大森 門前仲町 人形町 新大久保 大久保 上野 御徒町 自由が丘 西荻窪 八王子 調布 登戸 向ヶ丘遊園 鶴見",
  cafes: "麻布十番 恵比寿 代々木上原 神楽坂 四谷三丁目 中目黒 学芸大学 自由が丘 三軒茶屋 下北沢 根津 千駄木 蔵前 清澄白河 西荻窪 代官山 代々木公園 代々木八幡 祐天寺 奥沢 二子玉川 吉祥寺 三鷹 国立 谷中 日暮里 白楽 妙蓮寺 大倉山 元町・中華街 石川町 日本大通り 駒沢大学 池尻大橋 桜新町 経堂 豪徳寺 松陰神社前 高円寺 阿佐ケ谷 参宮橋 表参道 外苑前 北参道 鎌倉 川越 本川越 新丸子 元住吉 梅ヶ丘 都立大学 牛込神楽坂 森下 人形町 湯島 本郷三丁目",
  riverside: "中目黒 池尻大橋 二子玉川 二子新地 高津 新丸子 多摩川 田園調布 和泉多摩川 登戸 稲田堤 京王稲田堤 京王多摩川 蔵前 浅草 両国 浅草橋 清澄白河 森下 水天宮前 豊洲 月島 勝どき 晴海 とうきょうスカイツリー 本所吾妻橋 押上 天王洲アイル 品川シーサイド 青物横丁 田町 芝浦ふ頭 三田 北千住 千住大橋 南千住 赤羽岩淵 浮間舟渡 戸田公園 平井 東大島 葛西臨海公園 江戸川 市川 国府台 矢切 浦安 新浦安 妙典 行徳 新高島 横浜 日本大通り 元町・中華街 馬車道 桜木町 川崎 六郷土手 武蔵小杉 鹿島田 海浜幕張 検見川浜 稲毛海岸 新子安 関内 石川町 日ノ出町 黄金町 高島町 みなとみらい 神奈川 鶴見 聖蹟桜ヶ丘 南流山",
  green: "広尾 新宿御苑前 芝公園 舎人公園 千葉公園 芦花公園 清水公園 野島公園 代々木上原 代々木公園 参宮橋 二子玉川 茗荷谷 護国寺 清澄白河 木場 井の頭公園 吉祥寺 三鷹台 三鷹 石神井公園 光が丘 練馬春日町 上野毛 等々力 用賀 砧 成城学園前 駒沢大学 田園調布 多摩川 葛西臨海公園 小岩 金町 国立 小金井 武蔵小金井 花小金井 小平 多磨 多磨霊園 京王永山 京王多摩センター 南大沢 稲城長沼 若葉台 向ヶ丘遊園 生田 新百合ヶ丘 たまプラーザ 青葉台 センター南 センター北 仲町台 新横浜 岸根公園 根岸 山手 石川町 三ツ沢上町 三ツ沢下町 上永谷 舞岡 二俣川 戸田公園 大宮公園 北浦和 航空公園 新所沢 柏の葉キャンパス 新鎌ヶ谷 海浜幕張 検見川浜 稲毛海岸 葛西 王子 飛鳥山 西ヶ原 駒込 六義園 国分寺 昭島 拝島 砂川七番 泉体育館",
  shopping: "銀座 有楽町 明治神宮前 表参道 麻布十番 恵比寿 笹塚 高田馬場 自由が丘 下北沢 二子玉川 豊洲 武蔵小山 中野 高円寺 蒲田 戸越銀座 戸越 十条 赤羽 大山 北千住 錦糸町 亀戸 吉祥寺 立川 立川北 町田 八王子 調布 府中 聖蹟桜ヶ丘 京王多摩センター 南町田グランベリーパーク たまプラーザ 青葉台 センター北 センター南 港北 綱島 武蔵小杉 溝の口 武蔵溝ノ口 川崎 横浜 上大岡 戸塚 東戸塚 二俣川 三ツ境 鶴見 新横浜 元住吉 大宮 さいたま新都心 浦和 川口 越谷レイクタウン 新越谷 草加 川越 志木 ふじみ野 所沢 柏 流山おおたかの森 松戸 船橋 南船橋 津田沼 新津田沼 市川 本八幡 千葉 海浜幕張 蘇我 葛西 西葛西 小岩 新小岩 練馬 光が丘 成増 大泉学園 荻窪 阿佐ケ谷 三軒茶屋 経堂 大井町 大森 目黒 五反田 池袋 新宿 渋谷 上野 錦糸町 北戸田 新三郷",
  "old-town": "神楽坂 根津 千駄木 本駒込 白山 浅草 田原町 入谷 三ノ輪 大塚 巣鴨 庚申塚 谷中 日暮里 月島 佃 人形町 門前仲町 両国 森下 向島 東向島 曳舟 京成曳舟 八広 押上 本所吾妻橋 町屋 三河島 柴又 京成金町 立石 京成立石 金町 堀切 お花茶屋 池上 戸越銀座 十条 東十条 王子 雑司が谷 早稲田 面影橋 川越 本川越 川越市 西川越 白楽 弘明寺 蒔田 黄金町 横浜橋 国府台 北品川 新馬場 品川 青物横丁 深川 大山 板橋区役所前",
  international: "麻布十番 広尾 神楽坂 六本木 六本木一丁目 白金台 白金高輪 赤坂 乃木坂 表参道 代官山 恵比寿 新大久保 西葛西 高田馬場 元町・中華街 石川町 山手 日本大通り 飯田橋 麹町 半蔵門 目黒 西川口 蕨 用賀 二子玉川 新宿 大久保 天王洲アイル 勝どき 豊洲 本牧 福生 八潮 行徳",
};
// Station names whose usual English spelling the kana rules get wrong or run together.
export const NAMES = {
  "高輪ゲートウェイ": "Takanawa Gateway", "たまプラーザ": "Tama-Plaza", "センター北": "Center-Kita", "センター南": "Center-Minami", "さいたま新都心": "Saitama-Shintoshin", "南町田グランベリーパーク": "Minami-Machida Grandberry Park", "柏の葉キャンパス": "Kashiwanoha-campus", "流山おおたかの森": "Nagareyama-otakanomori", "流山セントラルパーク": "Nagareyama-centralpark", "とうきょうスカイツリー": "Tokyo Skytree", "越谷レイクタウン": "Koshigaya-Laketown", "京王多摩センター": "Keio-tama-center", "小田急多摩センター": "Odakyu-Tama-Center", "多摩センター": "Tama-Center", "天王洲アイル": "Tennozu Isle", "品川シーサイド": "Shinagawa Seaside", "元町・中華街": "Motomachi-Chukagai", "日本大通り": "Nihon-odori", "御茶ノ水": "Ochanomizu", "新御茶ノ水": "Shin-ochanomizu",
  "羽田空港第１・第２ターミナル": "Haneda Airport Terminal 1-2", "羽田空港第３ターミナル": "Haneda Airport Terminal 3", "羽田空港第１ターミナル": "Haneda Airport Terminal 1", "羽田空港第２ターミナル": "Haneda Airport Terminal 2",
  "広尾": "Hiroo", "柏": "Kashiwa", "新柏": "Shin-Kashiwa", "北柏": "Kita-Kashiwa", "新河岸": "Shingashi", "蔵前": "Kuramae", "三越前": "Mitsukoshimae", "西武園": "Seibuen", "南平": "Minamidaira", "獨協大学前": "Dokkyodaigakumae", "新宿御苑前": "Shinjuku-gyoemmae", "新宿三丁目": "Shinjuku-sanchome", "新宿西口": "Shinjuku-nishiguchi", "スポーツセンター": "Sports Center", "東京テレポート": "Tokyo Teleport", "京王堀之内": "Keio-Horinouchi", "荒川七丁目": "Arakawa-nanachome", "大塚・帝京大学": "Otsuka Teikyo-daigaku", "中央大学・明星大学": "Chuo-daigaku Meisei-daigaku", "有明テニスの森": "Ariake-tennis-no-mori", "お台場海浜公園": "Odaiba-kaihinkoen", "府中本町": "Fuchu-Hommachi", "金沢文庫": "Kanazawa-bunko", "金沢八景": "Kanazawa-hakkei", "南鳩ヶ谷": "Minami-Hatogaya", "仲御徒町": "Naka-okachimachi", "上野御徒町": "Ueno-okachimachi", "馬喰横山": "Bakuro-yokoyama", "祖師谷大蔵": "Soshigaya-Okura", "西新井大師西": "Nishiaraidaishi-nishi", "都筑ふれあいの丘": "Tsuzuki-Fureai-no-Oka", "雪が谷大塚": "Yukigaya-otsuka", "大崎広小路": "Osaki-hirokoji", "地下鉄赤塚": "Chikatetsu-akatsuka", "地下鉄成増": "Chikatetsu-narimasu", "羽沢横浜国大": "Hazawa yokohama-kokudai",
  "新宿": "Shinjuku", "新橋": "Shimbashi", "新田": "Shinden", "新羽": "Nippa", "北野": "Kitano", "東京": "Tokyo", "東雲": "Shinonome", "西早稲田": "Nishi-waseda", "新富町": "Shintomicho", "北府中": "Kita-Fuchu", "南阿佐ケ谷": "Minami-asagaya", "麻布十番": "Azabu-juban", "赤羽橋": "Akabanebashi", "赤羽岩淵": "Akabane-iwabuchi", "白金高輪": "Shirokane-takanawa", "代々木上原": "Yoyogi-uehara", "代々木八幡": "Yoyogi-Hachiman", "二子玉川": "Futako-tamagawa", "二子新地": "Futako-shinchi", "清澄白河": "Kiyosumi-shirakawa", "本駒込": "Hon-komagome", "本八幡": "Moto-Yawata", "三ノ輪橋": "Minowabashi", "牛込神楽坂": "Ushigome-kagurazaka", "牛込柳町": "Ushigome-yanagicho", "落合南長崎": "Ochiai-minami-nagasaki", "学習院下": "Gakushuinshita", "溜池山王": "Tameike-sanno", "聖蹟桜ヶ丘": "Seiseki-sakuragaoka", "三ツ沢上町": "Mitsuzawa-kamicho", "三ツ沢下町": "Mitsuzawa-shimocho", "伊勢佐木長者町": "Isezaki-chojamachi", "祖師ヶ谷大蔵": "Soshigaya-Okura", "読売ランド前": "Yomiuriland-mae", "京王よみうりランド": "Keio-yomiuri-land", "本所吾妻橋": "Honjo-azumabashi", "上野広小路": "Ueno-hirokoji", "四ツ谷": "Yotsuya", "市ケ谷": "Ichigaya", "赤坂見附": "Akasaka-mitsuke", "青山一丁目": "Aoyama-itchome", "六本木一丁目": "Roppongi-itchome", "虎ノ門ヒルズ": "Toranomon Hills", "海浜幕張": "Kaihimmakuhari", "幕張豊砂": "Makuharitoyosuna", "北綾瀬": "Kita-ayase", "松戸新田": "Matsudo-Shinden", "東新宿": "Higashi-shinjuku", "西新宿": "Nishi-shinjuku", "西新宿五丁目": "Nishi-shinjuku-gochome", "南新宿": "Minami-Shinjuku", "北新宿": "Kita-Shinjuku", "西武新宿": "Seibu-Shinjuku", "東日本橋": "Higashi-nihombashi", "北新横浜": "Kita Shin-yokohama", "新横浜": "Shin-Yokohama", "南新橋": "Minami-Shimbashi",
};
