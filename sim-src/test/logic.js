var h=require('./harness.js');var SIM=h.SIM;var bad={miss:0,gklong:0,cross:0,saveStrong:0,total:0};var ex=[];
for(var seed=1;seed<=60;seed++){var sizes=[[5,5],[4,6],[6,4]][seed%3];
 SIM.KEYS.forEach(function(k){["att","def"].forEach(function(m){
  var r=h.run(seed,sizes[0],sizes[1],k,SIM.KEYS[(SIM.KEYS.indexOf(k)+seed)%30],m);var w=r.w;bad.total++;
  if(r.ev==="miss"&&w.shooter.s.shot>=0.5){bad.miss++;ex.push(['miss',k,m,w.shooter.raw[3]]);}
  if(r.ev==="save"&&w.shooter.s.shot>0.9){bad.saveStrong++;}
  (w.plog||[]).forEach(function(p){
    var long=p.loft||p.fast||p.free;
    if(long&&p.f.gk&&p.f.s.pass<0.55){var better=w.side[p.f.side].some(function(q){return !q.gk&&q.s.pass>p.f.s.pass;});if(better){bad.gklong++;ex.push(['gklong',k,m,p.f.raw[2]]);}}
  });
 });});}
console.log(JSON.stringify(bad),ex.slice(0,6));
