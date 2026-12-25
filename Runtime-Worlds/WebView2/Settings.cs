using Microsoft.Extensions.Hosting;
using System.Net;
using System.Net.NetworkInformation;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

internal record Settings
{
    public MailOptions MailNotification {get;init;}=new();
    public int IntervalSeconds {get;init;}=5;
    public int TimeoutSeconds {get;init;}=15;
    public int Parallelism {get;init;}=8;
    public string KubeContext {get;init;}="";
    public string LabelSelector {get;init;}="";
    public string View {get;init;}="Circuit";
    public string Namespace {get;init;}="";
    public string EventLogFolder {get;init;}="";
    public string BrowserFolder {get;init;}="Browser";
    public TemporalOptions Temporal {get;init;}=new();
    public string Mode {get;init;}="Temporal";
    public string ExternalFile {get;init;}="external/live.csv";
    public string CsvFolder { get; init; } = "data";

    public string ResolveCsvFolder()
    {
        var value = Environment.ExpandEnvironmentVariables(CsvFolder ?? "").Trim();
        if (value.Length == 0 || (Path.IsPathRooted(value) && !Path.IsPathFullyQualified(value)))
            throw new InvalidDataException("CsvFolder に相対パスまたは完全な絶対パスを指定してください。");
        if (Regex.IsMatch(value, "%[^%]+%"))
            throw new InvalidDataException("CsvFolder の環境変数を確認してください。");
        return Path.TrimEndingDirectorySeparator(Path.GetFullPath(value, AppContext.BaseDirectory));
    }

    public static Settings? Load(string path)
    {
        var s = JsonSerializer.Deserialize<Settings>(File.ReadAllText(path))
            ?? throw new InvalidDataException("設定が空です");
        if(s.Mode is not ("Temporal" or "Kubernetes" or "Demo" or "File"))throw new InvalidDataException("Mode を確認してください");
        if(s.View is not ("Circuit" or "Village"))throw new InvalidDataException("View は Circuit / Village");
        if(s.IntervalSeconds is <2 or >600 || s.Parallelism is <1 or >16 || s.TimeoutSeconds is <2 or >120)throw new InvalidDataException("IntervalSeconds / Parallelism / TimeoutSeconds を確認してください");
        if(s.Mode=="Kubernetes" && (string.IsNullOrWhiteSpace(s.Namespace)||string.IsNullOrWhiteSpace(s.KubeContext)))throw new InvalidDataException("Namespace と KubeContext を指定してください");
        if(s.Mode=="Temporal")s.Temporal.Validate();
        return s;
    }
}
