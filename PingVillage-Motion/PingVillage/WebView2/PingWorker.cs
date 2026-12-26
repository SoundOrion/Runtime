using Microsoft.Extensions.Hosting;
using System.Net;
using System.Net.NetworkInformation;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal record Target(string Name, string Address);
internal record Settings(int IntervalSeconds, int TimeoutMs, int FailuresToDown, Target[] Targets)
{
    public string Mode { get; init; } = "Ping";
    public bool ShowPicker { get; init; } = false;
    public string ExternalCsv { get; init; } = "external/live.csv";
    public string HttpUrl { get; init; } = "http://localhost/data/live.csv";
    public string CsvFolder { get; init; } = "data";
    public string BrowserFolder { get; init; } = "Browser";

    public string ResolveCsvFolder()
    {
        var value = Environment.ExpandEnvironmentVariables(CsvFolder ?? "").Trim();
        if (value.Length == 0 || (Path.IsPathRooted(value) && !Path.IsPathFullyQualified(value)))
            throw new InvalidDataException("CsvFolder に相対パスまたは完全な絶対パスを指定してください。");
        if (Regex.IsMatch(value, "%[^%]+%"))
            throw new InvalidDataException("CsvFolder の環境変数を確認してください。");
        return Path.TrimEndingDirectorySeparator(Path.GetFullPath(value, Environment.GetEnvironmentVariable("PING_VILLAGE_DATA_ROOT") ?? AppContext.BaseDirectory));
    }

    public static Settings? Load(string path)
    {
        var s = JsonSerializer.Deserialize<Settings>(File.ReadAllText(path))
            ?? throw new InvalidDataException("設定が空です");
        if ((Control.ModifierKeys & Keys.Shift) != Keys.None) s = s with { ShowPicker = true };
        var chosen = Startup.Select(s);
        if (chosen == null) return null;
        s = chosen;
        if (s.Mode is "File" or "Manual")
            s = s with { ExternalCsv = (s with { CsvFolder = s.ExternalCsv }).ResolveCsvFolder() };
        if (s.Mode == "Http" && (!Uri.TryCreate(s.HttpUrl, UriKind.Absolute, out var uri) ||
            uri.Scheme is not ("http" or "https") || uri.UserInfo.Length != 0))
            throw new InvalidDataException("HTTP(S) の URL を確認してください。");
        if (s.Mode is "Manual" or "Demo") return s with { IntervalSeconds = 5 };
        if (s.IntervalSeconds is < 2 or > 60) throw new InvalidDataException("周期は2～60秒です。");
        if (s.Mode != "Ping") return s;
        if (s.TimeoutMs is < 100 or > 10000 ||
            s.FailuresToDown is < 1 or > 10 || s.Targets is not { Length: >= 1 and <= 64 })
            throw new InvalidDataException("周期 2～60秒、タイムアウト 100～10000ms、障害判定 1～10回、対象 1～64台");

        var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        for (int i = 0; i < s.Targets.Length; i++)
        {
            var t = s.Targets[i];

            if (t == null || Uri.CheckHostName(t.Address) == UriHostNameType.Unknown)
                throw new InvalidDataException(
                    "Name の形式・重複または Address を確認してください");

            if (string.Equals(t.Address, "localhost", StringComparison.OrdinalIgnoreCase) ||
                (IPAddress.TryParse(t.Address, out var ip) && IPAddress.IsLoopback(ip)))
            {
                t = t with { Name = Environment.MachineName };
            }

            if (!Regex.IsMatch(t.Name ?? "", @"\A[\p{L}\p{N}_][\p{L}\p{N}_.:-]{0,63}\z") ||
                !names.Add(t.Name))
                throw new InvalidDataException(
                    "Name の形式・重複または Address を確認してください");

            s.Targets[i] = t;
        }

        return s;
    }
}

// Every collector returns one sample per host. Missing measurements stay empty in CSV.
internal sealed record HostSample(string Host, string Status, long? Latency = null,
    int? Failures = null, double? Cpu = null, double? Memory = null, int? Queue = null,
    int? Errors = null, double? Mbps = null, string Parent = "")
{
    public const string Header = "time,host,parent,cpu,memory,queue,latency,errors,mbps,status,failures";
    public string ToCsv(string time) => FormattableString.Invariant(
        $"{time},{Host},{Parent},{Cpu},{Memory},{Queue},{Latency},{Errors},{Mbps},{Status},{Failures}");
}

internal sealed class PingWorker(Settings settings, string folder, Action<string, string> deliver) : BackgroundService
{
    readonly int[] failures = new int[settings.Targets.Length];

    async Task<HostSample> Probe(int i, CancellationToken token)
    {
        var target = settings.Targets[i];
        long? latency = null;
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(settings.TimeoutMs);
        try
        {
            var address = IPAddress.TryParse(target.Address, out var ip) ? ip :
                (await Dns.GetHostAddressesAsync(target.Address, timeout.Token)).First();
            using var ping = new Ping();
            var reply = await ping.SendPingAsync(address, TimeSpan.FromMilliseconds(settings.TimeoutMs),
                cancellationToken: timeout.Token);
            if (reply.Status == IPStatus.Success) latency = reply.RoundtripTime;
        }
        catch (Exception e) when (e is PingException or System.Net.Sockets.SocketException
            or OperationCanceledException or InvalidOperationException)
        { }
        token.ThrowIfCancellationRequested();
        int count = failures[i] = latency.HasValue ? 0 : Math.Min(999999, failures[i] + 1);
        string status = count == 0 ? "up" : count >= settings.FailuresToDown ? "down" : "warn";
        return new HostSample(target.Name, status, Latency: latency, Failures: count);
    }

    protected override async Task ExecuteAsync(CancellationToken token)
    {
        string path = Path.Combine(folder, "live.csv");
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(settings.IntervalSeconds));
        do
        {
            try
            {
                var rows = await Task.WhenAll(Enumerable.Range(0, failures.Length).Select(i => Probe(i, token)));
                var time = DateTimeOffset.UtcNow.ToString("O");
                var csv = HostSample.Header + "\r\n" + string.Join("\r\n", rows.Select(row => row.ToCsv(time))) + "\r\n";
                await File.WriteAllTextAsync(path + ".tmp", csv, new UTF8Encoding(false), token);
                File.Move(path + ".tmp", path, true);
                string saved = await File.ReadAllTextAsync(path, token);
                if (saved != csv) throw new IOException("CSV が他の処理で変更されました");
                deliver(saved, "");
            }
            catch (Exception e) when (!token.IsCancellationRequested) { deliver("", e.Message); }
        } while (await timer.WaitForNextTickAsync(token));
    }
}
