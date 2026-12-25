RUNTIME RACER v7 | CIRCUIT

output/index.html はブラウザで単独起動できます。メール機能は WebView2 版専用です。
ガレージの CIRCUIT でコースを設定して開始してください。初期値は毎レース自動生成です。
・再生成で別の候補を表示。白はスタート、橙はジャンプ台です。
・番号で固定を選択し、100000～999999 を入力すると同じコース形状で走れます。
・従来コースも選べます。選択はブラウザの保存領域が利用できる場合に記憶します。
・1周1600m。RACE DEMO は2周とリプレイ後に次のレースへ進みます。背景の切替は従来通りです。
・ジャンプ台は RACE DEMO 限定です。監視中の速度と判定は監視データに従います。
・生成処理は src/track.js の makeRoute にあります。編集後は Build-HTML.bat で HTML を再生成してください。
・既存設定の移行時は WebView2/targets.json の内容を引き継いでください。既定でメール送信は無効です。
・この版は RACER 単体です。Mail-Guide.md に記載の v6 共通パッケージの CITY と Build-Check.bat は同梱していません。

RUNTIME v6 画像付きメール通知は同梱の Mail-Guide.md を参照してください。

RUNTIME RACER　Temporal 簡易監視版 v5

■ v5 での変更
既存の Temporal CSV と targets.json を使用できます。追加の監視APIは不要です。
CSV の state はポーリング、execution は処理、pressure はキュー滞留を表します。raw の Running は実行中を意味しません。
表示の優先順は Lost → OFFLINE（連続未検出）、Missing → UNKNOWN、Active → RUNNING、Late / Stale / Unknown や実行照会が Off / Partial → UNKNOWN、それ以外は IDLE（待機相当）。Recent は直近の完了を短く表示。実行を取りこぼす可能性があります。
ポーリング遅延・未検出は警告。実行照会だけが無効・不完全ならポーリング正常時の警告は増やしません。W1 と A1 は別枠です。
BUSY は High / Critical のキュー×種別ごとの警告。4分類の枠数と別に数えます。最低必要数は対象詳細から確認できます。
電源断やプロセス故障の確定機能はありません。未検出・遅延だけで故障演出を出しません。データ取得失敗時は前回値と取得警告を確認してください。
初回接続失敗時は従来通り再試行。成功後は Client を再生成せず照会を続けます。
移行時は旧版を閉じ、新しいフォルダで WebView2/targets.json を以前の設定に差し替え Run.bat を実行。発行済みの場合は EXE 横の設定を確認。付属の output/index.html で単独デモが可能です。
画面の確認例：先頭の report W1 は IDLE、payment W2 は RUNNING、batch W1 は UNKNOWN、payment A1 は OFFLINE、report A1 は BUSY を併記。
 
■ v4 更新内容
Temporalio 1.23.0 の ReportStats と Stats?.ApproximateBacklogCount を使用。統計未返却は不明（—）で、ゼロとは区別します。Workflow の Sticky Queue は概算に含まれません。
滞留は High / Critical のキュー×種別を重複なしで集計します。控えめ設定では実行中を水色の固定リングで示します。緑のチェックはタスクの完了で、ワークフロー全体の成功を保証しません。

■ すぐ確認する
output/index.html を開き、RACER は全車表示、CITY は街の画面で確認できます。デモ開始時に payment W2、payment A2、batch A1 が実行中です。最初の payment W1 は直近完了の短い光です。架空のデータです。
上の「実況」または「ニュース」から実行演出を切り替えます。初期値は両方。炎（CITY では青白い光柱）のみ、虹のみ、控えめ、OFF も選べます。設定はブラウザ側に保存します。OFF は描画のみ無効にし、照会は継続します。実行中の監視枠数と取得時の処理状態を確認できます。
・実行中は RACER で赤いツインジェットと虹のリング、CITY で青白い光の柱と虹のリングが出ます。RACERのレース中も監視枠に連動します。通常レースでの青い加速演出とは別です。車体が見えない運転席では自車の噴射は見えません。
・直近の完了のみ観測した場合、約1.45秒だけ緑のチェックと波紋が表示されます（単独の炎・光柱設定でも完了の合図は共通）。連続して Recent の場合は再点灯しません。実行中として数えません。
・実行を新たに観測すると実況ログに記録。未検出時は実行演出を抑止。監視の正常判定・レース結果には影響しません。

