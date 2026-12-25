# RUNTIME v6 | インシデントメール

RuntimeRacer と RuntimeCity の独立した .NET 8 / Windows アプリです。各フォルダにソース、生成済み HTML、設定、ビルド用バッチを収録しました。両方を同時に使う場合は設定と保存先を分けてください。どちらも初期設定は Temporal です。

## まずテストする

1. Windows x64 で .NET 8 SDK、WebView2 Runtime を用意し、書き込みできる場所に展開します。初回の NuGet 復元には接続が必要です。
2. 各アプリの WebView2/targets.json を編集します。既存設定を使う場合は新しい MailNotification オブジェクトを既存ファイルの最上位に追加します。Mode や接続先は各 README.txt を参照してください。
3. Enabled は false のまま、以下の送信先を設定します。Run.bat で起動し、画面下の「テスト送信」で宛先を確認します。テストは OFF でも手動送信できます。画像を添付する場合は先に画面内容を確認してください。
4. テスト受信後に Enabled を true にして再起動します。配布は Publish.bat を使い、dist フォルダ一式を配置します。配布後は EXE と同じ場所の targets.json が有効です。再発行前に設定をバックアップしてください。
5. Windows での一括ビルド確認には同梱の Build-Check.bat を使用できます。監視アプリの起動やメール送信は行いません。

## 社内 SMTP

MailNotification 内の Provider を SMTP、SmtpHost を社内リレー名、From を許可された送信者、To を ["ops@example.com"] のような配列にします。初期値は 587 / STARTTLS。暗黙 TLS の 465 には非対応です。認証なしの社内リレーは Username を空にします。認証を使う場合は Username を設定し、パスワードはアプリ起動ユーザーの環境変数 RUNTIME_SMTP_PASSWORD に設定します。暗号化なしでのパスワード認証は拒否します。平文のリレーは画像も暗号化されないため避けてください。

## Microsoft 365

Provider を Graph、TenantId と ClientId に GUID、From に送信元メールボックスの UPN、To に宛先配列を指定します。アプリ資格情報で送信します。管理者が送信権限 Mail.Send を構成し、送信可能なメールボックスを限定してください。シークレットの値は環境変数 RUNTIME_GRAPH_SECRET から読み込みます。パスワードやシークレットは JSON に記載しません。環境変数名は PasswordEnvironment / SecretEnvironment で変更できます。

## 通知ルール

- Temporal、Nomad、更新中の File / Http が対象です。Manual、Demo、HTML 単独では送信しません。実監視中の RACE DEMO は有効です。EventLogFolder は空でも動作します。
- NotifyFailure は Nomad Failed などの障害、NotifyOffline は Temporal の連続未検出です。連続未検出は停止確定ではありません。画面では従来どおり警告です。NotifyWarning を有効にすると BUSY、Pending 等も含みます。Temporal の単なる UNKNOWN は復旧にも障害にも数えません。IDLE と RUNNING は BUSY がなければ正常です。
- 初回から異常なら通知します。1回の更新分をまとめ、対象ごとの同じ異常は ReminderMinutes 分後に再通知します。0 は再通知なし。NotifyRecovery で正常に戻った時に経過秒数を送ります。監視対象から消えた場合、計画停止、データ取得エラー、古いデータは復旧とみなしません。接続エラー自体のメールは対象外です。
- FocusOnAlert で優先度の高い先頭1件に移動します。複数件は本文に列挙します。撮影のために表示が切り替わります。現在の視点を維持したい場合は false にします。ScreenshotDelaySeconds は 0〜15 秒。画像は撮影時点の WebView2 内だけで、下部の Windows ステータスバーは含みません。待機中に状態が変わった場合は本文の検知情報を優先してください。
- AttachScreenshot は JPEG 添付です。最小化・撮影失敗・画像が 2,800,000 バイト超の場合は本文のみ送信します。ScreenshotFolder は空なら保存せず、screenshots などを指定すると EXE 基準で保存します。絶対パスも可。画像の自動削除はありません。画面内のホスト名などの機密情報に注意し、保存先と受信者を限定してください。
- 状態はアプリ実行中のメモリに保持します。再起動で初期化されます。送信は非同期、最大24件待機、送信失敗時の永続キューや即時リトライはありません。継続通知の起点は検知時です。終了時の未送信分は失われます。画面下の「受付済」はメールサーバーの受付で、受信保証ではありません。
- 動作確認は専用のテスト宛先で行います。File モードで実時刻のテスト CSV を更新し、正常 → Failed → 同一状態 → Running の順に切り替え、障害と復旧が各1通届くことを確認してください。最小化した場合は本文のみ届くことも確認してください。

## 検証範囲

Node.js 上の模擬 WebView2 と Canvas で両アプリの画面コード、通知判定とフォーカスを検証しました。Windows ビルド、WebView2 の実撮影、実サーバーへの送信は未検証です。
