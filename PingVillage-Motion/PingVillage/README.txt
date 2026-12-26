Ping Village　Windows 版

■ 最初に
ZIP を全部展開し、書き込み可能な場所に置いてください。
すぐに試す場合は output\index.html をブラウザーで開きます。
家を選んで「1回失敗」を3回押すと眠り、「通信を復旧」で起きます。
ブラウザーだけでは実際の PING は送りません。

■ 実際に監視する
Windows、.NET 8 SDK、WebView2 Runtime が必要です。初回は NuGet を利用します。
WebView2\targets.json の Targets に許可された監視先を設定し、Run.bat を開きます。
初期値は自分の PC のみです。Name は重複不可、Address は IP またはホスト名です。
設定例（アドレスは置き換えてください）
"Targets": [
  {"Name":"LOCAL-PC","Address":"127.0.0.1"},
  {"Name":"NAS-01","Address":"192.0.2.10"}
]
最大64台。初期設定は5秒周期、1500ms待機、3回連続失敗で消灯します。
ICMPの遮断や名前解決の失敗でも応答なしになります。監視データの更新停止は不明になります。
Run.bat で起動すると data\live.csv を測定ごとに上書きします。
Shiftを押したまま起動すると取得方法を選択できます。設定変更後は再起動してください。

■ フォルダとビルド
src        HTML・CSS・JavaScript の編集元
data       デモ用 system.csv と測定データ
output     生成済みの単体 index.html。直接編集すると次回の生成で消えます。
WebView2   C# プロジェクトと targets.json
Build-HTML.bat は Build-HTML.ps1 で単体 HTML を再生成します。
任意で data\snapshot.csv に live.csv のコピーを置くと、単体 HTML の初期表示に使用します。
配布時には埋め込まれたホスト情報も渡ります。不要なら snapshot.csv を外して再生成してください。
Run.bat と Publish.bat も自動で HTML を再生成します。
Publish.bat で Windows x64 用の dist ができます。フォルダごと配布してください。
配布先では WebView2 Runtime が必要です。dist\PingVillage.exe で起動します。
配布版は dist 内の targets.json を使用し、dist\data に保存します。再発行前に設定を退避してください。

■ テスト用の連続更新
このフォルダで PowerShell を開き、次を実行します。
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\Test-Feed.ps1
data\test.csv ができたら、WebView2\targets.json の Mode を File に変更して Run.bat を開きます。
ExternalCsv の初期値は data/test.csv です。WEB-01 が5秒ごとに状態を変え、DB-01 は応答を続けます。
Ctrl+C で止めます。実測に戻すには Mode を Ping に戻して再起動してください。

■ 村の暮らしと通信状態
初回は「にぎやか」で始まります。以前の設定があればそちらを使います。
村の設定で動き、晴れと雨、昼と夜、季節を切り替えられます。天気は演出専用です。
隣り合う応答中の住民がボールを投げ合います。川辺の案内役は監視対象に含みません。
再確認中はヘルメットで点検し、応答なしになると消灯して眠ります。
応答が戻ると目を覚まし、星が光ってジャンプします。「ひかえめ」では動きを抑えます。
監視対象の出入りで引っ越しの車が登場します。検索やページ切替では登場しません。

■ 記念の庭
全台が応答した観測間隔を積算し、1日で花壇、7日で木、30日で満開、100日で金の星が現れます。
実監視の累計は取得方法ごとにブラウザー内に保存し、連続時間は起動ごとにリセットします。
監視先を変更しても同じ取得方法の累計は引き継ぎます。稼働率の証明には使用できません。
デモの「全台復旧」で成長を早送りできます（5秒で1日）。「転入」「転出」はデモ専用です。
