var h=require('./harness.js');var SIM=h.SIM;var ev={},dur=[],sep=[];
SIM.KEYS.forEach(function(k){["att","def"].forEach(function(m){
  var r=h.run(100,5,5,k,SIM.KEYS[(SIM.KEYS.indexOf(k)+7)%30],m);
  ev[m+":"+k]=r.ev;dur.push(r.t);sep.push(r.minSep);});});
var tt={};Object.keys(ev).forEach(function(k){var m=k.split(":")[0]+":"+ev[k];tt[m]=(tt[m]||0)+1;});
console.log(tt);
console.log("dur min/avg/max",Math.min.apply(0,dur).toFixed(1),(dur.reduce(function(a,b){return a+b;})/dur.length).toFixed(1),Math.max.apply(0,dur).toFixed(1));
console.log("minSep min/avg",Math.min.apply(0,sep).toFixed(2),(sep.reduce(function(a,b){return a+b;})/sep.length).toFixed(2));
