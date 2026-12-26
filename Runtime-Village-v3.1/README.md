# RUNTIME VILLAGE 3.1 — 小さな村の暮らし

## 監視一覧

村モードと監視一覧は同じ受信データを参照します。対象名で選択、右端の「村へ →」で該当ページの家へ移動します。切り替えは監視結果、メール通知判定、記念の庭の累計に影響しません。画面の選択はブラウザに保存します。村の巡回とデモの自動増減は一覧表示中に一時停止します。観測とデモの定期更新は続きます。

一覧には全ページのデータを表示します。名前・職場・状態・村での様子を検索でき、要確認のみ、状態別に絞り込みできます。村側の絞り込みは村へ戻る際に解除します。直近24回の履歴はメモリ上にのみ保持します。取得エラー時は上部に警告が出ます。表示中の値は前回の観測結果です。

Temporal の待ち件数はキュー単位の概算です。同じキュー内の行を合計しないでください。Kubernetes は Pod ごとの再起動回数を表示します。履歴の「その他」には UNKNOWN、Succeeded、Terminating 等が含まれます。現在の正確な状態は状態列に表示します。

一覧の編集は src/monitor.js です。node table-test.cjs と node table-test.cjs --src で切り替えを検証できます。

## まず試す

1. output/index.html を開き「村の設定」で Kubernetes・春・昼・にぎやかを選びます。
2. 画面下の「交代」は選択中の Pod を別 UID の Pending に置き換えるデモです。橋の車、新旧住民、家の足場とヘルメットを確認してください。数秒で Ready になり手を振ります。「負荷増加」で3人が参加し、同じ職場で3人を超えると家が増えます。「縮小」は選択中の住民を除きます。
3. 「停止 / 復帰」で同居人の反応を確認できます。雨を選ぶと川辺の案内役が傘を差します。晴れの昼は釣り・水やり・ベンチ、夜は焚き火です。案内役は監視件数に入りません。「ひかえめ」は引っ越し車や案内役を非表示にします。
4. 「100日記念を試す」はデモに限り累計を100日に設定します。「リセット」で戻ります。デモは5秒を1日として計算します。

## 実データの読み方

- 同一の表示元で連続した全件データを比較します。追加・退出は Kubernetes の UID、Temporal の監視枠 ID を基準にします。車には最新の変化の代表者と増減数を表示します。新旧が同時に変わると「出入り」となります。HPAやローリング更新の実行理由、実際の引き継ぎの有無までは判定しません。新しい枠には短時間、Pending には継続的に足場が付きます。Pending の警告判定は維持しています。
- 受信した対象が1件以上あり、全員が警告なしの Ready、IDLE、RUNNING のとき、前回もその条件を満たした正の観測間隔を加算します。間隔が設定周期の2.5倍を超えた場合、取得エラー、異常、未確認、空の一覧では連続をリセットします。前回の記録と今回の間に発生・解消した異常は検知できません。完全な無障害や SLA の証明には使えません。
- 累計1日で花壇、7日で記念樹、30日で開花、100日で金の星。WebView2 監視時は入力モード・種類・名前空間（Kubernetes は指定されたコンテキストを含む）ごとに累計だけを localStorage に保存します。連続時間は起動ごとに再開します。接続先を変えてキーが重複する場合は BrowserFolder を分けてください。単発ファイルは集計対象外です。
- src/life.js に演出と記念の庭を実装しています。v2.5 の C#、設定形式、通知条件は変更していません。

## v2.5 からの機能

## おやすみと復旧

単体版では、住民を選び「停止 / 復帰」を押して動きを確認できます。夜に order の W と A の住民を1人ずつ停止すると全員停止と一部停止を比較できます。

- OFFLINE、Failed、CrashLoopBackOff、ImagePullBackOff、Error、ErrImagePull を毛布と寝息で表示します。名簿も寝顔になります。停止の原因は名簿の状態を参照してください。
- 表示中の一棟全員が障害なら消灯、一部なら左の窓を暗くします。窓の位置は住民の左右に対応しません。警告は困り顔、UNKNOWN は ? です。
- IDLE は通常待機です。同じ監視枠で障害から警告のない IDLE、RUNNING、Ready に直接変化すると、2.4秒間だけ星とジャンプを表示します。ひかえめではジャンプと星を省きます。監視対象の消失や別IDでの再作成は復旧に数えません。
- Ping版の表現を移植しました。入力形式、監視判定、通知は従来通りです。


## そよかぜ広場

