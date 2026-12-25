SERVER CITY Universal v3　運用ガイド

C# の拡張手順は末尾の「開発・拡張ガイド」を参照してください。

■ 共通データ形式
収集方式は targets.json で指定します。画面は全方式で共通です。内蔵 Ping は初期の収集手段です。
数値の空欄は未計測（—）。ゼロは実測値です。平均と最大値は欠測を除き、グラフは欠測部分を空けます。
8列形式では数値を最低1つ指定します。10・11列形式では status の指定が必須です。
queue は待ち件数、failures は連続失敗回数。失敗回数からの判定は収集側で行い status に出力します。
旧 Ping 版で出力した0や queue の意味は自動判別できません。新しい収集側と両画面をセットで更新してください。
両アプリで同じ CSV を使う場合は一方だけが書き込み、もう一方は File で同じファイルを参照してください。
データ例は data/mixed-example.csv（手動再生用）。2台の計測値にゼロと欠測の両方が含まれます。
開発時は WebView2/PingWorker.cs の Probe で HostSample に Cpu、Memory 等の既存項目を渡せます。
既存の Ping 専用設定から移行した場合は警告設定を再確認してください。


すぐに試すなら output/index.html を開いてください。架空の16台を表示します。
実際の Ping 監視は Windows アプリから開始します。既定で自分の PC だけを5秒ごとに確認します。
配布用 EXE は Publish.bat で作成します。アプリを終了すると監視も停止します。

■ 都市の見方
光るビルが監視対象です。外周の暗い建物は背景で、実際の地理を表していません。
緑は正常、黄は警告、赤は障害、紫は計画整備です。障害灯の点滅は設定で変更できます。
CPU が未計測のビルは高さ固定。応答時間が取得できた正常なビルでは屋上に波紋を表示します。
外部 CSV は CPU に応じてビルが高くなります。parent があるホストは上流との道路ができます。
車の数は通信量、渋滞は遅延の演出です。通信量が未計測または0の場合は車を表示しません。


■ 操作
ビル・道路・右の一覧を押すと該当ホストを選択。道路を押すと下流側を表示します。
ドラッグで回転、右ドラッグで移動、ホイールで拡大縮小。俯瞰ボタンは真上に近い視点です。
/ で全ホスト検索、Enter で先頭候補を選択、Esc で全景。T 巡回、W 詳細、F 全画面、N ラベル。
実監視では「異常を追跡」で障害・警告を順に表示します。右側の変化履歴には直近120件を表示します。
デモ・CSV 再生では Space で一時停止。下のスライダーやグラフで過去時点に移動できます。
データ・設定 → 警告設定でしきい値を保存。保存先はブラウザまたは WebView2 のローカル領域です。

■ 自動巡回
画面上の「自動巡回」はすぐに開始します。異常優先・全ホスト・全景旋回から選べます。
「データ・設定」→「自動巡回」で全台正常時の自動開始を有効にできます。初期設定はオフです。
15秒、1分、5分、10分の間、全台正常であれば詳細を閉じて巡回。手動操作で巡回を止められます。
異常時は詳細を開き、対象で停止または巡回継続。取得エラー時は更新状況を確認してください。
巡回中以外でも新しい異常への自動移動は初期設定で有効です。設定から無効にできます。

■ Windows で始める
.NET 8 SDK、WebView2 Runtime、初回 NuGet 復元用の接続を用意し、ZIP を展開。
Run.bat で起動。Visual Studio 2022 では WebView2/ServerCity.csproj を開きます。
Publish.bat は .NET 同梱の配布版を dist に作ります。dist 全体を配布してください。
配布先には WebView2 Runtime が必要です。再発行前に設定を退避してください。
画面の変更時は Build-HTML.bat で output/index.html を再生成してから再ビルドします。

■ 初期設定は内蔵 Ping の自動開始（LOCAL-PC 1台）
今回だけ変更するなら Shift を押しながら EXE を起動。毎回選ぶ場合は targets.json の ShowPicker を true にします。
■ 取得方式
Ping    内蔵 Ping を実行し、CsvFolder の live.csv を毎回置換。専用フォルダを使ってください。
File    外部バックエンドが更新する ExternalCsv を読み取ります。共有フォルダにも対応。
Http    C# が HttpUrl から取得します。認証なし、リダイレクトなし、タイムアウト10秒。
Manual  ExternalCsv を1回だけ読み込み、履歴を再生します。監視は行いません。
Demo    サンプルでスタートします。監視は行いません。
Ping 以外では PingWorker は動作せず、CSV を書き換えません。
Windows の取得方式は再起動時に切り替えます。画面での指定はその回のみ有効です。
実監視の初回データが不正なら待機し、定期取得で再試行します。Manual の失敗時は再起動します。
アプリ内の処理なので最小化中も動作します。アプリ終了・PC スリープ中は停止します。

■ 外部ファイル監視を試す
1. Test-Feed.ps1 を PowerShell で実行。スクリプトの隣に専用の一時フォルダを新規作成し、
   その中の sample.csv に2台分のテストデータを5秒ごとに書きます。
