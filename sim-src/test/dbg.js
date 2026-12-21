var h=require('./harness.js');
var k=process.argv[2],mode=process.argv[3],a=+process.argv[4]||5,b=+process.argv[5]||5;
var r=h.run(101,a,b,k,"zone"===k?"press":"midfield",mode);
console.log(r.done,r.t.toFixed(1),r.ev,"forced",r.forced,r.w.forcedCaps,"jump",r.maxJump.toFixed(1),"minSep",r.minSep.toFixed(2));
r.caps.forEach(function(c,i){console.log(i,c);});