output/index.html を開くと村のデモが始まります。右上の「村の設定」から、季節・時間帯・動き・環境音・全画面を選べます。単体版ではデータの取り込みとデモ切替もここにあります。メニュー外を押すか Esc で閉じます。

- 名簿と地図の顔は同じ監視枠 ID から決まります。顔は8種類で重複します。特定にはページ内の番号、名前、職場と状態を確認してください。Temporal の枠は特定のプロセスに固定された識別子ではありません。
- 足元の ! と ?、屋根の札、上部の要確認／不明件数と名簿を照合できます。「要確認へ」は絞り込み中でも全体から探します。
- 風景や住民の表情は演出です。監視・メール・収集処理は v2.3 のままです。


箱庭専用版です。従来の RuntimeWorlds.csproj と EXE 名を維持しました。旧 targets.json の View は無視されます。設定は既存環境から引き継げます。既存版と同時に使う場合は作業ディレクトリと BrowserFolder、CsvFolder を分け、二重通知にご注意ください。

- 村の上でホイールを回すとポインターを中心に1〜4倍で拡大縮小します。拡大中はドラッグで移動し、「全景に戻る」でリセットできます。手動でズームや移動をすると自動巡回が止まります。村にフォーカスがあるときは＋／－、矢印、0でも操作できます。
- 「要確認へ」は検索と職場の絞り込みを解除し、全ページから異常や状態未確認の住民を順に表示します。住民または家のクリックでも選択できます。
- 昼、夕暮れ、夜と端末時刻連動を選択できます。初期は端末時刻連動です。朝5〜7時、夕方17〜19時にかけて明るさが変化します。夜はパネルも暗くなります。
- 季節連動は端末の月を使い、3〜5月は桜、6〜8月は新緑、9〜11月は紅葉、12〜2月は雪景色です。時間帯と季節は固定もでき、選択をブラウザに保存します。
- 「環境音」は端末内で川の音と小鳥の声を合成します。夜は川音だけです。起動時は常にOFFです。音量は端末で調整してください。監視の通知とは独立しています。
- 動きは「ふつう」が初期値です。「ひかえめ」はアニメーションを止め、「にぎやか」は待機時の遊びや仕事中の駆け足などを加えます。選択はブラウザ内に保存します。演出はデータ受信、判定、通知に影響しません。
- 住民の足元の番号はページ内の一覧と対応します。緑の番号は通常の住民、! は要確認、? は状態未確認、＋は新しく検出した枠またはPodです。屋根の W は Workflow、A は Activity、+数値 はキュー単位の待ち件数です。複数棟の同じ職場で重ねて加算しないでください。
- 左上の棒グラフは直近40回までの全体の監視枠数またはPod数です。ファイルを開いたときや監視先を変えたときにリセットします。

## 文字のデザイン

案内・ボタン・看板の英字には Nunito Bold、日本語には Noto Sans CJK JP Bold の角を丸めた独自のサブセット Village Maru を使います。固定文言とかなを収録し、未収録の漢字などは端末のフォントで表示します。ホスト名の一覧、検索、ステータス、監視数値は標準書体または等幅書体です。

フォントは src/style.css 末尾に埋め込み済みです。インストールや外部通信は不要です。改変・再配布時には Font-License.txt と CSS 内の著作権表示・SIL Open Font License を保持してください。配色や書体の指定は同ファイルの :root の --village 付近で編集できます。

## UIを変更する

1. ZIP を展開し、VS Code でこの README があるフォルダを開きます。
2. src/index.html を Edge または Chrome で開きます。src 内のファイルを編集して保存し、ブラウザを再読み込みするとデモで確認できます。開発サーバーや npm は不要です。
3. 単体配布するときは Build-HTML.bat を実行します。output/index.html に CSS と JavaScript が埋め込まれます。ここは再生成時に上書きするので編集は src 側で行います。
4. Windows の Visual Studio で WebView2/RuntimeWorlds.csproj を開くと、UI フォルダにソースが表示されます。通常のビルド、Run.bat、Publish.bat は MSBuild から Build-HTML.ps1 を呼びます。既存の配布先の設定は退避してから発行してください。

