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
