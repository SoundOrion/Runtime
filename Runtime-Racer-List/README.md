# RUNTIME RACER ｜ 監視一覧

## 試し方

output/index.html を開き「監視一覧」→「一覧を表示」。初期デモは Temporal の架空データです。「データ・設定」から data/nomad-example.csv を開くと Nomad のデモも確認できます。HTML 単体は Temporal や Nomad に直接接続しません。

- 上部の「監視一覧」「サーキットへ」で切り替えます。名前を押すと選択、「追跡 →」で対象車両を追跡します。選択行は一覧に戻っても維持されます。
- 前回一覧を選んだかをブラウザに保存します。URL の ?list=1 でも一覧に直接入れます。
- 表は左右にスクロールできます。履歴は表示時点までの最大24サンプルです。右端が最新で、棒にカーソルを置くと時刻と判定理由を確認できます。緑・黄・赤・紫は共通の判定色です。— は欠測または値なしです。
- 一覧中は監視を続けながら、自動中継と自動レース復帰を停止します。サーキットに戻ると復帰条件を再計時します。メール通知の FocusOnAlert が有効なら、撮影時の追跡切り替えは従来どおり優先します。
- 通信エラー時は前回値が残ることがあります。エラー表示と時刻を確認してください。監視構成が変わると履歴は再開し、残存する枠は選択を維持します。

## 見方

Temporal はキューと種別と番号で決まる監視枠です。履歴は同じ枠に対する記録で、Identity が交代することがあります。W は Workflow、A は Activity です。RUNNING は実行の観測、IDLE は待機相当、UNKNOWN は確認不足、OFFLINE は連続未検出です。ポーリングの確認と処理実行の観測は異なります。緑は元の監視判定で警告が出ていない意味です。UNKNOWN と緑が並ぶこともあります。BUSY は滞留で、実行状態と併記します。滞留概算と検出数は同じキュー・種別内の共有値なので行ごとに合計しないでください。

Nomad はタスクの状態、ジョブ、配置先、再起動回数、直近イベント、Allocation ID などを表示します。停止・完了と障害を区別します。汎用 CSV では遅延・連続失敗・CPU などに切り替わります。

## Windows で使う

.NET 8 SDK と WebView2 Runtime がある Windows で WebView2/targets.json の接続先とキューを確認し、Run.bat を実行します。添付の初期設定は Temporal、5秒周期、メール無効です。Nomad の場合は Mode を Nomad に変更し NomadAddress などを設定します。配布用は Publish.bat で dist に出力します。配布後は EXE の隣の targets.json を編集し再起動します。

## 編集

今回の一覧本体は src/board.js、マークアップと CSS は src/index.html、連携は src/app.js、src/assets.js、src/race.js です。C# と targets.json は添付版を使用しています。既存の画像とサンプル CSV を同梱しています。

編集後は Build-HTML.bat を実行して output/index.html を再生成してからビルドします。Python 3.10 以降なら python build.py でも再生成できます。assets/gt、jet、cars は車両、sky、background は背景です。data/snapshot.csv を置いた場合は HTML に内容が含まれるので配布前に確認してください。
