using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
using System.Diagnostics;

internal static class Program
{
    [STAThread]
    static void Main()
    {
        ApplicationConfiguration.Initialize();
        using var mutex = new Mutex(true, @"Local\PingVillage_v1", out bool first);
        if (!first) { MessageBox.Show("既に起動しています"); return; }

        var root = Environment.GetEnvironmentVariable("PING_VILLAGE_DEV_ROOT") ?? AppContext.BaseDirectory;
        var config = Path.Combine(root, "targets.json");
        try
        {
            var settings = Settings.Load(config);
            if (settings == null) return;

            var browserFolder = Path.GetFullPath(
    Environment.ExpandEnvironmentVariables(settings.BrowserFolder),
    AppContext.BaseDirectory
);

            Directory.CreateDirectory(browserFolder);

            var csvFolder = settings.Mode == "Ping" ? settings.ResolveCsvFolder() : "";
            if (settings.Mode == "Ping")
                try
                {
                    Directory.CreateDirectory(csvFolder);
                    using var probe = new FileStream(Path.Combine(csvFolder, Path.GetRandomFileName()),
                        FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.DeleteOnClose);
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    throw new IOException($"CSV 保存先に書き込めません。CsvFolder と権限を確認してください。{Environment.NewLine}{csvFolder}{Environment.NewLine}{e.Message}", e);
                }
            Run(settings, csvFolder, browserFolder, config);
        }
        catch (Exception e) { MessageBox.Show(e.Message + Environment.NewLine + config, "起動エラー"); }
    }

    static void Run(Settings settings, string csvFolder, string browserFolder, string config)
    {
        using var form = new Form { Text = "PING VILLAGE  /  " + settings.Mode, WindowState = FormWindowState.Maximized };
        var web = new WebView2 { Dock = DockStyle.Fill };
        var bar = new StatusStrip();
        var status = new ToolStripStatusLabel(settings.Mode == "Demo" ? "デモ再生・監視なし" : settings.Mode + "  読み込み中") { Spring = true, TextAlign = System.Drawing.ContentAlignment.MiddleLeft };
        bar.Items.Add(status);
        void Link(string text, string path)
        {
            var item = new ToolStripStatusLabel(text) { IsLink = true };
            item.Click += (_, _) => Process.Start(new ProcessStartInfo("explorer.exe", File.Exists(path) ? "/select,\"" + path + "\"" : "\"" + path + "\"") { UseShellExecute = true });
            bar.Items.Add(item);
        }
        Link("設定ファイルの場所", config); if (settings.Mode == "Ping") Link("CSV フォルダ", csvFolder);
        if (settings.Mode == "File") Link("読込元の場所", Path.GetDirectoryName(settings.ExternalCsv)!);
        form.Controls.Add(web); form.Controls.Add(bar);
        var page = new UriBuilder(new Uri(Path.Combine(AppContext.BaseDirectory, "index.html"))) { Fragment = $"input={settings.Mode}&seconds={settings.IntervalSeconds}" }.Uri;
        bool ready = false, started = false;
        void Deliver(string csv, string error)
        {
            if (form.IsDisposed || !form.IsHandleCreated) return;
            try
            {
                form.BeginInvoke(new Action(() =>
                {
                    if (form.IsDisposed) return;
                    status.Text = error.Length > 0 ? "取得エラー  " + error :
                        settings.Mode == "Manual" ? "CSV 再生・自動更新なし" :
                        settings.Mode == "Ping" ? $"Ping  {settings.Targets.Length}台  /  {settings.IntervalSeconds}秒周期  /  連続{settings.FailuresToDown}回の失敗で障害  /  Shift を押しながら起動で取得方法を変更" : $"{settings.Mode}   /   {settings.IntervalSeconds} 秒周期   /   取得 {DateTime.Now:HH:mm:ss}";
                    if (ready && web.Source == page) web.CoreWebView2.PostWebMessageAsString(csv);
                }));
            }
            catch (InvalidOperationException) { }
        }
        using Microsoft.Extensions.Hosting.BackgroundService? worker = settings.Mode switch
        {
            "Demo" => null,
            "Ping" => new PingWorker(settings, csvFolder, Deliver),
            _ => new CsvReaderWorker(settings, Deliver)
        };
        form.Shown += async (_, _) =>
        {
            try
            {
                var env = await CoreWebView2Environment.CreateAsync(null, browserFolder);
                await web.EnsureCoreWebView2Async(env);
                web.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = false;
                web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                web.CoreWebView2.NavigationStarting += (_, e) => { e.Cancel = !Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) || u != page; if (!e.Cancel) ready = false; };
                web.CoreWebView2.NewWindowRequested += (_, e) => e.Handled = true;
                web.NavigationCompleted += (_, e) =>
                {
                    ready = e.IsSuccess && web.Source == page;
                    if (!ready) { status.Text = "画面の読み込み失敗"; return; }
                    if (settings.Mode == "Ping")
                        web.CoreWebView2.PostWebMessageAsJson(System.Text.Json.JsonSerializer.Serialize(
                            new { targets = settings.Targets }));
                    if (!started && worker != null) { started = true; _ = Task.Run(() => worker.StartAsync(CancellationToken.None)); }
                };
                web.Source = page;
            }
            catch (Exception e) { MessageBox.Show(e.Message); form.Close(); }
        };
        Application.Run(form);
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(4));
        if (worker != null) worker.StopAsync(stop.Token).GetAwaiter().GetResult();
    }
}
