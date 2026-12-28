# Runtime Village Web 4.1.0

Windows版 v4.0.2 から分岐した ASP.NET Core 8 版です。Linux Pod で C# の BackgroundService が監視を続け、ブラウザは同じサーバーから HTML と最新の観測結果を取得します。WebView2、Windows デスクトップ、コンテナ内の kubectl は不要です。

## 構成とデータの流れ

**1つの Deployment で選ぶ監視先は1種類です。** Kubernetes 上でアプリを動かし、そのクラスタの Pod を見る場合は Kubernetes モード、Temporal Worker を見る場合は Temporal モードを選びます。どちらも閲覧用 PC に .NET や WebView2 は不要です。

```mermaid
flowchart TD
  K[Kubernetes API] -->|Pod・Deployment| C
  T[Temporal Server] -->|Poller・Backlog・実行履歴| C
  subgraph VM[Runtime Village Pod]
    C[C# BackgroundService で片方を収集] --> M[メモリ上の最新値]
    M --> A[ASP.NET Core 8]
    H[結合済み HTML] --> A
  end
  A -->|HTTP 8080| S[ClusterIP Service]
  S -->|検証時は port-forward| B[ブラウザ]
  B --> V[広域マップ・村・監視一覧]
  B --> D[ブラウザ内の日記・対応記録]
```

矢印はデータの流れです。問い合わせは C# から監視先へ、ブラウザから Web API へ行います。収集した監視値はブラウザ間で共通です。担当者のメモや予約はブラウザ間で共有されません。

### どこで何が動くか

| 層 | 実装 | 主な役割 |
|---|---|---|
| Web サーバー | `Program.cs` | 設定の検証、認証、収集サービスの選択、最新値の保持、API |
| Kubernetes | `PodCollector.cs` | ServiceAccount で Pod と Deployment を照会。ホスト側の kubeconfig は使用しません |
| Temporal | `TemporalWorkerService.cs` | 接続・定期照会・失敗時の再試行 |
| 判定・実行履歴 | `TemporalMonitor.cs`、`ExecutionProbe.cs` | 監視枠、未検出回数、滞留判定、実行の手掛かりを集計 |
| Web 画面 | `src/http.js`、`src/data.js` | 最新値の取得、重複除外、表示状態への変換 |
| 地図と村 | `src/atlas.js`、`src/islands.js`、`src/village.js` | 依存関係、島、住民の描画 |
| 配布 | `Dockerfile`、`k8s/` | UI の結合、C# の発行、Linux コンテナの配置 |

### 更新間隔と保存先

既定では C# が10秒周期で監視先に問い合わせ、各ブラウザは応答を受けてから約5秒後に再取得します。例えばブラウザが5台あっても、収集処理は1レプリカなら1系列です。1回の収集で、ページ数やキュー数に応じて複数の API 呼び出しが発生します。

| 項目 | 保存先 | 再起動時の扱い |
|---|---|---|
| 最新値、Temporal 未検出回数 | Pod 内メモリ | Pod の再作成で初期化 |
| 村の日記 | ブラウザの IndexedDB | 同じブラウザ・接続元・監視設定で参照。直近24時間、最大18,000時点、概算48 MiB の範囲 |
| 修理記録と保守予定 | ブラウザの localStorage | 同じ保存領域でのみ継続。最近の操作は100件まで |
| 共通の村・航路 | 任意の ConfigMap | 環境変数として起動時に読込。更新時は Pod 再起動と画面の再読み込みが必要 |
| ログイン用パスワード | Kubernetes Secret | Deployment を再起動しても同じ Secret を利用 |

常設モニターを閉じても収集は続きます。サーバー側には過去の観測を蓄積しないため、翌朝に前夜の全履歴を取得する用途には別途保存機能が必要です。レプリカを増やすとそれぞれが独立して収集し、カウンターも分かれます。現行の推奨は同梱設定の1レプリカです。

### 目的別の入口

| 目的 | 使うもの |
|---|---|
| 画面だけ試す | `output/index.html` |
| Visual Studio で開発する | `RuntimeVillage.csproj` |
| minikube の Pod を見る | `Start-Minikube.bat` |
| minikube から Temporal を見る | `k8s/temporal.yaml` を編集後、`Start-Minikube.bat temporal` |
| 既存クラスタに配置する | 次の「既存クラスタへの配置」を参照 |

## まずデモを試す

