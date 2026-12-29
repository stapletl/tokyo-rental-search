import type { Scene } from "~/features/staff/scenes.ts";
import type { Format } from "../en/format.ts";
import type { StaffWords } from "../en/staff.ts";

const systems: StaffWords["systems"] = {
  homes: "物件",
  network: "業者間サイト",
  requests: "ご希望条件",
  contracts: "契約",
  site: "サイトと記事",
  figures: "集計（個人名なし）",
  calendar: "カレンダー",
  email: "メール",
  messages: "社内チャット",
};
const sources: StaffWords["sources"] = { friends: "友人の紹介", guides: "自社の記事", listingSites: "物件サイト", ads: "広告" };

const teams: StaffWords["teams"] = {
  management: {
    name: "経営",
    user: "浩",
    about: "会社の状況を数字で確認します。",
    instructions: "まず数字、次にその意味を伝える。",
    scheduled: "毎月1日：集客の成果",
  },
  sales: {
    name: "営業",
    user: "愛子",
    about: "お客様に合う物件を探し、お待たせしないようにします。",
    instructions: "準備まで行う。お客様への連絡は人がする。",
    scheduled: "平日9:00：今日連絡するお客様",
  },
  listings: {
    name: "物件掲載",
    user: "健",
    about: "内容を確認したうえで、物件を掲載します。",
    instructions: "すべての内容を物件データと照合する。",
    scheduled: "毎晩：募集が終わった物件の広告",
  },
  marketing: {
    name: "マーケティング",
    user: "真理",
    about: "何が探されているかを調べ、合う物件を紹介します。",
    instructions: "件数だけを使う。個人名は調べない。",
    scheduled: "毎週月曜日：見つからなかった検索",
  },
};