2. WebView2/targets.json の ShowPicker を true に変更し、Run.bat → 外部 CSV → 参照 → 表示された sample.csv → 5秒 → 開始。
3. 正常、警告、障害、復旧を繰り返します。Ctrl+C で生成終了。テストフォルダは手動で削除。
本番用 CSV にテストデータを書き込まないよう、テスト用のファイルは毎回別に作ります。

■ 常時監視
開発時は WebView2/targets.json、配布後は EXE と同じ場所の targets.json を UTF-8 で編集し再起動。
次の4項目を既存の設定に反映すれば、外部CSVの監視を自動開始します。
  "ShowPicker": false,
  "Mode": "File",
  "ExternalCsv": "D:\\Monitoring\\live.csv",
  "IntervalSeconds": 5,
UNC の例は "\\\\FileServer\\Monitoring\\live.csv"。相対パスは EXE 基準です。
Http の場合は Mode を "Http" にして HttpUrl に http:// または https:// で始まる URL を指定。
IntervalSeconds は Ping、File、Http で2～60秒、既定5秒。前回の取得と重複しません。
WebView2 には取得ごとに直接通知します。ブラウザ版の15秒設定は加算されません。
WebView2 内部データは %LOCALAPPDATA%\ServerCityPing\Browser にあります。

■ ブラウザ
output/index.html を直接開き、デモまたは「データ・設定」→「データ」→「スナップショットを開く」で手動再生できます。
定期取得は nginx 等で HTML と CSV を同じ配信元（プロトコル、ホスト、ポートが同一）に配置。
例　/ops/index.html と /ops/data/live.csv。「データ・設定」→「データ」で URL と間隔を選び「HTTP 監視開始」。
既定15秒。完了後に指定秒数を待ちます。直接監視開始するには /ops/index.html?live=1 を使います。
ブラウザではローカルパスの定期監視および内蔵 Ping は利用できません。
ブラウザでのファイル読込、デモへの切替は実監視を停止します。

■ 外部 CSV の仕様
UTF-8、ヘッダー必須、カンマ区切り。引用符でのエスケープ非対応。16 MB 以内を推奨。
time,host,parent,cpu,memory,queue,latency,errors,mbps,status,failures
2026-01-05T10:00:00+09:00,web-01,,32,54,0,18,0,4.2,up,0
従来の8列（errors まで）、10列（status まで）も利用できます。status は up / warn / down / offline / maintenance。
CPU とメモリは0～100、遅延はミリ秒、数値は非負。parent は空欄か同時点に存在する別ホスト名。
1～64台、1～1440時点。毎回全対象を同じ時刻で出力し、別ファイルに書いてから置換してください。
監視はタイムゾーン付き ISO 日時で、測定ごとに現在時刻に更新してください。
古い日付の見本は Manual 用です。最新データが90秒または取得周期の3倍の長い方を超えると警告。
ホスト構成変更時は監視を再開してください。取得失敗時は直前の表示を保持して警告します。

■ 内蔵 Ping
Targets は Name と Address を指定。初期値は自身のPCのみ。TimeoutMs は100～10000ms。
FailuresToDown は1～10回。既定では1～2回連続失敗で警告、3回で障害、成功でリセット。
DNS 失敗や ICMP 遮断も応答なしになります。遅延の警告値は画面から設定できます。
連続失敗数は failures に記録。未計測の項目、失敗時の遅延は空欄。
CSV は最新1回分、画面の履歴は再起動で消えます。通知先への外部送信機能はありません。

■ 開発・拡張ガイド　SERVER RACER v6 / SERVER CITY v3 共通

1. まずどこを編集するか

内蔵収集を拡張する場合は WebView2/PingWorker.cs を開き、Probe を検索します。
設定の Mode は Ping のままです。Probe は対象1台につき1回呼ばれます。
ExecuteAsync が全台の結果をまとめ、共通の UTC 時刻を付けて live.csv に保存し、
読み戻した内容を Program.cs 経由で WebView2 に渡します。
File・Http・Manual の読込処理は WebView2/Sources.cs にあります。
外部システムが CSV を生成する場合は、その生成側を変更します。

2. 現在の Ping 測定

Probe は応答があれば往復時間をミリ秒で取得します。失敗時の latency は null です。
次のコードは Probe 末尾の抜粋です。既に実装されているので二重に貼り付けないでください。

    int count = failures[i] = latency.HasValue ? 0 : Math.Min(999999, failures[i]+1);
    string status = count == 0 ? "up" : count >= settings.FailuresToDown ? "down" : "warn";
    return new HostSample(target.Name, status, Latency: latency, Failures: count);

成功で連続失敗をリセットします。既定では失敗1～2回が警告、3回以上が障害です。
この回数だけを変えるなら targets.json の FailuresToDown を変更して再起動します。

3. CPU・メモリ・通信量を追加する