■ 実環境で使う
Mode を Temporal にして WebView2/targets.json の Temporal 内の Address、Namespace、TaskQueues、MinimumWorkers を実環境に合わせます。配布済み EXE では EXE 横のファイルを使用します。設定変更後は再起動します。
追加した Temporal の設定は以下の3つです。既定では追加照会を行います。
  "ExecutionEffects": true,
  "ExecutionScanLimit": 8,
  "RecentClosedLimit": 4
ExecutionEffects を false にすると追加照会を停止して従来のポーリング監視だけに戻せます。ExecutionScanLimit は実行中の一覧から読む上限（1～64）、RecentClosedLimit は直近の終了分の上限（0～16、0で終了分は照会しません）。一覧が上限を超えた場合、先頭ページ以外の実行は観測から漏れます。
従来の DescribeTaskQueue に加え、ListWorkflowExecutions、DescribeWorkflowExecution、GetWorkflowExecutionHistoryReverse を利用します。対象 Namespace の実行情報と履歴を閲覧できる権限と、対応する Temporal Server が必要です。対象キューの限定は照合時に行うため、一覧と履歴の読み取りは同じ Namespace の他のキューも含む可能性があります。許可されない環境では ExecutionEffects を false にしてください。
追加分は既定で最大2回の一覧取得と12実行分の詳細・履歴取得（各最大1回）です。履歴は各実行の直近48イベントを1回要求し、並列数は最大4です。追加照会の時間枠は最大3秒で、監視周期の65%以内。取得完了まで画面更新が遅れる場合があります。追加照会失敗時も基本の監視を継続します。入力・結果・失敗内容のペイロードはCSVに出力しません。

■ 何が分かるか
キュー、種別、Identity と現在の Poller が一致した監視枠のみを点灯します。複数のタスクを同一枠で処理していても1枠と数えます。複数 Worker が同じ Identity を用いる場合は区別できません。
Workflow Task は開始済みの PendingWorkflowTask と履歴の開始イベントの時刻および Identity を照合。Activity は開始済みの PendingActivities の LastWorkerIdentity と Activity のキューを照合します。キュー情報がなければ履歴のスケジュール情報から照合します。待機中の Workflow、キューの滞留、最終ポーリングだけでは実行中としません。
直近の完了は過去 min(10, IntervalSeconds+1) 秒のタスク完了イベントから判定します。業務全体の成功を示すものではありません。異なる時点の観測結果を組み合わせるため厳密な開始・終了には同期しません。実行中表示は次の取得で更新されます。短時間タスク、古い履歴、ローカル Activity、照合できない Identity、一覧への反映遅延などは見逃す場合があります。全件を漏れなく記録する監査用の機能ではありません。
一部未取得は上限、権限、時間切れ、照合情報の不足などで判定が限定された状態です。点灯していない枠をアイドルと断定しないでください。実機試験はテスト用の低負荷な Namespace で、複数回の取得にまたがる長めの Activity を使い、担当 Identity の点灯、終了後の消灯、権限エラー時の基本監視継続を照合してください。

■ CSV とソース
Temporal CSV の末尾に execution 列を追加。値は Active / Recent / None / Partial / Off です。新画面は旧13列も読み込めます（実行演出なし）。旧画面では新14列は読み込めないので、CSV共有時は両画面を更新してください。Test-TemporalFeed.ps1 と data/temporal-example.csv は新形式です。
WebView2/ExecutionProbe.cs が追加照会、TemporalWorkerService.cs が呼出し、TemporalMonitor.cs がCSV出力です。src/app.js の sampleWork、work、energy が表示を制御します。再ビルドは後述の手順を参照してください。
この版は模擬データを使った画面ロジック・描画の確認までです。Windows でのコンパイル、実サーバーでの API 応答・負荷、WebView2 の実機動作は未確認です。以下は過去版の説明です。Temporal CSV の仕様は上記を優先してください。

