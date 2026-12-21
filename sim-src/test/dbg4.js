var h=require('./harness.js');var SIM=h.SIM;
var k=process.argv[2],mode=process.argv[3],a=+process.argv[4],b=+process.argv[5],seed=+process.argv[6]||100;
var r0=h.rnd(seed);
var cfg={f:Math.max(a,b)+1,teams:[h.mkTeam(r0,a,"A"),h.mkTeam(r0,b,"B")],strat:[k,SIM.KEYS[(SIM.KEYS.indexOf(k)+7)%SIM.KEYS.length]],seed:seed};
var w=SIM.create(cfg);SIM.begin(w,mode,true,true);var t=0;
while(!w.done&&t<12){SIM.step(w,SIM.DT);t+=SIM.DT;
 if(t>3&&Math.round(t*60)%30===0){var o=w.players.filter(function(p){return p.name==="AA2";})[0];console.log(t.toFixed(1),w.ball.mode,w.ball.x.toFixed(1),w.ball.y.toFixed(1),"owner",w.ball.owner&&w.ball.owner.name,"AA2",o.x.toFixed(1),o.y.toFixed(1),o.tx.toFixed(1),o.ty.toFixed(1),"pt",w.beat&&w.beat.pt);}}
