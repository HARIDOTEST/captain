var h=require('./harness.js');var SIM=h.SIM;
var lines=["low","mid","high"],tempos=["slow","norm","fast"],wides=["narrow","norm","wide"];
var tot=0,bad=0,n=0,sc=[];
SIM.AKEYS.forEach(function(a){SIM.DKEYS.forEach(function(d,di){
  var spec={ap:a,dp:d,line:lines[(n)%3],tempo:tempos[(n+1)%3],wide:wides[(n+2)%3]};n++;
  var k=SIM.addCustom(spec,"x"+n);
  var r=h.rnd(n+3),T=h.mkTeam(r,5,"A"),O=h.mkTeam(r,5,"B");
  var ev=SIM.evaluate(T,O,spec);sc.push(ev.score);
  if(!(ev.score>=0&&ev.score<=100)||isNaN(ev.att)||isNaN(ev.def)||!ev.sum){bad++;console.log("evalbad",a,d,JSON.stringify(ev).slice(0,200));}
  ["att","def"].forEach(function(m){[[5,5],[4,6],[3,2]].forEach(function(sz,si){
    var res=h.run(n*7+si,sz[0],sz[1],k,SIM.KEYS[(n+si)%30],m);tot++;
    if(!res.done||res.forced||res.nan||res.maxJump>3){bad++;console.log("runbad",a,d,m,sz,res.done,res.forced,res.maxJump);}
  });});
});});
console.log("custom runs",tot,"problems",bad,"score min/max",Math.min.apply(null,sc),Math.max.apply(null,sc));
var T=h.mkTeam(h.rnd(5),5,"A"),O=h.mkTeam(h.rnd(6),5,"B");
console.log(JSON.stringify(SIM.evaluate(T,O,{ap:"counter",dp:"offside",line:"high",tempo:"fast"}),null,1));