実況・ニュース版 v2　使い方

■ すぐに試す
output/index.html をブラウザで開きます。RACER は全車表示または自動中継、CITY は街の画面で内蔵デモを再生します。再生が止まっていたら下部の再生ボタンを押してください。サンプルの30～38時点付近では report の Workflow が未検出、連続未検出、復帰と推移します。開始時点は現在の件数のみを告知します。
画面上部の帯かヘッダーの「実況」「ニュース」を押すと履歴が開きます。文体は実況・ニュースと簡潔なログを切り替えられます。「テロップ」をオフにしても記録は続きます。設定はブラウザの保存領域を利用できるときに保持されます。RACE DEMO 中はテロップまたはレース終了後のヘッダーから設定を開けます。

■ 記録内容
・画面が受信した最新の状態と直前の状態を比較します。起動時、再生の巻き戻しや飛び越し、データの切り替え時は新しい基準点から始めます。取得間の短い変化や未表示の過去データは検出しません。
・警告、障害、回復、監視対象の追加と削除、取得エラーと取得再開を区別します。取得再開は全対象の復旧を意味しません。取得時刻が古い場合も画面の更新停止警告を確認してください。
・Temporal では同じキュー・種別の Backlog しきい値の変化を一度だけ記録。Identity の変化も通知します。Nomad では配置先の変化と再起動回数の増加を通知します。
・同時発生時は障害を優先し、続報は最大3件まで表示。新しい一群が届くとテロップを更新します。表示しきれない記録は履歴で確認してください。定期的な現況表示はイベントに数えません。
・RACER の自動レース中はスタート、先頭交代、最終ラップ、ゴールを「演出」として表示します。監視データの速度や性能順位とは関係ありません。重大な異常でレースを終了する従来の動作を維持しています。
・音声読み上げ、AIによる文章生成、過去のイベントログによる動画再構成は利用しません。監視判定と実況文の組み立ては端末内で行います。

■ 画面の履歴と書き出し
最新500件を画面のメモリに保持します。再読み込みや終了で消えます。「JSON保存」で現在の絞り込み結果を新しい順に出力できます。実監視、デモ、再生、操作、レース演出は source で区別します。fact は観測内容、story は表示文、target は対象、sampleTime はデータ時刻、recordedAt は記録時刻です。取得異常や演出の sampleTime は null です。

■ WebView2版の日別自動保存（任意）
WebView2/targets.json（配布時は EXE 横）で EventLogFolder を空文字から "logs" または "D:/Monitor/Logs" 等に変更し、アプリを再起動します。相対パスは EXE 基準です。RACER と CITY は別々の書き込み先を指定します。初期値は空文字で自動保存なしです。
Temporal / Nomad / File / Http のライブ監視中、画面から届く「監視」イベントを端末の日付ごとに events-YYYY-MM-DD.jsonl に1行1件で追記します。手動再生・レース演出・内蔵デモは自動保存しません。File でテストデータを流すと実監視として記録されるため試験用の保存先を使ってください。データ受信前に終了した場合や強制終了では未保存の可能性があります。追記失敗時は下部にエラーを表示します。自動削除はないため空き容量と保管期限を管理してください。対象名・内部名を含むためアクセスを制限してください。
確認方法は Test-TemporalFeed.ps1 の sample.csv を File で指定し、複数回更新後に画面履歴と日別ファイルを照合します。履歴は新しい順、ファイルは追記順です。WindowsでのビルドとWebView2実機での保存は未検証です。

■ 改修箇所
src/app.js 内の const wire に判定・文面・履歴をまとめました。src/index.html が表示部、RACER の src/race.js がレース実況の呼出元、WebView2/EventJournal.cs が任意のファイル保存処理です。HTMLを再生成する場合は従来どおり Build-HTML.bat を使用します。