- output/index.html を直接開くと単体デモになります。実監視は必ずサーバーの URL を開いてください。
- Visual Studio で RuntimeVillage.csproj を開いて実行、または .NET 8 SDK で次のコマンドを使います。既定は Demo です。PowerShell 版の Verify.ps1 は Release ビルド、ポート15081での起動、ready、未認証401、認証後のHTMLをチェックします。

~~~powershell
dotnet run --project RuntimeVillage.csproj
# http://127.0.0.1:5080/
~~~

- Docker だけで試す場合は次のとおりです。イメージのビルド中に Node.js で UI を結合し、.NET SDK で発行します。初回はベースイメージの取得と NuGet の復元が必要です。

~~~powershell
docker build -t runtime-village:4.1.0 .
docker run --rm -p 127.0.0.1:8080:8080 runtime-village:4.1.0
~~~

## Windows から minikube に導入

minikube、kubectl、ドライバー（Dockerなど）を準備します。PowerShell を展開先で開き、既定プロファイル minikube を使用します。作成されるリソースは k8s フォルダーで確認できます。

~~~powershell
minikube start
kubectl --context=minikube get pods -n default
.\Start-Minikube.bat
~~~

1. コンテナイメージをビルドし、runtime-village 名前空間に ServiceAccount、ClusterIP Service、ログイン用 Secret、Deployment を作成します。default 名前空間には Pod と Deployment を list する Role と RoleBinding を作成します。PowerShell の実行制限がある端末では組織の手順に従ってください。
2. http://127.0.0.1:8080/ を開き、ユーザー名 village と初回にコンソールに表示された自動生成パスワードを使います。画面共有時はご注意ください。再実行時は既存の Secret を使います。
3. default が空なら、次の操作で検証用 Deployment を作成できます。別のターミナルで実行し、約10〜20秒ごとに住民と村役場を確認します。名前が既に使われている場合は別名に変更し、今回作成したものだけを削除してください。

~~~powershell
kubectl --context=minikube -n default create deployment village-trial --image=nginx:alpine
kubectl --context=minikube -n default scale deployment/village-trial --replicas=3
kubectl --context=minikube -n default scale deployment/village-trial --replicas=1
kubectl --context=minikube -n default delete deployment village-trial
~~~

Ctrl+C でローカル転送を閉じても Pod は稼働します。再接続は次のコマンドだけで行えます。

~~~powershell
kubectl --context=minikube -n runtime-village port-forward service/runtime-village 8080:8080
~~~

既存パスワードの確認には Secret の読み取り権限が必要です。表示内容を共有しないでください。

~~~powershell
$encoded = kubectl --context=minikube -n runtime-village get secret village-login -o jsonpath='{.data.password}'
[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded))
~~~

## 監視する Namespace と間隔

k8s/kubernetes.yaml の Village__Namespace と k8s/read-default.yaml 内の Role と RoleBinding の metadata.namespace を同じ監視先に変更します。subjects の namespace はアプリ側の runtime-village のままです。不要になった旧 RoleBinding と Role は旧設定を使って削除してください。

| 環境変数 | 既定 | 用途 |
|---|---|---|
| Village__Mode | Demo | Kubernetes または Temporal を明示して実監視 |
| Village__Namespace | default | Kubernetes 監視先1か所 |
| Village__LabelSelector | 空 | 例 app=orders。Deployment 自身にも適用 |
| Village__CollectDeployments | true | 村役場の希望数・Ready数。無効なら対応する Role のルールを削除可能 |
| Village__IntervalSeconds | 10 | C# 収集間隔。2〜600秒 |
| Village__TimeoutSeconds | 10 | 2〜90秒 |
| Village__Parallelism | 4 | Temporal 同時照会数。1〜16 |
| VILLAGE_PASSWORD | 未設定 | 実監視では16文字以上必須。ASCIIのランダム値を推奨 |

Pod API は ServiceAccount の CA とトークンを用い、ページごとにトークンを再読込します。1リソース種別5000件までです。小規模向けなので対象が多い場合はラベルを指定してください。Role の list 権限は対象 Namespace 全体に及びます。ラベル指定はアクセス制御にはなりません。

## Temporal を監視する場合

同じアプリを Temporal モードで起動できます。Temporal サーバーや Worker は別途必要です。k8s/temporal.yaml の Address、Namespace、TaskQueues、MinimumWorkers を実環境に合わせます。既定例では order の Workflow と Activity を各1枠監視します。Activity だけなら Workflow を 0 にします。キューを増やす場合は Village__Temporal__TaskQueues__1 のように連番で指定します。実行状態の照会にはワークフロー一覧・詳細・履歴を読む権限も必要です。取得範囲の制限で判別できない場合があります。

~~~powershell
.\Start-Minikube.bat temporal
~~~

