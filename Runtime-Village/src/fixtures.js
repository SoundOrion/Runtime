// デモ用の初期データとリセット
'use strict';
function demoData() {
  let kube = $('kind').value === 'Kubernetes', at = new Date().toISOString(), names = ['order', 'payment', 'report'];
  if (kube)return {
    source: 'Kubernetes',
    context: 'demo',
    ns: 'default',
    at,
    pods: Array.from( {length: 9}, (_, i) => ( {
      uid: 'uid-' + i,
      name: names[i%3] + '-' + (100 + i),
      group: names[i%3],
      node: 'node-' + i%2,
      phase: 'Running',
      ready: true,
      restarts: 0,
      reasons: []
    }))
  };
  return {
    source: 'Temporal',
    at,
    csv: 'time,namespace,queue,type,slot,identity,lastAccess,rate,backlog,minimum,missing,state,pressure,execution\n' + Array.from( {length: 9}, (_, i) => [at, 'default', names[i%3], i < 3 ? 'Workflow': 'Activity', i < 6 ? 1: 2, 'worker-' + (11 + i), at, 0, i === 4 || i === 7 ? 12: 0, 1, 0, 'Running', 'Normal', i%2 ? 'Active': 'None'].join(',')).join('\n'),
    routes: [ {
      id: 'order-2048',
      run: 'demo-A',
      state: 'Running',
      queue: 'order',
      steps: ['注文確認', '決済', '帳票発行'].map((name, i) => ( {
        eid: 5 + i*6,
        batch: i === 0 ? 4: 10,
        name,
        queue: names[i],
        worker: 'worker-' + (14 + i),
        state: i < 2 ? 'ActivityTaskCompleted': 'Started'
      }))
    }]
  }
}

function reset() {
  origin = 'デモ';
  events = [];stamp=0;trend=[];arrivals.clear();
  old.clear();wakeTimes.clear();
  filter = '';
  selected = '';
  seq = 0;
  page = 0;
  getData(demoData())
}
