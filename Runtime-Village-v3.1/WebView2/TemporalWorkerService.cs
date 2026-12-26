#nullable enable
using Microsoft.Extensions.Hosting;
using Temporalio.Api.Enums.V1;
using Temporalio.Api.WorkflowService.V1;
using Temporalio.Client;
using System.Text;

internal sealed class TemporalWorkerService(Settings settings,string folder,Action<string,string> deliver):BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken token)
    {
        var o=settings.Temporal;
        var queues=o.Validate();
        var tracker=new TemporalMonitor(o);
        var path=Path.Combine(folder,"live.csv");
        var options=new TemporalClientConnectOptions(o.Address){Namespace=o.Namespace};
        if(o.UseTls){
            options.Tls=new();
            var key=Environment.GetEnvironmentVariable("TEMPORAL_API_KEY");
            if(!string.IsNullOrWhiteSpace(key))options.ApiKey=key;
        }
        Task<TemporalClient>? connection=null;
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(settings.IntervalSeconds));
        do
        {
            string phase="接続";
            try
            {
                using var deadline=CancellationTokenSource.CreateLinkedTokenSource(token);
                deadline.CancelAfter(TimeSpan.FromSeconds(settings.TimeoutSeconds));
                var ct=deadline.Token;
                if(connection==null || connection.IsFaulted || connection.IsCanceled)
                    connection=TemporalClient.ConnectAsync(options);
                ITemporalClient client=await connection.WaitAsync(ct);
                phase="照会";
                using var pool=new SemaphoreSlim(settings.Parallelism);
                async Task<Reading> Read(QueueSpec q)
                {
                    await pool.WaitAsync(ct);
                    try{
                        var response=await client.WorkflowService.DescribeTaskQueueAsync(new DescribeTaskQueueRequest{
                            Namespace=o.Namespace,
                            TaskQueue=new Temporalio.Api.TaskQueue.V1.TaskQueue{Name=q.Name},
                            TaskQueueType=q.Kind=="Activity"?TaskQueueType.Activity:TaskQueueType.Workflow,
                            ReportStats=true
                        },new RpcOptions{CancellationToken=ct});
                        return new Reading(q,response.Pollers.Select(p=>new Poll(p.Identity,
                            p.LastAccessTime?.ToDateTimeOffset(),double.IsFinite(p.RatePerSecond)?p.RatePerSecond:null)).ToArray(),
                            response.Stats?.ApproximateBacklogCount);
                    }
                    catch(Exception e) when(!ct.IsCancellationRequested){
                        throw new InvalidDataException($"{q.Name} / {q.Kind} の照会失敗 ({e.GetType().Name})。権限と名前空間を確認してください");
                    }
                    finally{pool.Release();}
                }
                var batch=await Task.WhenAll(queues.Select(Read));
                ct.ThrowIfCancellationRequested();
                var sampledAt=DateTimeOffset.UtcNow;
                var probe=await ExecutionProbe.ReadAsync(client,settings,batch,token);
                var snapshot=tracker.Prepare(sampledAt,batch,probe.For);
                phase="CSV 保存";
                if(Encoding.UTF8.GetByteCount(snapshot.Csv)>16000000)throw new InvalidDataException("CSV が16 MBを超えました");
                await File.WriteAllTextAsync(path+".tmp",snapshot.Csv,new UTF8Encoding(false),token);
                File.Move(path+".tmp",path,true);
                var json=System.Text.Json.JsonSerializer.Serialize(new{source="Temporal",at=sampledAt,csv=snapshot.Csv,routes=probe.Routes,partial=probe.Partial});
                await WorldSource.Save(folder,json,token);
                snapshot.Commit();
                deliver(json,"");
            }
            catch(Exception ex) when(!token.IsCancellationRequested){
                deliver("",ex is InvalidDataException?ex.Message:$"Temporal {phase}失敗 ({ex.GetType().Name})。前回値を保持して再試行します");
            }
        }while(await timer.WaitForNextTickAsync(token));
    }
}