以下はベース版の導入手順です。元の監視接続設定を移行するときは実環境に合わせて targets.json の該当項目をコピーしてください。

RUNTIME RACER　Temporal 対応版 v1　Windows 版ソースと単体 HTML

■ まず体験する
output/index.html を Edge などで開きます。内蔵デモは架空の payment・report・batch の3キュー、Workflow / Activity 各2枠、計12枠です。初期状態に未検出、更新遅延、滞留があり、途中で全件正常になり、その後キューが無人になる場面があります。ブラウザ単体は Temporal に接続しません。

■ Windows で実際に監視する
1. 書き込み可能なフォルダへ ZIP 全体を展開。Windows x64、.NET 8 SDK、WebView2 Runtime、初回は NuGet への接続が必要です。Temporalio 1.23.0 を参照します。
2. WebView2/targets.json の Temporal を編集します。Address は gRPC の host:port（http:// は付けません）。Namespace と TaskQueues は大文字小文字を含め実名に置き換えます。設定例は下記。既定は localhost:7233、default、3個の例示キューです。存在しないキューも無人として返る場合があります。
3. Run.bat でビルドと起動。Mode は Temporal、ShowPicker は false なので選択不要です。Shift を押しながら EXE を起動すると今回だけ選択できます。選択画面のパスは CSV 保存先です。
4. Publish.bat で Windows x64 自己完結版を作成し、dist 全体を配布します。WebView2 Runtime は配布先にも必要です。配布後は EXE 横の targets.json を編集して再起動します。再発行前に退避してください。収集はアプリ実行中のみです。
5. Temporal 側で対象 Namespace の DescribeTaskQueue を実行できることを確認してください。TLS は UseTls=true。API キーはその場合のみ起動プロセスの環境変数 TEMPORAL_API_KEY から読みます。キーを CSV や HTML に保存しません。クライアント証明書の指定や独自 CA ファイルの設定は本版の Temporal にはありません。接続先と権限を確認し、本番前にテスト環境で照合してください。

■ Temporal 設定部分の例
"Temporal": {
  "Address": "localhost:7233",
  "Namespace": "default",
  "UseTls": false,
  "TaskQueues": ["payment", "report"],
  "MinimumWorkers": {
    "payment": { "Workflow": 2, "Activity": 3 },
    "report":  { "Workflow": 1, "Activity": 0 }
  },
  "WarningSeconds": 120,
  "CriticalSeconds": 300,
  "BacklogWarning": 100,
  "BacklogCritical": 1000,
  "MissingCount": 3,
  "RetainMissingSeconds": 600
}
MinimumWorkers が {} の場合は各キューの Workflow、Activity を各1枠監視。0 は照会対象外です。両方 0 にしたい場合は TaskQueues からも除きます。対象のない種別は 0 にすると無用な警告を避けられます。
上位設定の IntervalSeconds は 2～60 秒（初期5）、TimeoutSeconds は1～300秒（初期15、1回の収集全体）、Parallelism は1～32（初期8）。各キューの各種別につき1回の照会で Poller と Backlog を取得します。
BrowserFolder は WebView2 用、CsvFolder は最新 live.csv 用です。既定は EXE 基準で Browser と data です。絶対パス例 "BrowserFolder": "D:/Monitor/Racer/Browser" 。RACER と CITY で書込先を共有しないでください。