同じ Deployment を切り替える構成です。2種類を並行して使う場合は別の名前空間または別名の Deployment と Service に分けてください。Temporal 版は ServiceAccount トークンをマウントしません。先に Kubernetes 版を導入した場合、不要な RoleBinding と Role は kubectl --context=minikube delete -f k8s/read-default.yaml で取り除けます。

TLS は Village__Temporal__UseTls を true にします。APIキーが必要なら runtime-village 内の Secret temporal-access の api-key に登録します。キーは TLS 有効時にだけ使用されます。サンプルは内部検証用の非TLS接続です。

### Temporal の設定例

同一の order キューで Activity だけを監視する場合は、既存の環境変数を次の値に変更します。両方を 0 にする設定は無効です。

~~~yaml
- {name: Village__Temporal__TaskQueues__0, value: order}
- {name: Village__Temporal__MinimumWorkers__order__Workflow, value: "0"}
- {name: Village__Temporal__MinimumWorkers__order__Activity, value: "1"}
~~~

主な既定値は次のとおりです。環境変数には各設定名の前に `Village__Temporal__` を付けます。

| 設定名 | 既定値 | 意味 |
|---|---|---|
| MissingCount | 3 | 連続未検出で Lost と判定する回数 |
| WarningSeconds / CriticalSeconds | 120 / 300 | 最終 Poll から Late / Stale とする秒数 |
| BacklogWarning / BacklogCritical | 100 / 1000 | 滞留概算の High / Critical 判定 |
| ExecutionEffects | true | 実行履歴などから処理中の手掛かりを取得 |
| ExecutionScanLimit / RecentClosedLimit | 8 / 4 | 実行中・直近終了の調査上限 |

最小監視枠の合計は64以下です。未検出回数は経過秒数と異なるため、取得間隔を長くすると検出までの時間も長くなります。

## 広域マップ・日記・修理屋さん

地図設定がなくても職場ごとに村が生成されます。Temporalは同名キューの Workflow と Activity をまとめます。地図設定から表示名や航路を編集し JSON を保存できます。samples/atlas.kubernetes.json の groups を実際の職場名に合わせ、次のように共通設定にします。

~~~powershell
kubectl --context=minikube -n runtime-village create configmap village-map --from-file=atlas.json=samples/atlas.kubernetes.json --dry-run=client -o yaml | kubectl --context=minikube apply -f -
kubectl --context=minikube -n runtime-village rollout restart deployment/runtime-village
~~~

設定は VILLAGE_ATLAS として起動時に読みます。航路は依存関係や取得した Temporal 履歴を表します。利用先の異常は確認候補として扱い、障害判定を他の村へ伝播させません。

- ブラウザは収集周期の半分ごとに GET /api/live を読みます。監視先への問い合わせは1レプリカにつき1系列です。重複結果は除外します。サーバーは最新値のみをメモリに保持し、再起動すると初回取得待ちになります。
- 日記は画面を開いて観測した分をブラウザの IndexedDB に、対応状況と保守予定は localStorage に記録します。閉じていた期間の履歴は復元できません。端末間の共有や永続DB、監査ログはありません。端末の共用や機密情報の入力に注意してください。
- Windows版の画面撮影・メール、CSV保存・自動読込、外部 live.json の村の統合は含みません。デモの手動ファイル読込は利用できます。計画保守は表示用です。実際の Pod や Worker を操作しません。
- 以前の targets.json は読み込みません。環境変数で設定します。監視先・時刻・設定変更によってローカル履歴の参照範囲が変わることがあります。

## 既存クラスタへの配置

以下は PowerShell の例です。専用の検証環境で、接続先と監視対象の名前空間を確認してから実行します。イメージを登録できるレジストリ、対象クラスタからのイメージ取得権限と、必要なリソースの作成権限を用意してください。

1. `kubectl config get-contexts` で対象を確認します。以下のコンテキスト名とイメージ名を置き換えます。
2. 選択した Deployment の `image` を登録先と一致させ、必要なら `imagePullSecrets` を設定します。
3. `base.yaml` を適用した後、運用環境の Secret 管理手順で `runtime-village` 名前空間に `village-login` を作り、`password` キーに16文字以上のランダムな文字列を設定します。ログイン名は `village` 固定です。秘密情報を YAML や Git に含めないでください。

~~~powershell
$ctx = "my-cluster"
$image = "registry.example.com/ops/runtime-village:4.1.0"
docker build -t $image .
docker push $image
kubectl --context $ctx apply -f k8s/base.yaml
# ここで Secret を用意し、選択した YAML の image を確認
kubectl --context $ctx -n runtime-village get secret village-login
~~~

