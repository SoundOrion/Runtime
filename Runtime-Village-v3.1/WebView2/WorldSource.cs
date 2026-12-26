using Microsoft.Extensions.Hosting;
using System.Diagnostics;
using System.Text;
using System.Text.Json;

internal sealed class WorldSource(Settings settings,string folder,Action<string,string> deliver):BackgroundService
{
    public static async Task Save(string dir,string json,CancellationToken ct){
        var path=Path.Combine(dir,"live.json");
        await File.WriteAllTextAsync(path+".tmp",json,new UTF8Encoding(false),ct);
        File.Move(path+".tmp",path,true);
    }
    static JsonElement Field(JsonElement obj,string key)=>obj.ValueKind==JsonValueKind.Object && obj.TryGetProperty(key,out var v)?v:default;
    static IEnumerable<JsonElement> Items(JsonElement array)=>array.ValueKind==JsonValueKind.Array?array.EnumerateArray().AsEnumerable():Enumerable.Empty<JsonElement>();
    static object Pod(JsonElement item){
        var m=Field(item,"metadata");var s=Field(item,"status");
        var labels=Field(m,"labels");
        var owner=Items(Field(m,"ownerReferences")).FirstOrDefault(o=>Field(o,"controller").ValueKind==JsonValueKind.True);
        var group=Field(labels,"app.kubernetes.io/name").GetStringOrEmpty();
        if(group=="")group=Field(labels,"app").GetStringOrEmpty();
        if(group=="")group=Field(owner,"name").GetStringOrEmpty();
        var states=Items(Field(s,"containerStatuses")).Concat(Items(Field(s,"initContainerStatuses"))).ToList();
        var reasons=states.Select(x=>Field(Field(Field(x,"state"),"waiting"),"reason").GetStringOrEmpty()).Where(x=>x!="").ToArray();
        return new {uid=Field(m,"uid").GetStringOrEmpty(),name=Field(m,"name").GetStringOrEmpty(),
            group=group==""?"standalone":group,node=Field(Field(item,"spec"),"nodeName").GetStringOrEmpty(),
            phase=Field(s,"phase").GetStringOrEmpty(),ready=Items(Field(s,"conditions")).Any(x=>Field(x,"type").ToString()=="Ready"&&Field(x,"status").ToString()=="True"),
            terminating=Field(m,"deletionTimestamp").ValueKind==JsonValueKind.String,
            restarts=states.Sum(x=>Field(x,"restartCount").ValueKind==JsonValueKind.Number?Field(x,"restartCount").GetInt32():0),reasons};
    }
    async Task<string> Collect(CancellationToken ct){
        var start=new ProcessStartInfo("kubectl.exe"){UseShellExecute=false,RedirectStandardOutput=true,RedirectStandardError=true,CreateNoWindow=true,StandardOutputEncoding=Encoding.UTF8};
        foreach(var arg in new[]{"get","pods","--context="+settings.KubeContext,"--namespace="+settings.Namespace,"--request-timeout="+settings.TimeoutSeconds+"s","-o","json"})start.ArgumentList.Add(arg);
        if(!string.IsNullOrWhiteSpace(settings.LabelSelector))start.ArgumentList.Add("--selector="+settings.LabelSelector);
        using var process=Process.Start(start)??throw new IOException();
        using var cancel=ct.Register(()=>{try{process.Kill(true);}catch{}});
        var stdout=process.StandardOutput.ReadToEndAsync(ct);
        var stderr=process.StandardError.ReadToEndAsync(ct);
        await process.WaitForExitAsync(ct);
        await stderr;
        var output=await stdout;
        if(process.ExitCode!=0)throw new InvalidDataException("kubectl 失敗。context・namespace・認証・Pod list 権限を確認してください");
        using var doc=JsonDocument.Parse(output);
        var pods=doc.RootElement.GetProperty("items").EnumerateArray().Select(Pod).ToArray();
        return JsonSerializer.Serialize(new{source="Kubernetes",at=DateTimeOffset.UtcNow,ns=settings.Namespace,context=settings.KubeContext,pods});
    }
    protected override async Task ExecuteAsync(CancellationToken token){
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(settings.IntervalSeconds));
        do{
            try{
                using var timeout=CancellationTokenSource.CreateLinkedTokenSource(token);
                timeout.CancelAfter(TimeSpan.FromSeconds(settings.TimeoutSeconds));
                string data;
                if(settings.Mode=="File")data=await File.ReadAllTextAsync(Path.GetFullPath(settings.ExternalFile,AppContext.BaseDirectory),timeout.Token);
                else{data=await Collect(timeout.Token);await Save(folder,data,timeout.Token);}
                deliver(data,"");
            }catch(Exception ex)when(!token.IsCancellationRequested){
                deliver("",ex is InvalidDataException?ex.Message:settings.Mode+" 取得失敗 "+ex.GetType().Name+" 再試行中");
            }
        }while(await timer.WaitForNextTickAsync(token));
    }
}
internal static class ElementExtensions{
    public static string GetStringOrEmpty(this JsonElement value)=>value.ValueKind==JsonValueKind.String?value.GetString()??"":"";
}
