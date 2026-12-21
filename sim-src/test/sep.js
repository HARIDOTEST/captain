var h=require('./harness.js');var SIM=h.SIM;var cnt=0,tot=0,worst=[];
SIM.KEYS.forEach(function(k){["att","def"].forEach(function(m){
 var r0=h.rnd(100);var cfg={f:6,teams:[h.mkTeam(r0,5,"A"),h.mkTeam(r0,5,"B")],strat:[k,SIM.KEYS[(SIM.KEYS.indexOf(k)+7)%30]],seed:100};
 var w=SIM.create(cfg);SIM.begin(w,m,true,true);var t=0;
 while(!w.done&&t<60){SIM.step(w,SIM.DT);t+=SIM.DT;tot++;
  for(var i=0;i<w.players.length;i++)for(var j=i+1;j<w.players.length;j++){var d=Math.hypot(w.players[i].x-w.players[j].x,w.players[i].y-w.players[j].y);
   if(d<1.2&&t>0.2){cnt++;if(worst.length<12)worst.push([k,m,t.toFixed(1),w.players[i].name,w.players[j].name,d.toFixed(2),w.cap&&w.cap.txt]);}}}
});});
console.log("overlap ticks",cnt,"of",tot);worst.forEach(function(x){console.log(x.join(" | "));});
