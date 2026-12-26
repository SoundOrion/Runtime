#nullable enable
using System.Globalization;

// Tracking is independent of the SDK so it can be exercised offline.
internal sealed record TemporalOptions
{
    public string Address { get; init; } = "localhost:7233";
    public string Namespace { get; init; } = "default";
    public bool ExecutionEffects {get;init;}=true;
    public int ExecutionScanLimit {get;init;}=8;
    public int RecentClosedLimit {get;init;}=4;
    public bool UseTls { get; init; }
    public string[] TaskQueues { get; init; } = [];
    public Dictionary<string, QueueMinimum> MinimumWorkers { get; init; } = new();
    public int WarningSeconds { get; init; } = 120;
    public int CriticalSeconds { get; init; } = 300;
    public long BacklogWarning { get; init; } = 100;
    public long BacklogCritical { get; init; } = 1000;
    public int MissingCount { get; init; } = 3;
    public int RetainMissingSeconds { get; init; } = 600;
    public QueueSpec[] Validate()
    {
        if(string.IsNullOrWhiteSpace(Address) || Address.Contains('/') || Address.Contains('@') ||
           string.IsNullOrWhiteSpace(Namespace) || TaskQueues.Length==0 || TaskQueues.Any(string.IsNullOrWhiteSpace) ||
           TaskQueues.Distinct(StringComparer.Ordinal).Count()!=TaskQueues.Length ||
           MinimumWorkers.Keys.Except(TaskQueues).Any())
           throw new InvalidDataException("Temporal の Address (host:port)、Namespace、TaskQueues と MinimumWorkers の名前を確認してください");
        if(RecentClosedLimit is <0 or >16)throw new InvalidDataException("RecentClosedLimit は0～16です");
        if(ExecutionScanLimit is <1 or >64)throw new InvalidDataException("ExecutionScanLimit は1～64です");
        if(WarningSeconds<1 || CriticalSeconds<=WarningSeconds || BacklogWarning<1 ||
           BacklogCritical<=BacklogWarning || MissingCount<1 || RetainMissingSeconds<1)
           throw new InvalidDataException("Temporal のしきい値は正数、警告 < 障害にしてください");
        var queues=new List<QueueSpec>();
        foreach(var q in TaskQueues)
        {
            var m=MinimumWorkers.GetValueOrDefault(q)??new QueueMinimum();
            if(m.Workflow is <0 or >64 || m.Activity is <0 or >64 || m.Workflow+m.Activity==0)
                throw new InvalidDataException(q+" の最低数を確認してください。0 は対象外です");
            if(m.Workflow>0)queues.Add(new(q,"Workflow",m.Workflow));
            if(m.Activity>0)queues.Add(new(q,"Activity",m.Activity));
        }
        if(queues.Sum(x=>x.Minimum)>64)throw new InvalidDataException("最低監視枠の合計は64以下にしてください");
        return queues.ToArray();
    }
}
internal sealed record QueueMinimum(int Workflow=1,int Activity=1);
internal sealed record QueueSpec(string Name,string Kind,int Minimum);
internal sealed record Poll(string Id,DateTimeOffset? Last,double? Rate);
internal sealed record Reading(QueueSpec Queue,Poll[] Workers,long? Backlog);
internal sealed record Seat(int Number,Poll Worker,int Misses,DateTimeOffset? AbsentSince);
internal sealed class TemporalMonitor(TemporalOptions o)
{
    public const string Header="time,namespace,queue,type,slot,identity,lastAccess,rate,backlog,minimum,missing,state,pressure,execution";
    private Dictionary<QueueSpec,List<Seat>> committed=new();
    public (string Csv,Action Commit) Prepare(DateTimeOffset now,IEnumerable<Reading> readings,Func<string,string,string,string>? effect=null)
    {
        var next=new Dictionary<QueueSpec,List<Seat>>();
        var lines=new List<string>{Header};
        foreach(var r in readings)
        {
            var q=r.Queue;
            if(r.Workers.Any(w=>string.IsNullOrWhiteSpace(w.Id)))throw new InvalidDataException("Identity が空の Poller を検出しました");
            var workers=r.Workers.GroupBy(w=>w.Id,StringComparer.Ordinal)
                .ToDictionary(g=>g.Key,g=>g.OrderByDescending(w=>w.Last).First(),StringComparer.Ordinal);
            var seats=new List<Seat>();
            foreach(var seat in committed.GetValueOrDefault(q)??new List<Seat>())
            {
                if(workers.Remove(seat.Worker.Id,out var seen))seats.Add(new(seat.Number,seen,0,null));
                else seats.Add(seat with {Misses=seat.Misses+1,AbsentSince=seat.AbsentSince??now});
            }
            // Preserve exact identities first. Replace an empty slot, then a missing one,
            // preferring a matching host for the usual PID@host identity.
            static string Host(string id)=>id.Contains('@')?id[(id.IndexOf('@')+1)..]:id;
            int Free(){int n=1;while(seats.Any(s=>s.Number==n))n++;return n;}
            foreach(var w in workers.Values.OrderBy(x=>x.Id,StringComparer.Ordinal))
            {
                var old=seats.Where(s=>s.Misses>0).OrderByDescending(s=>Host(s.Worker.Id)==Host(w.Id))
                    .ThenByDescending(s=>s.Worker.Id=="").ThenByDescending(s=>s.Misses).FirstOrDefault();
                if(old!=null)seats.Remove(old);
                seats.Add(new(old?.Number??Free(),w,0,null));
                if(seats.Count>64)throw new InvalidDataException("監視枠が64を超えました。対象を絞ってください");
            }
            while(seats.Count<q.Minimum)seats.Add(new(Free(),new("",null,null),1,now));
            foreach(var old in seats.Where(s=>s.Misses>o.MissingCount && s.AbsentSince.HasValue &&
                (now-s.AbsentSince.Value).TotalSeconds>=o.RetainMissingSeconds).OrderByDescending(s=>s.Number).ToList())
                if(seats.Count>q.Minimum)seats.Remove(old);
            next.Add(q,seats);
            var pressure=r.Backlog is null or <0?"Unknown":r.Backlog>=o.BacklogCritical?"Critical":r.Backlog>=o.BacklogWarning?"High":"Normal";
            foreach(var s in seats.OrderBy(x=>x.Number))
            {
                var age=(now-s.Worker.Last)?.TotalSeconds;
                var state=s.Misses>=o.MissingCount?"Lost":s.Misses>0?"Missing":
                    age is null or < -60?"Unknown":age>=o.CriticalSeconds?"Stale":age>=o.WarningSeconds?"Late":"Running";
                object?[] fields=[now.ToString("O"),o.Namespace,q.Name,q.Kind,s.Number,s.Worker.Id,
                    s.Worker.Last?.ToString("O"),s.Worker.Rate,r.Backlog<0?null:r.Backlog,q.Minimum,s.Misses,state,pressure,s.Misses>0?"None":effect?.Invoke(q.Name,q.Kind,s.Worker.Id)??"Off"];
                lines.Add(string.Join(",",fields.Select(x=>"\""+(Convert.ToString(x,CultureInfo.InvariantCulture)??"")
                    .Replace("\"","\"\"").Replace('\n',' ').Replace('\r',' ')+"\"")));
            }
        }
        if(lines.Count is <2 or >65)throw new InvalidDataException("監視枠は1～64件です。TaskQueues を確認してください");
        return (string.Join("\r\n",lines)+"\r\n",()=>committed=next);
    }
}