| 編集対象 | ファイル |
|---|---|
| ボタン、画面の並び、表示名 | src/index.html |
| 時間帯のテーマ、文字サイズ、レイアウト | src/style.css |
| 状態、色、異常判定 | src/state.js |
| CSV・JSON 取込、前回との差分、通知 | src/data.js |
| デモ初期値とサンプル経路 | src/fixtures.js |
| 集計、一覧、詳細、履歴、Workflow 表示 | src/dashboard.js |
| 共通の Canvas 描画、座標変換 | src/canvas.js |
| 住民の顔、衣装、名簿の絵 | src/plush.js |
| 庭、屋根、家の灯り | src/garden.js |
| 地形・家・住民・配置 | src/village.js の background、cottage、citizen、town |
| ズームと移動 | src/camera.js |
| 四季と時刻、花びら、落ち葉、雪 | src/nature.js |
| 環境音 | src/ambient.js |
| にぎやかな村の演出 | src/play.js |
| 操作、デモ増減、自動巡回、WebView2受信 | src/app.js |

例として、VILLAGE の屋根の色は src/village.js の paints、住民は同ファイルの citizen で変更できます。画面の id は JavaScript が参照します。変更する場合は参照側も修正してください。JavaScript は共通のスコープを使います。ファイルを追加するときは src/index.html 末尾の script タグの並びに追加します。結合はこの順です。名前は半角英数字とハイフン、アンダースコアを使い、src 直下に配置してください。

## 再生成とテスト

- Windows PowerShell では .\Build-HTML.ps1 を実行できます。BAT も同じ処理を呼びます。
- Node.js 20 以降がある場合は node build-html.cjs でも同じ単体HTMLを作れます。PowerShell を使わずに生成済みの HTML でビルドする場合は dotnet build WebView2/RuntimeWorlds.csproj -p:SkipUiBuild=true を使います。
- 任意のテストには Node.js と @napi-rs/canvas が必要です。npm install --no-save @napi-rs/canvas の後、node check.cjs --src と node check.cjs でそれぞれ分割版と単体版を検証します。描画結果 spring.png、summer.png、autumn.png、winter.png、day.png、night.png、zoom.png、lively.png、pods.png を作業フォルダに出力します。
- 検証環境では Node.js 版で再生成しました。Windows の PowerShell 実行、.NET ビルド、実ブラウザと実サーバーでの動作は未確認です。

## アプリ概要

既存の RACER・CITY は独立して残せます。監視対象の変更、Pod の再起動、手動スケールの操作は行いません。

## まず触る

output/index.html をブラウザで開きます。サーバーやビルドは不要です。表示はデモから始まります。自動増減を ON にすると、3.5秒ごとに4〜12枠の間で増減します。これはデモの演出です。対象を選択して停止・復帰を試せます。Kubernetes の負荷増加は3件の仮想Podを追加します。デモのActivity履歴は表示例で、住民の状態と独立したサンプルです。

「データを開く」で samples/temporal.csv または samples/pods.json を選択すると最新の1時点を表示します。過去時点の連続再生はありません。従来の14列 Temporal CSV、WebView2版の live.json、kubectl get pods -o json の PodList に対応します。PodList には環境変数などの機密情報が含まれる場合があります。ローカルのみで扱い、共有用にはサンプルを使ってください。

## Windowsで実監視

Windows x64、.NET 8 SDK、WebView2 Runtime を用意します。初回はNuGet復元が必要です。

1. ZIPを展開し WebView2/targets.json を編集。Run.bat で起動。または Visual Studio で WebView2/RuntimeWorlds.csproj を開きます。
2. 配布版は Publish.bat で dist に発行。dist 一式を配置し、EXE と同じ場所の targets.json を編集して再起動します。設定は再発行前に退避してください。
3. 書き込める場所に配置します。BrowserFolder はブラウザ用、CsvFolder は監視データ用です。相対パスは EXE 基準、絶対パスも使えます。同時起動時は dist を2か所に分け、保存先も分離します。
4. Mode は Temporal（初期）、Kubernetes、File、Demo のいずれかです。IntervalSeconds は2～600秒で初期5秒です。処理が長いと間隔が延びます。

### Temporal

Temporal.Address、Temporal.Namespace、Temporal.TaskQueues を実環境に合わせます。TLS接続は UseTls を true にし、APIキーが必要なら TEMPORAL_API_KEY 環境変数を使用します。初回接続失敗は周期ごとに再試行。接続後は既存のClientを継続利用します。

同名のキューで Workflow と Activity を監視する場合は両方を1以上にします。片方を対象外とするときの例です。

```json
"MinimumWorkers": {
  "payment": { "Workflow": 0, "Activity": 1 }
}
```

