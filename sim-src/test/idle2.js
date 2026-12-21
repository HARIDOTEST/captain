var h=require('./harness.js');var SIM=h.SIM;
function show(k0,k1,mode,n){var r=h.rnd(11),A=h.mkTeam(r,n,"A"),B=h.mkTeam(r,n,"B");
 var w=SIM.create({f:n+1,teams:[A,B],strat:[k0,k1],seed:3});SIM.begin(w,mode,false,true);
 console.log(k0,k1,mode,'W',w.W,'L',w.L);
 [0,1].forEach(function(s){console.log(' side',s,w.side[s].map(function(p){return p.role+'('+p.x.toFixed(0)+','+p.y.toFixed(0)+')'}).join(' '));});
 var minD=99;for(var i=0;i<w.players.length;i++)for(var j=i+1;j<w.players.length;j++){var d=Math.hypot(w.players[i].x-w.players[j].x,w.players[i].y-w.players[j].y);if(d<minD)minD=d;}console.log(' minSep',minD.toFixed(2));}
show('through','wall','att',6);show('through','wall','def',6);show('possession','press','att',6);show('counter','block','att',6);
