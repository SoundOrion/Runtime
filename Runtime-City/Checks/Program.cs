var options=new TemporalOptions{TaskQueues=["demo"],MinimumWorkers=new(){["demo"]=new(1,0)}};
var q=options.Validate().Single();
var now=DateTimeOffset.UtcNow;
var monitor=new TemporalMonitor(options);
static void Check(bool b,string msg){if(!b)throw new Exception(msg);}
string Step(Poll[] polls,long? backlog=0,bool commit=true){
    var row=monitor.Prepare(now,[new Reading(q,polls,backlog)]);
    if(commit)row.Commit();
    return row.Csv;
}
var worker=new Poll("1@host",now,25);
Check(Step([]).Contains("\"Missing\""),"empty on first scan");
Check(Step([],0,false).Contains("\"Missing\""),"discard update");
Check(Step([]).Contains("\"Missing\""),"uncommitted sample must not advance");
Check(Step([]).Contains("\"Lost\""),"third successful miss");
Check(Step([worker],100).Contains("\"Running\",\"High\""),"recovery");
Check(Step([worker with {Last=now.AddSeconds(-120)}],1000).Contains("\"Late\",\"Critical\""),"thresholds");
Check(Step([worker with {Last=now.AddSeconds(-300)}]).Contains("\"Stale\""),"stale");
Check(Step([worker with {Last=null}],null).Contains("\"Unknown\",\"Unknown\""),"unknown");
Check(Step([]).Contains("1@host"),"retain identity");
Check(Step([new Poll("2@host",now,10)]).Contains("\"1\",\"2@host\""),"restart");
Check(Step([worker,worker]).Trim().Split('\n').Length==2,"duplicate identity");
Check(Step([worker,new Poll("other",now,1)]).Trim().Split('\n').Length==3,"scale up");
Step([worker]); Step([worker]); Step([worker]);
now=now.AddSeconds(900);
Check(Step([worker]).Trim().Split('\n').Length==2,"expiry");
Console.WriteLine("Temporal monitor checks passed.");