未指定は各1枠。上限は全体で64枠です。表示はキュー・種別ごとの監視枠で、同じ実プロセスが複数枠に現れる場合があります。MissingCount 回未検出なら OFFLINE と表示します。プロセス停止の確定ではありません。正常な縮小でも過去の枠が RetainMissingSeconds の間残り、通知対象になることがあります。最低枠は残ります。IDLE は直近の実行を確認できない待機相当です。UNKNOWN は実行情報不足など。Backlog はキュー種別ごとに重複を除いた概算で、1つでも不明なら合計は不明です。

ExecutionEffects が true のとき、実行中の最大 ExecutionScanLimit 件と最近終了した最大 RecentClosedLimit 件を名前空間内で検索し、関連する実行の直近最大160イベントから経路を抜粋します。実行照会の予算は最長3秒、終了分の検索窓は最大10秒です。対象外のキューを含む同一実行の履歴が表示される場合があります。完了の取りこぼし、履歴の切り詰め、取得制限があります。全実行の監査には使えません。Worker確認には DescribeTaskQueue、履歴表示には ListWorkflowExecutions、DescribeWorkflowExecution、GetWorkflowExecutionHistoryReverse が必要です。ExecutionEffects を false にすると履歴照会を停止します。

村の下の作業履歴は Activity 登録順の抜粋で、同じ Workflow Task に由来するものを縦に並べます。並列実行の実証や因果関係の完全な復元は行いません。Activity を押すと対応するキューに絞り込みます。表示範囲に対象Workerがいない場合は別の現在枠が選択されることがあります。履歴の担当者名は経路欄で確認してください。

### Kubernetes

samples/targets.kubernetes.json を WebView2/targets.json にコピーし KubeContext と Namespace を設定。Windows で kubectl.exe を PATH に追加し、ログイン済みのユーザーで実行してください。事前確認の例です。

```powershell
kubectl config get-contexts
kubectl --context=my-cluster --namespace=default get pods
```

指定NamespaceのPodsのlist権限が必要です。LabelSelector で app=payments などに絞れます。定期照会方式で、追加・削除は前回との差分です。UID で識別し、Ready条件、コンテナの待機理由、再起動数を表示します。職場の名前は app.kubernetes.io/name、app、管理元の名前、standalone の順に採用します。必ずしも Deployment 名とは一致しません。HPAによる増減と手動増減、ローリング更新などの原因判別は行いません。観測間隔内に作成・削除された短命Podは対象外になる場合があります。Ready は処理実行中を意味しません。

箱庭は表示対象を職場ごとにまとめ、最大3人につき1棟を描画します。12件ずつの表示なので、絞り込みやページ移動でも棟数と場所が変わります。上部の集計は取得全体です。自動巡回は14秒ごとに選択対象を変更します。拡大中は緩やかに移動します。「ひかえめ」では移動アニメーションを省略します。カメラを固定する場合は巡回をOFFにします。

### ファイル連携と通知

Temporal では data/live.csv と data/live.json、Kubernetes では必要な項目を抽出した data/live.json を更新します。Mode を File、ExternalFile を外部生成の live.json または14列CSVのパスにすれば定期取得します。File は独自JSONまたはTemporal CSV専用です。90秒または周期の3倍の長い方より古いデータは受け付けません。取得失敗時は前回の表示を残します。ログとスナップショットは内部識別子を含みます。

EventLogFolder に logs などを指定すると状態変化を日別JSONLに出力します。MailNotification.Enabled は既定で false です。実監視中は画面下で手動テスト送信ができます。送信先や画像に含まれる情報を確認してください。SMTP は SmtpHost、SmtpPort、From、To（配列）を設定。初期値は587 STARTTLS。認証時は Username と環境変数 RUNTIME_SMTP_PASSWORD を使用します。Graph は Provider を Graph にし TenantId、ClientId、From、To と環境変数 RUNTIME_GRAPH_SECRET を設定し、送信権限を適切に限定してください。

NotifyFailure は重大なPod異常、NotifyOffline はTemporal連続未検出、NotifyWarning は Pending・NotReady・滞留など、NotifyRecovery は正常復帰。画像取得失敗時は本文のみ送信します。取得不能とPod削除そのものに対するメールはありません。継続通知は ReminderMinutes、画像保存先は ScreenshotFolder です。重複防止はプロセス内だけで、再起動や2画面別起動では重複する可能性があります。

## 検証

check.cjs は Node.js と @napi-rs/canvas による模擬 DOM・WebView2 テストです。アプリ実行には Node.js は不要です。Windows のビルド、実クラスタとTemporalへの接続、メール送信は未検証です。
