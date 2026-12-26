# RUNTIME VILLAGE 3.1 ｜ 導入・設定・運用ガイド

Windows x64 向け。一覧モード付きの Runtime-Village-v3.1.zip を対象とします。コマンドは Windows PowerShell で、原則として ZIP を展開したフォルダーから実行します。

| やりたいこと | 読む章 |
|---|---|
| 村と一覧を試す | 1 |
| minikube を起動し、村に最初の Pod を表示する | 2〜4 |
| 住民の増減や入れ替わりを見る | 5 |
| 既存クラスタや別の Namespace を監視する | 6 |
| 保存先、監視周期、配布方法を変える | 7 |
| Temporal、外部ファイル、通知を設定する | 8〜9 |
| 接続できない、村に何も表示されない | 10 |

## 1. 最初に表示を試す

展開先の `output/index.html` をブラウザで開きます。デモは架空のデータです。「村の設定」で Kubernetes を選び、監視一覧から対象名を選択して「村へ →」を押します。実データの見え方だけを確認するには「データを開く」で `samples/pods.json` または `samples/temporal.csv` を指定します。手動読み込みは最新の1時点です。

**minikube を定期監視するときは Windows アプリを起動します。** C# が Windows の kubectl.exe から Pod 一覧を取得し、必要な項目を抽出して WebView2 に渡します。村と一覧は同じ観測結果を共有します。アプリを閉じると収集も止まります。

## 2. Windows と minikube の準備

