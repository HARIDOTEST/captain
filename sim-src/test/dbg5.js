var h=require('./harness.js');var SIM=h.SIM;
for(var seed=1;seed<=60;seed++){var sizes=[[5,5],[4,6],[6,4]][seed%3];
 var k="counter",m="def";var r=h.run(seed,sizes[0],sizes[1],k,SIM.KEYS[(SIM.KEYS.indexOf(k)+seed)%30],m);var w=r.w;
 var v=(w.plog||[]).filter(function(p){return (p.loft||p.fast||p.free)&&p.f.gk&&p.f.s.pass<0.55;});
 if(v.length){console.log(seed,r.caps.join(' | '),v.map(function(p){return p.f.raw[2]+':'+p.loft+p.fast+p.free}));break;}}
