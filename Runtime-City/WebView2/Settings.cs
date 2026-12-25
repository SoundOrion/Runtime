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
    public string NomadAddress {get;init;}="";
    public string Namespace {get;init;}="";
    public string JobFilter {get;init;}="";
    public string ServerFilter {get;init;}="";
    public string EventLogFolder {get;init;}="";
    public string BrowserFolder {get;init;}="Browser";
    public TemporalOptions Temporal {get;init;}=new();
    public string Mode {get;init;}="Temporal";
    public bool ShowPicker {get;init;}=false;
    public string ExternalCsv {get;init;}="external/live.csv";
    public string HttpUrl {get;init;}="http://localhost/data/live.csv";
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
        if ((Control.ModifierKeys & Keys.Shift) != Keys.None) s=s with {ShowPicker=true};
        var chosen=Startup.Select(s);
        if(chosen==null)return null;
        s=chosen;
        if(s.Mode is "File" or "Manual")
            s=s with {ExternalCsv=(s with {CsvFolder=s.ExternalCsv}).ResolveCsvFolder()};
        if(s.Mode=="Http" && (!Uri.TryCreate(s.HttpUrl,UriKind.Absolute,out var uri) ||
            uri.Scheme is not ("http" or "https") || uri.UserInfo.Length!=0))
            throw new InvalidDataException("HTTP(S) の URL を確認してください。");
        if(s.Mode is "Manual" or "Demo")return s with {IntervalSeconds=5};
        if(s.IntervalSeconds is < 2 or > 60)throw new InvalidDataException("周期は2～60秒です。");
        if((s.Mode is "Nomad" or "Temporal") && (s.TimeoutSeconds is <1 or >300 || s.Parallelism is <1 or >32))
            throw new InvalidDataException("TimeoutSeconds は1〜300、Parallelism は1〜32");
        if(s.Mode=="Temporal")s.Temporal.Validate();
        return s;
    }
}
