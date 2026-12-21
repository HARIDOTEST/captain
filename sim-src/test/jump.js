var h=require('./harness.js');var SIM=h.SIM;
var k=process.argv[2],mode=process.argv[3],a=+process.argv[4],b=+process.argv[5],seed=+process.argv[6]||100;
var r0=h.rnd(seed);
var cfg={f:Math.max(a,b)+1,teams:[h.mkTeam(r0,a,"A"),h.mkTeam(r0,b,"B")],strat:[k,h.SIM.KEYS[(h.SIM.KEYS.indexOf(k)+7)%h.SIM.KEYS.length]],seed:seed};
var w=SIM.create(cfg);SIM.begin(w,mode,true,true);var t=0,lb=null;
while(!w.done&&t<60){SIM.step(w,SIM.DT);t+=SIM.DT;
 if(lb){var d=Math.hypot(w.ball.x-lb.x,w.ball.y-lb.y);if(d>1.6)console.log("t",t.toFixed(2),"jump",d.toFixed(1),"mode",w.ball.mode,"owner",w.ball.owner&&w.ball.owner.name,"cap",w.cap&&w.cap.txt,"kind",w.ball.kind);}
 lb={x:w.ball.x,y:w.ball.y};}
