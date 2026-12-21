var h=require('./harness.js');var SIM=h.SIM;
var k=process.argv[2],mode=process.argv[3],a=+process.argv[4],b=+process.argv[5],seed=+process.argv[6]||100;
var r0=h.rnd(seed);
var cfg={f:Math.max(a,b)+1,teams:[h.mkTeam(r0,a,"A"),h.mkTeam(r0,b,"B")],strat:[k,SIM.KEYS[(SIM.KEYS.indexOf(k)+7)%SIM.KEYS.length]],seed:seed};
var w=SIM.create(cfg);SIM.begin(w,mode,true,true);var t=0,lastc=null;
while(!w.done&&t<40){SIM.step(w,SIM.DT);t+=SIM.DT;
 var c=w.cap&&w.cap.txt; if(c!==lastc){console.log(t.toFixed(1),c);lastc=c;}
 if(w.beat&&w.beat.t>2&&Math.round(t*60)%30===0&&w.beat.t<w.beat.max+0.1){console.log("  ",t.toFixed(1),"ball",w.ball.mode,w.ball.x.toFixed(1),w.ball.y.toFixed(1),"to",w.ball.to&&w.ball.to.name,w.ball.pick&&w.ball.pick.name,"owner",w.ball.owner&&w.ball.owner.name,"tgt",w.ball.tx.toFixed(1),w.ball.ty.toFixed(1));}
}
console.log("forced",w.forcedCaps,"ev",w.ev&&w.ev.type);