■ 表示と判定
1枠は Namespace 内の Task Queue × 種別（W=Workflow、A=Activity）× 枠番号。物理プロセス数と一致するとは限りません。同一種別・同一キューの同じ Identity は最新の1件にまとめます。Identity の重複に注意してください。
時刻は取得時点。画面の最終ポーリングは端末のローカル時刻です。Rate は Poller の値で実測スループットではありません。Backlog は Stats.ApproximateBacklogCount の概算。合計はキュー×種別ごとに一度だけ加算し、1つでも不明なら「—」。画面上の CPU 等のしきい値は汎用 CSV 用です。
・Running は直近にポーリングを確認。Late は120秒以上、Stale は300秒以上更新なし。最終時刻なし、または端末より60秒超未来なら Unknown。時計を合わせてください。
・Missing は未検出。成功した照会で3回連続なら Lost。初回から0件でも最低数の枠を生成します。再起動すると判定履歴はリセットされます。Temporal の応答に過去の Poller が残る場合があるため、停止から15秒で必ず検知する仕様ではありません。処理の成功やハング、プロセス終了を直接確認するものではありません。
・検出数は応答に含まれる一意の Identity 数。更新遅延も含みます。最低数未満は各枠の詳細に表示します。未検出は警告扱いです。検出ゼロの場合もキューを残します。
・完全一致の Identity を優先し、空いた枠に新しい Identity を割り当てます。PID@host の場合は同じホストを優先。再起動・交代の推定であり同一プロセスの保証はありません。旧・新が同時に返れば一時的に両方表示します。最低数を超える消失枠は未検出開始から600秒経過し、MissingCount を超えたら整理します。
・Backlog は100以上で滞留、1000以上で大量滞留。どちらも警告で、処理待ちだけで停止扱いにはしません。欠測時は件数不明を表示し、ポーリング状態で判定します。
・1回でも照会に失敗した場合、その周期の結果は全体を破棄し、全枠の前回値を保持して画面下にエラーを表示します。CSV 書込失敗時も未検出回数は進みません。1～64枠を表示可能。超過時は対象を絞ってください。履歴は最大1440時点。枠の追加・削除時に履歴を再開します。

■ データソース
Temporal / Nomad / File / Http / Manual / Demo のいずれか1つを選択します。Nomad 設定は同梱の Nomad-Guide.txt も参照。
片方だけ Temporal で収集し、もう片方は Mode を File にして ExternalCsv に収集側 live.csv の絶対パスを指定すると二重照会を避けられます。Http は HttpUrl の CSV を取得、Manual は ExternalCsv を一度読み込み、Demo は内蔵サンプルです。ブラウザでの定期更新は HTML と最新 CSV を同一オリジンの Web サーバーで配信します。
Temporal CSV は data/temporal-example.csv の13列順、UTF-8、1行1枠、共通時刻（ISO 8601、タイムゾーン付き）。時系列ファイルの枠構成は統一します。外部 CSV では state と pressure に生成元の判定を使います。画面用の最新ファイルは毎回置き換えます。Identity や内部名が含まれるため共有権限を制限してください。表計算で読む場合は文字列としてインポートしてください。

■ 試験と改修
PowerShell で .\Test-TemporalFeed.ps1 を実行し表示された sample.csv を File で選ぶと、5秒ごとにテスト値を更新します。Ctrl+C で終了。外部 CSV の試験です。Nomad 用は Test-NomadFeed.ps1、汎用は Test-Feed.ps1 です。
dotnet run --project Checks/Checks.csproj で Temporal サーバーなしで判定ロジックを検査できます。実機では実際のキュー一覧と照合し、テスト用 Worker を停止・再起動して、最終ポーリング、消失、復帰、接続断からの再接続を確認してください。
WebView2/TemporalWorkerService.cs は SDK での収集と CSV 出力、TemporalMonitor.cs は設定・照合・判定、Program.cs は WebView2 通知を担当します。src の編集後は Build-HTML.bat を実行してから Run.bat または Publish.bat を使用します。data/snapshot.csv があると HTML に埋め込まれるため、機密データの混入に注意してください。

■ 画面の見方
車体の色は標準の同一車両でキューごとに変更し、8色で繰り返します。別車両を選ぶ場合は素材の色を優先します。正常時214、警告時76、大量滞留時38 km/h は演出値です。白煙は滞留、停車は連続未検出です。ライブ監視中は全枠正常が指定時間続くと自動レースへ移行できます（初期無効）。警告・障害・取得エラーで監視または自動中継へ戻ります。レースは最大16台ずつ。assets の素材を変更したら HTML を再生成してください。
