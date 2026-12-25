using Microsoft.Extensions.Hosting;
using NomadExeMonitor;
using System.Text;
using System.Text.Json;

internal sealed class NomadWorker(Settings settings,string folder,Action<string,string> deliver):BackgroundService
{
    const string Header="time,slot,status,exe,job,namespace,group,task,server,restarts,startedAt,finishedAt,lastEvent,lastEventMessage,allocationId,allocationName,jobVersion,desiredStatus,clientStatus,command";
    static string Row(string time,AppRow r)
    {
        string[] values=[time,r.Slot,r.Status.ToString(),r.Exe,r.Job,r.Namespace,r.Group,r.Task,r.Server,
            r.Restarts.ToString(),r.StartedAt?.ToString("O")??"",r.FinishedAt?.ToString("O")??"",
            r.LastEvent,r.LastEventMessage,r.AllocationId,r.AllocationName,r.JobVersion.ToString(),
            r.DesiredStatus,r.ClientStatus,r.Command];
        return string.Join(",",values.Select(v=>"\""+(v??"").Replace("\"","\"\"").Replace('\r',' ').Replace('\n',' ')+"\""));
    }
    protected override async Task ExecuteAsync(CancellationToken token)
    {
        var args=new List<string>{"--timeout",settings.TimeoutSeconds.ToString(),"--parallel",settings.Parallelism.ToString()};
        void Add(string key,string? value){if(!string.IsNullOrWhiteSpace(value)){args.Add(key);args.Add(value);}}
        Add("--addr",settings.NomadAddress); Add("--namespace",settings.Namespace);
        Add("--job",settings.JobFilter); Add("--server",settings.ServerFilter);
        var options=Options.Parse(args.ToArray());
        var uri=new Uri(options.Address);
        if(uri.UserInfo.Length>0 || uri.Query.Length>0 || uri.Fragment.Length>0)
            throw new InvalidDataException("NomadAddress に資格情報やクエリは指定できません。");
        if(!uri.IsLoopback && uri.Scheme!="https" && !string.IsNullOrWhiteSpace(options.Token))
            throw new InvalidDataException("リモートの NOMAD_TOKEN 利用には HTTPS が必要です。");
        using var client=new NomadClient(options,new JsonSerializerOptions(JsonSerializerDefaults.Web));
        string file=Path.Combine(folder,"live.csv");
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(settings.IntervalSeconds));
        do{
            try{
                using var deadline=CancellationTokenSource.CreateLinkedTokenSource(token);
                deadline.CancelAfter(TimeSpan.FromSeconds(settings.TimeoutSeconds));
                var snap=await MonitorService.BuildSnapshotAsync(client,options,deadline.Token);
                if(snap.Incomplete)throw new InvalidDataException("ジョブ定義の一部を取得できません。再試行中");
                if(snap.Rows.Count==0)throw new InvalidDataException("該当する raw_exec タスクが0件です。対象と権限を確認してください");
                if(snap.Rows.Count>64)throw new InvalidDataException($"対象 {snap.Rows.Count} 件。JobFilter / ServerFilter で64件以下に絞ってください");
                var time=snap.GeneratedAt.ToUniversalTime().ToString("O");
                var csv=Header+"\r\n"+string.Join("\r\n",snap.Rows.OrderBy(r=>r.Slot,StringComparer.Ordinal).Select(r=>Row(time,r)))+"\r\n";
                if(Encoding.UTF8.GetByteCount(csv)>16000000)throw new InvalidDataException("CSV が16 MBを超えました");
                await File.WriteAllTextAsync(file+".tmp",csv,new UTF8Encoding(false),token);
                File.Move(file+".tmp",file,true);
                deliver(csv,"");
            }catch(Exception ex) when(!token.IsCancellationRequested){
                deliver("",ex switch{
                    NomadApiException api=>$"Nomad API HTTP {(int)api.StatusCode}。接続先と権限を確認してください",
                    OperationCanceledException=>"Nomad API タイムアウト",
                    HttpRequestException=>"Nomad API 接続失敗。接続先と TLS 設定を確認してください",
                    InvalidDataException=>ex.Message,
                    IOException or UnauthorizedAccessException=>"CSV の書き込みに失敗しました",
                    _=>"Nomad 取得エラー "+ex.GetType().Name
                });
            }
        }while(await timer.WaitForNextTickAsync(token));
    }
}
