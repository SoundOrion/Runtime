using System.Text;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

// Opt-in daily log. Only the local monitor page may submit live events.
internal static class EventJournal
{
    public static void Attach(CoreWebView2 core, Settings settings, Uri page, StatusStrip bar)
    {
        if (string.IsNullOrWhiteSpace(settings.EventLogFolder) ||
            settings.Mode is "Demo" or "Manual") return;

        var indicator = new ToolStripStatusLabel("ログ待機");
        bar.Items.Add(indicator);
        string folder;
        try
        {
            folder = (settings with { CsvFolder = settings.EventLogFolder }).ResolveCsvFolder();
            Directory.CreateDirectory(folder);
        }
        catch (Exception) { indicator.Text = "ログ保存先エラー"; return; }

        var gate = new SemaphoreSlim(1, 1);
        bool failed = false;
        int pending = 0;
        core.WebMessageReceived += async (_, e) =>
        {
            if (!Uri.TryCreate(e.Source, UriKind.Absolute, out var source) ||
                source.GetLeftPart(UriPartial.Path) != page.GetLeftPart(UriPartial.Path)) return;
            try
            {
                string json = e.WebMessageAsJson;
                if (json.Length > 4000000 || pending >= 32) throw new InvalidDataException();
                using var doc = JsonDocument.Parse(json);
                if (doc.RootElement.ValueKind != JsonValueKind.Object ||
                    !doc.RootElement.TryGetProperty("monitorEvents", out var events)) return;
                var lines = new StringBuilder();
                foreach (var entry in events.EnumerateArray())
                {
                    if (entry.GetProperty("source").GetString() == "監視")
                        lines.AppendLine(JsonSerializer.Serialize(entry));
                }
                if (lines.Length == 0) return;
                var file = Path.Combine(folder, $"events-{DateTime.Now:yyyy-MM-dd}.jsonl");
                pending++;
                await gate.WaitAsync();
                try { await File.AppendAllTextAsync(file, lines.ToString(), new UTF8Encoding(false)); }
                finally { pending--; gate.Release(); }
                if (!bar.IsDisposed && !failed) indicator.Text = "ログ保存中";
            }
            catch (Exception)
            {
                failed = true;
                if (!bar.IsDisposed) indicator.Text = "ログ保存エラー";
            }
        };
    }
}