const scenes = ({ price, count }: Format, manager: boolean): Scene[] => [
  {
    id: "client",
    name: "お客様への返信の準備",
    turns: [
      {
        ask: manager ? "愛子さんがエマさんに返信できるように、準備してください。" : "エマさんに返信する準備をしてください。",
        brief: {
          said: `猫と暮らせる静かな1LDK、月${price(200_000)}まで、渋谷まで35分以内、近くにジムがあるところ`,
          wants: ["猫可", "寝室1部屋", `月額${price(200_000)}以下`, "渋谷駅まで35分以内"],
          matters: ["静かさ", "通勤の近さ"],
          open: ["近くにジム"],
        },
        calls: [
          ["get_client", "エマさんのご希望を確認", "requests"],
          ["search_listings", "物件を検索", "homes"],
          ["check_homes", "募集状況を確認", "network"],
        ],
        say: "条件に合う物件は7件です。特にお勧めの3件はこちらで、どれもまだ募集中です。",
        shows: "homes",
      },
      {
        ask: "初期費用はいくらですか？",
        calls: [["compare_listings", "3件を比較", "homes"]],
        say: "いちばん高いのは、家賃が低めのドリフトクラウドガーデンズです。敷金と礼金がかかります。クレイホイッスルハイツは、どちらもかかりません。",
        shows: [
          { title: "クレイホイッスルハイツ", note: `初期費用 ${price(487_300)}`, sign: "homes" },
          { title: "ドリフトクラウドガーデンズ", note: `初期費用 ${price(528_900)}`, sign: "homes" },
          { title: "ロストミトンコーナー", note: `初期費用 ${price(372_750)}`, sign: "homes" },
        ],
      },
      {
        ask: "土曜日に内見の時間は取れますか？",
        calls: [["find_free_times", "愛子さんの土曜日の予定を確認", "calendar"]],
        say: "10:00から13:00まで空いています。エマさんへの返信用のメモです。",
        draft: {
          to: "メモ",
          lang: "ja",
          text: "クレイホイッスルハイツは3月1日から、ほかの2件は1月から入居できます。ジムのデータはないので、どんなジムをお探しか聞いてみてください。",
        },
        approve: {
          tool: "create_event",
          system: "calendar",
          title: "内見の予定をカレンダーに登録しますか？",
          makes: { title: "エマさんの内見", note: "1月9日（土）10:00〜13:00、愛子さんのカレンダー" },
          what: "予定を登録",
          done: "愛子さんのカレンダーに登録しました。エマさんにはまだ連絡していません。返信は、スタッフが行います。",
        },
      },
    ],
  },
  {
    id: "followUps",
    name: "今日連絡するお客様",
    turns: [
      {
        ask: manager ? "愛子さんは今日、誰に連絡するとよいですか？" : "今日は誰に連絡するとよいですか？",
        calls: [["list_follow_ups", "愛子さんのお客様を確認", "requests"]],
        say: "今日連絡が必要なお客様は5名です。いちばん長くお待ちなのはルーカスさんです。",
        shows: [
          { title: "ルーカスさん", note: "3日前に問い合わせ、未返信", sign: "look" },
          { title: "エマさん", note: "昨日問い合わせ、未返信", sign: "look" },
          { title: "遥さん", note: "明日内見、要確認", sign: "calendar" },
          { title: "グレースさん", note: "2日前に内見", sign: "requests" },
          { title: "ノアさん", note: "12日間連絡なし", sign: "requests" },
        ],
      },
      {
        ask: "まずルーカスさんから。合う物件はありますか？",
        calls: [
          ["get_client", "ルーカスさんのご希望を確認", "requests"],
          ["search_listings", "物件を検索", "homes"],
          ["check_homes", "募集状況を確認", "network"],
        ],
        say: "条件に合うワンルーム・1Kは46件です。特に割安な3件はこちらで、どれもまだ募集中です。",
        shows: "homes",
        draft: { to: "返信のためのメモ", lang: "ja", text: "入居希望日が書かれていないので、聞いてみてください。" },
      },
      {
        ask: "5名に連絡する時間を探してください。",
        calls: [["find_free_times", "愛子さんの午前の予定を確認", "calendar"]],
        say: "10:00から11:30まで空いています。",
        approve: {
          tool: "create_event",
          system: "calendar",
          title: "連絡の予定をカレンダーに登録しますか？",
          makes: { title: "お客様5名への連絡", note: "今日 10:00〜11:30、愛子さんのカレンダー" },
          what: "予定を登録",
          done: "愛子さんのカレンダーに登録しました。電話や返信は、スタッフが行います。",
        },
      },
    ],
  },
  {
    id: "newHome",
    name: "新着物件に合うお客様",
    turns: [
      {
        ask: manager ? "ウィンターオレンジパークレジデンスは、愛子さんのどのお客様に合いそうですか？" : "ウィンターオレンジパークレジデンスは、どのお客様に合いそうですか？",
        calls: [
          ["get_listing", "物件データを確認", "homes"],
          ["check_homes", "募集中かどうかを確認", "network"],
          ["match_clients", "愛子さんのお客様のご希望と照合", "requests"],
        ],
        say: "まだ募集中です。新着物件のお知らせを希望しているお客様のうち、3名に合います。",
        shows: [
          { title: "マテオさん", note: `上限より${price(15_000)}安い、新宿駅まで34分`, sign: "person" },
          { title: "由紀さん", note: `上限より${price(5_000)}安い、調布駅まで16分`, sign: "person" },
          { title: "プリヤさん", note: `上限より${price(25_000)}安い、立川駅まで28分`, sign: "person" },
          { title: "ほか1名", note: "新着物件のお知らせに同意していません", sign: "lock" },
        ],
      },
      {
        ask: "何を伝えるとよいですか？",
        say: "お客様への連絡はスタッフが行います。伝えるとよい点はこちらです。",
        draft: { to: "メモ", lang: "ja", text: "マテオさんのご希望どおり、新しい家具付きの物件です。由紀さんの猫も一緒に住めます。入居は2月15日からです。" },
      },
      {
        ask: "ほかにも合うお客様はいますか？",
        say: "ほかの担当者のお客様2名にも合います。わかるのは人数だけで、お名前は表示されません。",
        approve: {
          tool: "post_message",
          system: "messages",
          title: "社内チャットに投稿しますか？",
          makes: { title: "営業チーム宛て", note: "「ウィンターオレンジパークレジデンスはまだ募集中です。合うお客様はいますか？」" },
          what: "メッセージを投稿",
          done: "ほかの担当者が確認できるようになりました。お客様のお名前は含まれていません。",
        },
      },
    ],
  },
  {
    id: "ad",
    name: "新しい物件の掲載",
    turns: [
      {
        ask: "ウィンターオレンジパークレジデンスの広告文を書いてください。",
        calls: [
          ["get_listing", "物件データを確認", "homes"],
          ["get_last_ad", "前回の広告を確認", "site"],
          ["draft_ad", "英語と日本語で作成", "site"],
        ],
        say: "英語と日本語の広告文ができました。内容はすべて物件データと照合済みです。前回の広告と違う点が1つあります。",
        shows: [{ title: "間取り・築年・家具" }, { title: "駅からの徒歩" }, { title: "ペット", note: "データ：小型犬・猫可　前回の広告：不可", sign: "look" }],
      },
      {
        ask: "広告文を見せてください。",
        say: "日本語版です。英語版も同じ内容です。",
        draft: { to: "日本語の広告文", lang: "ja", text: "府中駅から徒歩5分、2024年築の家具付き1DKです。小型犬または猫と暮らせます。" },
      },
      {
        ask: "よさそうです。両方公開してください。",
        say: "前回から変わるのはペットの条件です。もう一度ご確認ください。",
        approve: {
          tool: "publish_ad",
          system: "site",
          title: "両方の広告を自社サイトに公開しますか？",
          makes: { title: "ウィンターオレンジパークレジデンス", note: "英語と日本語、小型犬・猫可" },
          what: "広告を公開",
          done: "両方の広告を公開しました。ペットの条件も新しくなっています。",
        },
      },
    ],
  },
  {
    id: "guide",
    name: "次の記事のテーマ",
    turns: [
      {
        ask: "次はどんな記事を書くとよいですか？",
        calls: [
          ["most_wanted", "見つからなかった検索を集計", "figures"],
          ["search_listings", "代わりになる物件を検索", "homes"],
        ],
        say: `先月は41人が、小型犬と暮らせる、寝室2つ以上、月${price(300_000)}までの物件を探していました。渋谷区では1件も見つかりません。`,
        shows: [
          { title: "渋谷区内", note: "0件", sign: "look" },
          { title: "渋谷駅まで40分以内", note: "11件、うち3件が世田谷区" },
        ],
      },
      {
        ask: "下書きを書いてください。",
        calls: [["draft_guide", "記事を下書き", "site"]],
        say: "英語と日本語で書きました。書き出しはこちらです。",
        draft: {
          to: "記事の書き出し",
          lang: "ja",
          text: "渋谷区で犬と暮らせる2LDKを探すのは、簡単ではありません。渋谷駅まで40分以内に広げると、選択肢が増えます。まずは世田谷区から見てみましょう。",
        },
      },
      {
        ask: "メールマガジン用の短い版も作ってください。",
        calls: [["draft_newsletter", "短い版を下書き", "email"]],
        say: "短い版もできました。公開の前に、編集担当の確認が必要です。",
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "2つの下書きを編集担当に送りますか？",
          makes: { title: "記事と短い版", note: "編集担当宛ての社内メッセージ、英語と日本語" },
          what: "下書きを送信",
          done: "編集担当に送りました。承認されるまで公開されません。",
        },
      },
    ],
  },
  {
    id: "budget",
    name: "広告予算の配分",
    turns: [
      {
        ask: "来月の広告予算は、どこに使うとよいですか？",
        calls: [["compare_sources", "費用と成約を比較", "figures"]],
        say: "自社の記事です。先月は、広告からの成約1件にかかった費用が、記事の5倍でした。",
        shows: "costs",
      },
      {
        ask: "いちばん効果がある記事はどれですか？",
        calls: [["compare_guides", "自社の記事を比較", "figures"]],
        say: "ペットの記事です。記事からの問い合わせ60件のうち、24件がこの記事からです。",
        shows: [
          { title: "猫や犬と暮らせる部屋探し", note: `閲覧${count(1840)}回、問い合わせ24件`, sign: "figures" },
          { title: "入居時にかかる費用", note: `閲覧${count(1520)}回、問い合わせ16件`, sign: "figures" },
          { title: "礼金なしの物件", note: `閲覧${count(960)}回、問い合わせ11件`, sign: "figures" },
          { title: "ほか2本", note: "問い合わせが少ないため非表示", sign: "lock" },
        ],
      },
      {
        ask: "提案書にまとめてください。",
        say: "短くまとめました。不確かな点も書いています。",
        draft: {
          to: "提案",
          lang: "ja",
          text: `広告から記事に${price(200_000)}を移し、ペットの記事を増やすのはいかがでしょうか。広告からの成約は6件と少ないので、翌月にもう一度確認しましょう。`,
        },
        approve: {
          tool: "send_message",
          system: "messages",
          title: "この提案を送りますか？",
          makes: { title: "来月の広告予算", note: "決裁者宛ての社内メッセージ" },
          what: "提案を送信",
          done: "決裁者に送りました。予算はまだ変わっていません。決めるのは決裁者です。",
        },
      },
    ],
  },
  {
    id: "newsletter",
    name: "メールマガジンの物件",
    turns: [
      {
        ask: "次のメールマガジンには、どの物件を載せるとよいですか？",
        calls: [
          ["most_wanted", "よく検索される条件を集計", "figures"],
          ["search_listings", "条件に合う新着物件を検索", "homes"],
          ["check_homes", "広告に載せてよいかを確認", "network"],
        ],
        say: `いちばん多い検索は、寝室1部屋、新宿駅まで30分以内、月${price(150_000)}までです。次の3件は新着で、まだ募集中、広告に載せる許可もあります。`,
        shows: "homes",
      },
      {
        ask: "載せなかった物件はありますか？",
        say: "新着のうち1件です。広告に載せる許可がありません。",
        shows: [{ title: "モッシーステップハイツ", note: "他社の物件、ほかの会社の広告は不可", sign: "lock" }],
      },
      {
        ask: "では、その3件で作ってください。",
        calls: [["draft_newsletter", "メールマガジンを下書き", "email"]],
        say: "英語と日本語の下書きができました。",
        approve: {
          tool: "send_to_editor",
          system: "messages",
          title: "メールマガジンを編集担当に送りますか？",
          makes: { title: "物件3件の下書き", note: "編集担当宛ての社内メッセージ、英語と日本語" },
          what: "下書きを送信",
          done: "編集担当に送りました。承認後、登録した読者だけに配信します。",
        },
      },
    ],
  },
  {
    id: "report",
    name: "集客の成果",
    turns: [
      {
        ask: "先月のお客様は、何をきっかけに来てくれましたか？",
        calls: [["compare_sources", "問い合わせと成約を集計", "figures"]],
        say: "問い合わせがいちばん多いのは物件サイトです。成約につながりやすいのは、紹介と自社の記事です。",
        shows: "became",
      },
      { ask: "内見まで進んだのは、どのくらいですか？", say: "順番は同じです。紹介と記事からは、半分以上が内見に進みました。", shows: "viewed" },
      {
        ask: "ほかの管理職にも共有したいです。",
        say: "レポートができました。件数だけで、お名前は含まれていません。",
        approve: {
          tool: "send_report",
          system: "email",
          title: "このレポートをメールで送りますか？",
          makes: { title: "12月の集客の成果", note: "ほかの管理職宛て、件数だけでお名前なし" },
          what: "レポートを送信",
          done: "ほかの管理職に送りました。",
        },
      },
    ],
  },
];

