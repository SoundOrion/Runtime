#nullable enable
using Temporalio.Client;
using Temporalio.Api.WorkflowService.V1;
using Temporalio.Api.Enums.V1;
using System.Collections.Concurrent;

// Optional, bounded enrichment. No workflow input, result or error payload is exported.
internal sealed class ExecutionProbe
{
    private readonly ConcurrentDictionary<(string Queue,string Kind,string Identity),string> hits=new();
    public readonly ConcurrentBag<object> Routes=new();
    public bool Partial=>partial||fallback=="Off";
    private volatile bool partial;
    private string fallback="None";
    public string For(string queue,string kind,string identity)
        => hits.TryGetValue((queue,kind,identity),out var mode)?mode:partial?"Partial":fallback;
    public static async Task<ExecutionProbe> ReadAsync(ITemporalClient client,Settings settings,
        Reading[] samples,CancellationToken token)
    {
        var o=settings.Temporal;
        var result=new ExecutionProbe();
        if(!o.ExecutionEffects){result.fallback="Off";return result;}
        var ids=samples.SelectMany(r=>r.Workers.Select(w=>(r.Queue.Name,r.Queue.Kind,w.Id))).ToHashSet();
        
        using var budget=CancellationTokenSource.CreateLinkedTokenSource(token);
        budget.CancelAfter(TimeSpan.FromMilliseconds(Math.Min(3000,settings.IntervalSeconds*650)));
        var ct=budget.Token;
        var now=DateTimeOffset.UtcNow;
        var since=now.AddSeconds(-Math.Min(10,settings.IntervalSeconds+1));
        void Mark(string? queue,string kind,string? identity,string mode){
            if(string.IsNullOrWhiteSpace(identity)||string.IsNullOrWhiteSpace(queue)){result.partial=true;return;}
            var key=(queue,kind,identity);
            if(ids.Contains(key))result.hits.AddOrUpdate(key,mode,(_,old)=>old=="Active"?old:mode);
        }
        try{
            var page=await client.WorkflowService.ListWorkflowExecutionsAsync(new ListWorkflowExecutionsRequest{
                Namespace=o.Namespace,Query="ExecutionStatus = 'Running'",PageSize=o.ExecutionScanLimit
            },new RpcOptions{CancellationToken=ct});
            result.partial=page.NextPageToken.Length>0||page.Executions.Count>o.ExecutionScanLimit;
            var runs=page.Executions.Take(o.ExecutionScanLimit).ToList();
            if(o.RecentClosedLimit>0){
                try{
                    var closed=await client.WorkflowService.ListWorkflowExecutionsAsync(new ListWorkflowExecutionsRequest{
                        Namespace=o.Namespace,Query="CloseTime > '"+since.UtcDateTime.ToString("O")+"'",
                        PageSize=o.RecentClosedLimit
                    },new RpcOptions{CancellationToken=ct});
                    if(closed.NextPageToken.Length>0)result.partial=true;
                    runs.AddRange(closed.Executions.Where(r=>r.CloseTime!=null).Take(o.RecentClosedLimit));
                }catch(Exception) when(!ct.IsCancellationRequested){result.partial=true;}
            }
            await Parallel.ForEachAsync(runs.DistinctBy(r=>r.Execution.RunId),
                new ParallelOptions{MaxDegreeOfParallelism=Math.Min(4,settings.Parallelism),CancellationToken=ct},
                async (run,cancel)=>{
                try{
                    var rpc=new RpcOptions{CancellationToken=cancel};
                    var info=await client.WorkflowService.DescribeWorkflowExecutionAsync(
                        new DescribeWorkflowExecutionRequest{Namespace=o.Namespace,Execution=run.Execution},rpc);
                    var workflowQueue=info.WorkflowExecutionInfo?.TaskQueue??run.TaskQueue;
                    var unresolved=new List<(string Id,string Identity)>();
                    foreach(var a in info.PendingActivities.Where(a=>a.State==PendingActivityState.Started)){
                        // Older servers may omit the Activity queue. Never assume it is the workflow queue.
                        var options=a.GetType().GetProperty("ActivityOptions")?.GetValue(a);
                        var queue=options?.GetType().GetProperty("TaskQueue")?.GetValue(options);
                        var q=(queue as Temporalio.Api.TaskQueue.V1.TaskQueue)?.Name;
                        if(string.IsNullOrEmpty(q))unresolved.Add((a.ActivityId,a.LastWorkerIdentity));
                        else Mark(q,"Activity",a.LastWorkerIdentity,"Active");
                    }
                    var rev=await client.WorkflowService.GetWorkflowExecutionHistoryReverseAsync(
                        new GetWorkflowExecutionHistoryReverseRequest{Namespace=o.Namespace,Execution=run.Execution,MaximumPageSize=160},rpc);
                    if(rev.History==null){result.partial=true;return;}
                    var events=rev.History.Events.OrderByDescending(e=>e.EventId).ToArray();
                    var scheduled=events.Where(e=>e.ActivityTaskScheduledEventAttributes!=null).ToArray();
                    if(samples.Any(b=>b.Queue.Name==workflowQueue || scheduled.Any(e=>e.ActivityTaskScheduledEventAttributes.TaskQueue?.Name==b.Queue.Name))){
                        var steps=scheduled.OrderBy(e=>e.EventId).Select(e=>{
                            var a=e.ActivityTaskScheduledEventAttributes;
                            var end=events.FirstOrDefault(x=>x.ActivityTaskCompletedEventAttributes?.ScheduledEventId==e.EventId ||
                                x.ActivityTaskFailedEventAttributes?.ScheduledEventId==e.EventId || x.ActivityTaskTimedOutEventAttributes?.ScheduledEventId==e.EventId ||
                                x.ActivityTaskCanceledEventAttributes?.ScheduledEventId==e.EventId);
                            var pending=info.PendingActivities.FirstOrDefault(x=>x.ActivityId==a.ActivityId);
                            var started=events.FirstOrDefault(x=>x.ActivityTaskStartedEventAttributes?.ScheduledEventId==e.EventId)?.ActivityTaskStartedEventAttributes;
                            return new{eid=e.EventId,batch=a.WorkflowTaskCompletedEventId,name=a.ActivityType?.Name,queue=a.TaskQueue?.Name,
                                worker=started?.Identity??pending?.LastWorkerIdentity,
                                state=end?.EventType.ToString()??pending?.State.ToString()??"Unknown",at=e.EventTime?.ToDateTimeOffset()};
                        }).ToArray();
                        Routes.Add(new{id=run.Execution.WorkflowId,run=run.Execution.RunId,queue=workflowQueue,
                            state=info.WorkflowExecutionInfo?.Status.ToString(),truncated=rev.NextPageToken.Length>0,steps});
                    }
                    foreach(var a in unresolved){
                        var match=scheduled.FirstOrDefault(e=>e.ActivityTaskScheduledEventAttributes.ActivityId==a.Id);
                        Mark(match?.ActivityTaskScheduledEventAttributes?.TaskQueue?.Name,"Activity",a.Identity,"Active");
                    }
                    var last=events.FirstOrDefault(e=>e.WorkflowTaskStartedEventAttributes!=null ||
                        e.WorkflowTaskCompletedEventAttributes!=null || e.WorkflowTaskTimedOutEventAttributes!=null ||
                        e.WorkflowTaskFailedEventAttributes!=null);
                    if(info.PendingWorkflowTask?.State==PendingWorkflowTaskState.Started &&
                       last?.WorkflowTaskStartedEventAttributes is {} start &&
                       last.EventTime!=null && last.EventTime.Equals(info.PendingWorkflowTask.StartedTime))
                        Mark(workflowQueue,"Workflow",start.Identity,"Active");
                    foreach(var e in events){
                        if(e.EventTime==null||e.EventTime.ToDateTimeOffset()<since||e.EventTime.ToDateTimeOffset()>now)continue;
                        if(e.WorkflowTaskCompletedEventAttributes is {} w)Mark(workflowQueue,"Workflow",w.Identity,"Recent");
                        if(e.ActivityTaskCompletedEventAttributes is {} a){
                            var match=scheduled.FirstOrDefault(s=>s.EventId==a.ScheduledEventId);
                            Mark(match?.ActivityTaskScheduledEventAttributes?.TaskQueue?.Name,"Activity",a.Identity,"Recent");
                        }
                    }
                }catch(Exception) when(!cancel.IsCancellationRequested){result.partial=true;}
            });
        }catch(Exception) when(!token.IsCancellationRequested){result.partial=true;}
        return result;
    }
}