- ソースから起動する場合は [.NET 8 SDK](https://dotnet.microsoft.com/ja-jp/download/dotnet/8.0) と [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) を用意します。初回ビルドでは NuGet パッケージの復元が必要です。
- [minikube の公式手順](https://minikube.sigs.k8s.io/docs/start/) で Windows と使用するドライバーを選びます。Docker ドライバーなら先に Docker Desktop を Linux コンテナで起動します。既存のクラスタがあれば同じドライバーを使用してください。
- [Windows 用 kubectl](https://kubernetes.io/docs/tasks/tools/install-kubectl-windows/) をインストールし、kubectl.exe のあるフォルダーを PATH に追加します。設定後はターミナルと Visual Studio を開き直します。

```powershell
dotnet --list-sdks
Get-Command minikube.exe, kubectl.exe
minikube version
kubectl version --client
```

SDK 一覧に 8.0.x があり、両方の exe のパスが出れば準備完了です。配布済みの自己完結版 EXE を使う場合は SDK の確認を省けます。

### クラスタを開始する

```powershell
kubectl config current-context
minikube start
minikube status
kubectl config get-contexts
kubectl --context=minikube get nodes
```

初回は現在の Context が未設定でも構いません。既存環境では開始前の名前を控えます。minikube の起動で現在の接続先が変わることがあります。以降は誤操作を防ぐため接続先を明記しています。プロファイルを変更している場合は実際の Context 名に置き換えてください。

**確認点**　対象ノードが Ready になっていること。既存の Pod を見るだけなら次の章の作成操作は不要です。6章へ進みます。

## 3. 練習用の Pod を1つ作る

以下はローカルの minikube に練習用リソースを作成します。Village 本体は Pod の一覧を読み取るだけです。作成・変更・削除の権限が必要なのはこの演習です。

```powershell
kubectl --context=minikube get namespace village-lab
```

NotFound なら新規作成できます。既に存在する場合は別の未使用名を選び、以下のコマンドと設定の village-lab をすべて変更します。接続や権限のエラーなら先に10章を確認します。

```powershell
kubectl --context=minikube create namespace village-lab
kubectl --context=minikube -n village-lab create deployment village-demo --image=nginx:alpine
kubectl --context=minikube -n village-lab rollout status deployment/village-demo --timeout=120s
kubectl --context=minikube -n village-lab get pods --show-labels
kubectl --context=minikube -n village-lab auth can-i list pods
```

Pod が 1/1 Running、権限が yes なら次へ進みます。イメージの初回取得にはネットワーク接続が必要です。Service や外部公開ポートの設定は不要です。

## 4. 村に接続する

アプリを終了し、元の設定をバックアップします。

```powershell
Copy-Item .\WebView2\targets.json ".\WebView2\targets.$(Get-Date -Format yyyyMMdd-HHmmss).bak"
```

練習用には以下を `WebView2/targets.json` の全文として UTF-8 で保存できます。既存の設定を保つ場合は必要なキーだけ変更してください。JSON はコメント・末尾カンマなしで、キーの大文字小文字を合わせます。

```json
{
  "Mode": "Kubernetes",
  "KubeContext": "minikube",
  "Namespace": "village-lab",
  "LabelSelector": "app=village-demo",
  "IntervalSeconds": 5,
  "TimeoutSeconds": 15,
  "CsvFolder": "data",
  "BrowserFolder": "Browser",
  "EventLogFolder": "",
  "MailNotification": { "Enabled": false }
}
```

アプリと同じ範囲で検索し、設定ファイルの構文を確認して起動します。

```powershell
kubectl --context=minikube -n village-lab get pods -l app=village-demo
Get-Content -Raw -Encoding UTF8 .\WebView2\targets.json | ConvertFrom-Json | Select-Object Mode,KubeContext,Namespace,LabelSelector
.\Run.bat
```

**成功の目安**　監視一覧に kubectl と同じ Pod 名が現れ、観測時刻が進みます。「村へ →」で該当の住民を表示します。デモ表示のままなら、起動したファイルと設定場所を7章で照合してください。

## 5. 住民の増減を試す

Village を開いたまま別の PowerShell を使います。各操作後、Pod が落ち着き、村の観測時刻が更新されるまで待ってください。

**1 → 5 人**　新しい住民が増える様子を確認します。

```powershell
kubectl --context=minikube -n village-lab scale deployment/village-demo --replicas=5
kubectl --context=minikube -n village-lab get pods --watch
```

Ctrl+C でコマンドの表示だけを終了します。**5 → 2 人** に減らします。

```powershell
kubectl --context=minikube -n village-lab scale deployment/village-demo --replicas=2
kubectl --context=minikube -n village-lab get pods
```

**同じ人数で入れ替わるケース**　2台が Ready になった後に練習用 Deployment を順次再起動します。

```powershell
kubectl --context=minikube -n village-lab rollout restart deployment/village-demo
kubectl --context=minikube -n village-lab rollout status deployment/village-demo
kubectl --context=minikube -n village-lab get pods
```

| 観測結果 | 村や一覧で見るところ |
|---|---|
| 新しい Pod UID | 新しい住民。新築・入居の演出 |
| Pending | 工事中の足場。待機理由も確認 |
| Running かつ Ready | 準備完了。実際の処理実行は別途確認 |
| 同じ UID でコンテナが再起動 | 一覧の再起動回数 |
| UID が一覧から消える | 退出。正常な縮小でも起こる |
| UID が置き換わる | 人数が同じでも入れ替わりが起こる |

この演習は手動スケールです。HPA による増減も Pod の変化として観測しますが、増減の原因は判別しません。取得間隔内に完結した変化は見逃すことがあります。1棟に最大3人、1ページ12件なので、台数は一覧と上部集計で確認します。

### 演習後

アプリを閉じます。練習用 Deployment だけを片付ける場合は以下を実行します。

```powershell
kubectl --context=minikube -n village-lab delete deployment village-demo
```

専用 Namespace ごと削除すると、その中の全リソースが消えます。自分で今回作った使い捨ての環境で、他の用途がない場合だけ次を実行します。

```powershell
kubectl --context=minikube delete namespace village-lab
```

ローカルクラスタを休止する場合は `minikube stop` を使います。他の作業も停止するので利用状況を確認してください。以前の Context に戻すには `kubectl config use-context 元のContext名` を実行します。

## 6. 既存の Kubernetes 環境を監視する

Windows アプリを動かすユーザーで次を実行します。接続先と Namespace は自分の環境に合わせて変更します。

```powershell
kubectl config get-contexts
$ctx = "minikube"
$ns = "default"
kubectl --context=$ctx -n $ns auth can-i list pods
kubectl --context=$ctx -n $ns get pods --show-labels
```

`samples/targets.kubernetes.json` をひな形にできます。REPLACE_WITH_CONTEXT を実際の名前に変更します。アプリには対象 Namespace の pods の list 権限が必要です。管理者権限は不要です。

| キー | 設定例 | 意味 |
|---|---|---|
| Mode | Kubernetes | Pod を定期取得 |
| KubeContext | minikube | Windows 側の kubeconfig に登録済みの名前。URL ではありません |
| Namespace | default | 1つの名前空間を指定。空欄不可 |
| LabelSelector | 空文字 | 指定した Namespace の全 Pod |
| LabelSelector | app=payments | 該当ラベルを持つ Pod だけ |
| LabelSelector | app=payments,env=dev | 両方を満たす Pod だけ |

職場名はラベル app.kubernetes.io/name、app、管理元の名前、standalone の順に決まります。Deployment 名と異なることがあります。kubectl の既定の Context を変更しても Village の接続先は KubeContext の指定に従います。

## 7. 設定・配布・日常操作

| 起動方法 | 変更する設定 | 反映方法 |
|---|---|---|
| Run.bat・Visual Studio | WebView2/targets.json | 保存後に再ビルドして起動 |
| Publish.bat 発行後 | dist/targets.json または配置先の EXE 隣 | 保存後に EXE を再起動 |
| ブラウザで output/index.html | targets.json は使いません | デモまたはファイルを開く |

Visual Studio では WebView2/RuntimeWorlds.csproj を開きます。配布時は Publish.bat を実行し、dist 一式をコピーします。ファイル名は RuntimeWorlds.exe です。再発行前に設定を退避してください。配布先にも WebView2 Runtime と、Kubernetes 監視なら kubectl.exe が必要です。

| 共通設定 | 既定値 | 用途 |
|---|---|---|
| Mode | Temporal | Kubernetes / Temporal / File / Demo |
| IntervalSeconds | 5 | 取得間隔。2〜600秒。練習は5秒、常設は15〜60秒から調整 |
| TimeoutSeconds | 15 | 2〜120秒。Kubernetes ではプロセス起動と取得に使う制限時間 |
| CsvFolder | data | 監視データの保存先。Kubernetes は live.json |
| BrowserFolder | Browser | WebView2 のユーザーデータ |
| EventLogFolder | 空文字 | 変更履歴が必要なら logs などを指定 |
| Parallelism | 8 | 設定可能範囲1〜16。Pod 取得は1回の一覧照会 |

相対パスは実行中の EXE の場所が基準です。Run.bat の場合は通常 WebView2/bin/Release/net8.0-windows/ 以下です。書き込み可能な場所を選んでください。絶対パスの JSON 表記は次のとおりです。必要なキーを既存の設定に組み込みます。

```json
{
  "BrowserFolder": "D:\\RuntimeVillage\\Browser",
  "CsvFolder": "D:\\RuntimeVillage\\data",
  "EventLogFolder": "D:\\RuntimeVillage\\logs"
}
```

**2画面で使う場合**　dist 一式を別々のフォルダーにコピーし、それぞれの設定を変更します。同じ配置先での二重起動は制限されています。保存先を分離し、同じ対象の通知が重複しないようにします。

### 一覧と村を使い分ける

村モードと監視一覧は同じ受信データを参照します。対象名で選択、右端の「村へ →」で該当ページの家へ移動します。切り替えは監視結果、メール通知判定、記念の庭の累計に影響しません。画面の選択はブラウザに保存します。村の巡回とデモの自動増減は一覧表示中に一時停止します。観測とデモの定期更新は続きます。

一覧には全ページのデータを表示します。名前・職場・状態・村での様子を検索でき、要確認のみ、状態別に絞り込みできます。村側の絞り込みは村へ戻る際に解除します。直近24回の履歴はメモリ上にのみ保持します。取得エラー時は上部に警告が出ます。表示中の値は前回の観測結果です。

Temporal の待ち件数はキュー単位の概算です。同じキュー内の行を合計しないでください。Kubernetes は Pod ごとの再起動回数を表示します。履歴の「その他」には UNKNOWN、Succeeded、Terminating 等が含まれます。現在の正確な状態は状態列に表示します。
箱庭は表示対象を職場ごとにまとめ、最大3人につき1棟を描画します。12件ずつの表示なので、絞り込みやページ移動でも棟数と場所が変わります。上部の集計は取得全体です。自動巡回は14秒ごとに選択対象を変更します。拡大中は緩やかに移動します。「ひかえめ」では移動アニメーションを省略します。カメラを固定する場合は巡回をOFFにします。

マウスホイールで拡大・縮小し、ドラッグで移動します。「全景に戻る」で視点を戻せます。常設モニターで動きが気になるときは「ひかえめ」を選びます。

## 8. Temporal を監視する

ローカルで稼働中の Temporal Server に接続する最小例です。payment は実際に Worker が購読しているキュー名に変更します。Kubernetes 内の Temporal を監視する場合も、Windows から到達できる Temporal の接続先が必要です。Pod を監視する設定とは独立しています。

```json
{
  "Mode": "Temporal",
  "IntervalSeconds": 5,
  "Temporal": {
    "Address": "localhost:7233",
    "Namespace": "default",
    "UseTls": false,
    "TaskQueues": ["payment"],
    "MinimumWorkers": {"payment": {"Workflow": 1, "Activity": 1}},
    "ExecutionEffects": true,
    "MissingCount": 3,
    "RetainMissingSeconds": 600
  }
}
```

Temporal.Address、Temporal.Namespace、Temporal.TaskQueues を実環境に合わせます。TLS接続は UseTls を true にし、APIキーが必要なら TEMPORAL_API_KEY 環境変数を使用します。初回接続失敗は周期ごとに再試行。接続後は既存のClientを継続利用します。

Activity のみ監視する場合は Workflow を 0、Activity を 1 にします。Workflow のみなら逆に設定します。

未指定は各1枠。上限は全体で64枠です。表示はキュー・種別ごとの監視枠で、同じ実プロセスが複数枠に現れる場合があります。MissingCount 回未検出なら OFFLINE と表示します。プロセス停止の確定ではありません。正常な縮小でも過去の枠が RetainMissingSeconds の間残り、通知対象になることがあります。最低枠は残ります。IDLE は直近の実行を確認できない待機相当です。UNKNOWN は実行情報不足など。Backlog はキュー種別ごとに重複を除いた概算で、1つでも不明なら合計は不明です。

ExecutionEffects が true のとき、実行中の最大 ExecutionScanLimit 件と最近終了した最大 RecentClosedLimit 件を名前空間内で検索し、関連する実行の直近最大160イベントから経路を抜粋します。実行照会の予算は最長3秒、終了分の検索窓は最大10秒です。対象外のキューを含む同一実行の履歴が表示される場合があります。完了の取りこぼし、履歴の切り詰め、取得制限があります。全実行の監査には使えません。Worker確認には DescribeTaskQueue、履歴表示には ListWorkflowExecutions、DescribeWorkflowExecution、GetWorkflowExecutionHistoryReverse が必要です。ExecutionEffects を false にすると履歴照会を停止します。

村の下の作業履歴は Activity 登録順の抜粋で、同じ Workflow Task に由来するものを縦に並べます。並列実行の実証や因果関係の完全な復元は行いません。Activity を押すと対応するキューに絞り込みます。表示範囲に対象Workerがいない場合は別の現在枠が選択されることがあります。履歴の担当者名は経路欄で確認してください。

## 9. 外部ファイル・ログ・メール通知

別の収集アプリが Village 形式の JSON を更新する場合の例です。読み取り元と書き込み先は分け、生成側でファイルを一時保存してから置き換えると、途中の内容を読むリスクを減らせます。

```json
{
  "Mode": "File",
  "ExternalFile": "external/live.json",
  "IntervalSeconds": 15
}
```

Temporal では data/live.csv と data/live.json、Kubernetes では必要な項目を抽出した data/live.json を更新します。Mode を File、ExternalFile を外部生成の live.json または14列CSVのパスにすれば定期取得します。File は独自JSONまたはTemporal CSV専用です。90秒または周期の3倍の長い方より古いデータは受け付けません。取得失敗時は前回の表示を残します。ログとスナップショットは内部識別子を含みます。

EventLogFolder に logs などを指定すると状態変化を日別JSONLに出力します。MailNotification.Enabled は既定で false です。実監視中は画面下で手動テスト送信ができます。送信先や画像に含まれる情報を確認してください。SMTP は SmtpHost、SmtpPort、From、To（配列）を設定。初期値は587 STARTTLS。認証時は Username と環境変数 RUNTIME_SMTP_PASSWORD を使用します。Graph は Provider を Graph にし TenantId、ClientId、From、To と環境変数 RUNTIME_GRAPH_SECRET を設定し、送信権限を適切に限定してください。

NotifyFailure は重大なPod異常、NotifyOffline はTemporal連続未検出、NotifyWarning は Pending・NotReady・滞留など、NotifyRecovery は正常復帰。画像取得失敗時は本文のみ送信します。取得不能とPod削除そのものに対するメールはありません。継続通知は ReminderMinutes、画像保存先は ScreenshotFolder です。重複防止はプロセス内だけで、再起動や2画面別起動では重複する可能性があります。

## 10. トラブルシューティング

| 症状 | 確認すること |
|---|---|
| WSL では接続できるが Village は失敗 | Windows PowerShell で Get-Command kubectl.exe と kubectl config get-contexts を確認。WSL 内だけの実行ファイルや証明書パスは Windows から利用できない場合があります |
| minikube kubectl なら動く | Village は kubectl.exe を直接起動します。Windows の PATH に独立した kubectl.exe を追加します |
| Context が見つからない | アプリと同じ Windows ユーザーで Context 名、環境変数 KUBECONFIG、認証用プラグインを確認します |
| Forbidden | 対象 Context と Namespace で auth can-i list pods を確認し、必要な範囲の権限を管理者に依頼します |
| 0件のまま | LabelSelector を空文字にして再起動。kubectl の --show-labels と Namespace を照合します |
| Pending や ImagePullBackOff が続く | 下の describe で Events を確認します。イメージ取得、空きリソース、スケジュール条件を切り分けます |
| 村に以前の住民が残る | 取得失敗時は前回値が残ります。観測時刻と警告、minikube status を確認します |
| 設定を変えても反映されない | 起動した EXE 隣の targets.json、Mode の大文字小文字、JSON 構文、再起動を確認します |
| 保存エラー | data と Browser に書き込めるか、別インスタンスと同じ保存先を使っていないか確認します |

練習用の診断コマンドです。

```powershell
minikube status
kubectl --context=minikube -n village-lab get pods -o wide
kubectl --context=minikube -n village-lab describe pods -l app=village-demo
kubectl --context=minikube -n village-lab get events --sort-by=.metadata.creationTimestamp
```

Pod の詳細出力、スクリーンショット、ログには内部情報が含まれます。共有前に内容を確認し、kubeconfig や認証情報は添付しないでください。

## 参考資料と確認範囲

- [minikube の導入と起動](https://minikube.sigs.k8s.io/docs/start/)
- [Windows 用 kubectl の導入](https://kubernetes.io/docs/tasks/tools/install-kubectl-windows/)
- [kubectl scale](https://kubernetes.io/docs/reference/kubectl/generated/kubectl_scale/)
- 実装の参照先は WebView2/Settings.cs、Program.cs、WorldSource.cs、TemporalMonitor.cs、IncidentMail.cs と同梱 README.md です。

設定例と実装を照合しました。Windows 実機でのビルド、minikube・Temporal への接続、メール送信は未検証です。