開発用コピーで Probe 末尾の return new HostSample(...) の1文を以下のブロックに置き換えます。
直前の count と status の計算は残します。以下の3つは画面確認専用の固定値です。
実際の CPU・メモリ・通信量を取得する処理は含みません。本番環境では使わないでください。

    double? cpuUsage = 42.5;
    double? memoryUsage = 64.0;
    double? traffic = 12.3;

    return new HostSample(
        target.Name,
        status,
        Latency: latency,
        Failures: count,
        Cpu: cpuUsage,
        Memory: memoryUsage,
        Mbps: traffic
    );

実運用では先頭3行を各ホストの計測処理に置き換えます。取得元は target.Address や
target.Name に対応させます。監視PC自身の値を全ホストに入れないようにしてください。
追加取得には個別のタイムアウトと token による終了処理を設けます。Ping 用の timeout は
名前解決や Ping で既に満了している場合があります。追加指標の取得に失敗した場合は、
その指標を null にして取得済みのデータを残します。アプリ終了時のキャンセルは伝播させます。
Probe の例外が外に出ると Task.WhenAll が失敗し、その周期の全台の CSV 更新が止まります。

4. HostSample の引数と CSV の対応

引数は宣言順に記載しています。CSV の並びは ToCsv が決めるため、名前付き引数が便利です。
? は null を許容します。Host と Status は必須、Parent は省略時に空文字、その他は省略時に null です。

引数          C# 型      CSV 列       意味・単位
Host          string     host         同じ時刻の中で一意なホスト名
Status        string     status       up / warn / down / offline / maintenance
Latency       long?      latency      応答時間（ミリ秒）
Failures      int?       failures     連続失敗回数（回）
Cpu           double?    cpu          CPU 使用率（0～100%）
Memory        double?    memory       メモリ使用率（0～100%）
Queue         int?       queue        処理待ち件数
Errors        int?       errors       エラー件数。1以上で画面上は障害扱い
Mbps          double?    mbps         通信速度（メガビット毎秒）
Parent        string     parent       同じ時刻に存在する別の上流ホスト名。未設定は空文字

time は HostSample の引数に含まれません。ExecuteAsync が全対象に同じ時刻を付けます。
CSV は UTF-8、数値は非負の有限値、小数点はピリオドです。名前にカンマ・改行を含めないでください。
3節の例で応答が 8 ms、失敗 0 回だったときの出力例です。日時は説明用です。

time,host,parent,cpu,memory,queue,latency,errors,mbps,status,failures
2026-01-05T10:00:00Z,web-01,,42.5,64,,8,,12.3,up,0

未計測は null → CSV 空欄 → 画面「—」です。実測の 0 は数値として残ります。
CSV に文字列の null や「—」を書かないでください。平均・最大値は未計測を除きます。
Queue と Failures は別項目です。Failures は表示用で、回数に応じた判定は収集側が Status に反映します。

5. 独自の障害判定を追加する

例として CPU 95% 以上を障害、85% 以上を警告にします。3節の cpuUsage 取得後、
return の直前に追加します。Ping 障害を CPU 警告で上書きしないようにしています。

    if (status is "up" or "warn")
    {
        if (cpuUsage is >= 95)
            status = "down";
        else if (cpuUsage is >= 85)
            status = "warn";
    }

cpuUsage が null のときはどちらの条件にも一致しません。これは任意のルール例です。
単純な警告しきい値は「データ・設定」→「警告設定」でも変更できます。
画面は src/app.js の reason と level で Status と各指標を組み合わせます。
優先順は maintenance（整備）、down / offline または Errors > 0（障害）、
warn または CPU・メモリ・遅延がしきい値以上（警告）、最後に正常です。
Status が up でも画面の判定は警告や障害になり得ます。累積エラーを Errors に入れると、
値が残る限り障害表示が続きます。監視の目的に応じて直近の期間の件数を使ってください。

6. 変更範囲と動作確認

・既存の引数に値を渡す場合は C# の編集だけで反映できます。Run.bat で再ビルドして確認します。
・ディスク使用率など新しい列を増やす場合は HostSample、Header、ToCsv と、両アプリの
  src/app.js の parse、detail、fields、CSV 出力処理を更新します。必要に応じて reason、
  level、analyze、summary、src/index.html も変更します。現行の読込処理は未知の列を拒否します。
・画面を変更したら各プロジェクトの Build-HTML.bat で output/index.html を再生成してから
  Run.bat を実行します。生成済み HTML の直接編集は再生成で消えます。
・配布時は Publish.bat で dist を作り直します。配布先の targets.json は事前に退避します。

確認手順
① まず data/mixed-example.csv を手動で開き、ゼロと空欄が別表示になっているか確認します。
② 3節の例を入れ、LOCAL-PC だけを対象に Run.bat で起動します。画面と live.csv の
   CPU 42.5%、メモリ 64%、通信量 12.3 Mbps を照合します。上流が空のとき CITY に道路はできません。
③ cpuUsage を null、0、90、96 に変えて個別に再実行します。Ping が正常で他の異常がなく、
   5節のルールを適用した場合、順に未計測、0%、警告、障害となります。
④ 固定値を削除し、実測値または null に戻してから配布します。
