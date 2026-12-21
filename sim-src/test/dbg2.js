var h=require('./harness.js');var SIM=h.SIM;
var r0=h.rnd(101);
var cfg={f:6,teams:[h.mkTeam(r0,5,"A"),h.mkTeam(r0,5,"B")],strat:["press","midfield"],seed:101};
var w=SIM.create(cfg);SIM.begin(w,"att",true,true);
var t=0;
while(!w.done&&t<25){SIM.step(w,SIM.DT);t+=SIM.DT;
 if(w.beat&&/לוחצים/.test(w.beat.txt||"")&&Math.round(t*60)%30===0){var hh=w.ball.owner;var d=w.players.filter(function(p){return p.name==="AA1";})[0];
  console.log(t.toFixed(1),"holder",hh&&hh.name,hh&&hh.x.toFixed(1),hh&&hh.y.toFixed(1),"AA1",d.x.toFixed(1),d.y.toFixed(1),"dist",hh?Math.hypot(hh.x-d.x,hh.y-d.y).toFixed(1):"",d.sp,d.vmax.toFixed(1));}}
