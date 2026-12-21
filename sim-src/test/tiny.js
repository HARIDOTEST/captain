var h=require('./harness.js');var SIM=h.SIM;var bad=0,t=0;
SIM.KEYS.forEach(function(k,i){["att","def"].forEach(function(m){[[3,2],[2,3],[2,2]].forEach(function(sz,si){
 for(var sd=1;sd<=3;sd++){var r=h.run(sd*13+i,sz[0],sz[1],k,SIM.KEYS[(i+si+sd)%30],m);t++;if(r.forced||!r.done){bad++;console.log(k,m,sz,sd,r.forced);}}
});});});console.log(t,bad);