4. Kubernetes モードでは次の2ファイルを適用します。Temporal モードでは代わりに `k8s/temporal.yaml` だけを適用します。2つの Deployment 定義は同じ名前のため、フォルダー一括適用は避けてください。

~~~powershell
kubectl --context $ctx apply -f k8s/read-default.yaml
kubectl --context $ctx apply -f k8s/kubernetes.yaml
kubectl --context $ctx -n runtime-village rollout status deployment/runtime-village
kubectl --context $ctx -n runtime-village port-forward service/runtime-village 8080:8080
~~~

5. ブラウザで `http://127.0.0.1:8080/` を開き、デモ表示になっていないこと、対象名と観測時刻が更新されることを確認します。認証後、同じブラウザで `/api/live` を開くと元データを確認できます。ホスト名や実行 ID が含まれるため、共有時にはマスクしてください。

## API と障害の切り分け

| GET | 認証 | 何を確認するか |
|---|---|---|
| `/` | 実監視で必須 | Web 画面の取得 |
| `/health/live` | 不要 | プロセスの応答 |
| `/health/ready` | 不要 | Web 画面を提供できること |
| `/api/live` | 実監視で必須 | 最新の観測。Kubernetes は pods と plans、Temporal は csv と routes を含む JSON |
| `/api/atlas` | 実監視で必須 | 共通の地図設定。未設定なら null |

**Pod が Ready でも監視先への接続が成功しているとは限りません。** 収集状況は実監視モードの `/api/live` と画面の観測時刻で確認します。Demo はブラウザ内で動くため、この API に実測値は入りません。

| 症状 | 最初に確認する箇所 |
|---|---|
| ImagePullBackOff | イメージのタグ、レジストリ権限、minikube のプロファイル |
| CreateContainerConfigError | village-login と password キーの有無 |
| 画面が401 | ログイン名、Secret、パスワード変更後の Pod 再起動 |
| 画面が開くが API が503 | 初回取得待ち、Pod のログ、監視先の名前解決・接続・権限 |
| Kubernetes API が403 | RoleBinding の subject、監視先 Namespace、list 権限 |
| Pod は見えるが村役場が未取得 | deployments.apps の list 権限、CollectDeployments、タイムアウト |
| Temporal の住民が不明 | Namespace、キュー名、Workflow と Activity の監視枠、履歴取得権限 |
| 実測時刻が範囲外 | ブラウザとクラスタの時計、更新停止、古いデータ |
| 他の端末で修理記録が見えない | 現行版は端末・ブラウザごとの保存。接続先のホスト名とポートも確認 |

## 運用の確認

GET /health/live と /health/ready は Web プロセスが応答できるかを返します。監視先が停止しても画面を開ける設計です。実際の取得状況は認証付き GET /api/live を確認します。初回待ち、取得失敗、更新停止は503です。画面は前回値を残して警告し、再試行します。ブラウザとサーバーの時計を合わせてください。

~~~powershell
kubectl --context=minikube -n runtime-village get pods
kubectl --context=minikube -n runtime-village logs deployment/runtime-village --tail=50
kubectl --context=minikube -n runtime-village describe deployment runtime-village
~~~

- 実運用ではイメージを専用レジストリに push し、マニフェストの image を更新してください。同一タグの再実行では古い Pod が残ることがあるため、変更時は新しいタグを使用します。Secret village-login の password キーをあらかじめ用意し、base.yaml、必要な権限、選択した Deployment の順に適用します。
- 既定は ClusterIP とローカル転送です。Basic 認証は暗号化を提供しません。外部や共有ネットワークで使う前に TLS 終端、アクセス制限、ネットワークポリシー等を構成し、平文のまま公開しないでください。Ingress はルートパスを想定します。Demo は既定で認証なしです。
- 検証環境の撤去は使用した Deployment の YAML、read-default.yaml、base.yaml の順に kubectl delete -f で行います。base.yaml は名前空間ごと削除します。専用環境であることを確認し、他のリソースがある場合は名前空間を削除しないでください。

## 開発と確認範囲

UI の編集後は node build-html.cjs を実行してから再ビルドします。Docker では自動実行します。node atlas-test.cjs と node http-test.cjs は @napi-rs/canvas を使う模擬テストです。梱包時に Node で地図・画面遷移・通信失敗・復旧・Temporal表示を確認し、YAML と csproj を構文検査しました。.NET コンパイル、Docker、PowerShell、実クラスタでの動作は未検証です。