export const staff = (format: Format): StaffWords => ({
  heading: "社内の情報をひとつに。どのチームもチャットで活用",
  lead: "調べものと準備はAI、お客様とのやり取りは人が行います。",
  day: {
    label: "ひとつのチャットアプリを使う4つのチーム",
    picture: "イメージ図",
    sidebar: "サイドバー",
    back: "戻る",
    forward: "進む",
    new: "新規",
    search: "検索",
    searchFor: "チャットやプロジェクト",
    nothing: (text) => `「${text}」は見つかりませんでした`,
    teams: "ピン留め",
    projects: "プロジェクト",
    recents: "最近のチャット",
    newIn: (project) => `${project}で新しいチャット`,
    instructions: "指示",
    context: "使う情報",
    scheduled: "定期実行",
    accounts: "アカウント",
    tip: "ほかの役割の画面も見られます",
    switched: (user, team) => `${user}さん（${team}）に切り替えました`,
    share: "共有",
    copied: "このページのリンクをコピーしました",
    notCopied: "リンクをコピーできませんでした。アドレスバーからコピーしてください。",
    used: (n) => `ツールを${n}件使用`,
    sent: "リクエスト",
    received: "レスポンス",
    send: (message) => `送信：${message}`,
    ended: "この例はここで終わりです。",
    restart: "最初から見る",
    mistakes: "AIは間違えることがあります。",
    loading: "調べています…",
    failed: "データを読み込めませんでした。ページを再読み込みしてください。",
    away: (stop, minutes) => `${stop}まで${minutes}`,
    became: "問い合わせのうち成約した割合",
    viewed: "問い合わせのうち内見に進んだ割合",
    of: (some, inquiries) => `${inquiries}件中${some}件`,
    costs: "成約1件あたりの費用",
    contractsFor: (contracts, cost) => `${cost}で${contracts}件`,
    allow: "今回だけ許可",
    deny: "許可しない",
    denied: "わかりました。何もしません。",
    agency: ["社内の情報をひとつに", "会社専用のMCPサーバー"],
    readyMade: ["いつものツール", "既製のコネクタ"],
    closed: "閲覧不可",
    own: "担当分のみ",
    whose: "担当者ごと",
    note: "完成形のイメージ図です。人物と物件は架空で、数字は例です。",
  },
  teams,
  scenes: (account) => scenes(format, account === "management"),
  sources,
  systems,
  points: [
    { glyph: "person", title: "お客様と話すのは人", text: "AIは準備まで。返信や電話はスタッフが行います。契約前の重要事項説明は、法律により宅地建物取引士が行います。" },
    { glyph: "lock", title: "見られるのは担当分だけ", text: "営業は担当のお客様だけ、マーケティングは件数だけが見えます。制限するのはAIではなく、会社のサーバーです。" },
    { glyph: "steps", title: "小さく始める", text: "まずは物件検索から。パスポートや給与明細は扱いません。" },
  ],
});
