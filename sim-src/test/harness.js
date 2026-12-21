var fs=require('fs');
var SIM=eval(fs.readFileSync(__dirname+'/../engine.js','utf8')+';SIM');
function rnd(seed){var s=seed;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
var ROLESETS={2:["DEF","ST"],3:["DEF","MID","ST"],4:["DEF","MID","WNG","ST"],5:["DEF","DEF","MID","WNG","ST"],6:["DEF","DEF","MID","MID","WNG","ST"],7:["DEF","DEF","MID","MID","WNG","WNG","ST"]};
function mkTeam(r,n,tag,i){
  var roles=ROLESETS[n]||ROLESETS[7];
  function pl(k){return {name:tag+k,a:[1,2,3,4,5,6,7,8].map(function(){return 1+Math.floor(r()*10);}),foot:r()<.5?"R":"L"};}
  var T={name:"קבוצה "+tag,keeper:{p:pl("GK"),a:[50,92],d:[50,92]},starters:[]};
  roles.forEach(function(ro,k){
    var yA={DEF:60,MID:42,WNG:26,ST:14}[ro],yD={DEF:78,MID:62,WNG:52,ST:40}[ro];
    var cnt=roles.filter(function(q){return q===ro;}).length, idx=roles.slice(0,k).filter(function(q){return q===ro;}).length;
    var xx=cnt===1?50:25+50*idx/(cnt-1);
    if(ro==="WNG"){xx=idx%2?85:15;}
    T.starters.push({p:pl(tag+k),role:ro,a:[xx,yA],d:[xx,yD]});
  });
  return T;
}
function run(seed,n0,n1,k0,k1,mode,maxT){
  var r=rnd(seed);
  var cfg={f:Math.max(n0,n1)+1,teams:[mkTeam(r,n0,"A"),mkTeam(r,n1,"B")],strat:[k0,k1],seed:seed};
  var w=SIM.create(cfg);SIM.begin(w,mode,true,true);
  var t=0,steps=0,minSep=99,caps=[],lastCap=null,lastB=null,maxJump=0,nan=false;
  while(!w.done&&t<(maxT||120)){
    SIM.step(w,SIM.DT);t+=SIM.DT;steps++;
    for(var i=0;i<w.players.length;i++){var p=w.players[i];if(isNaN(p.x)||isNaN(p.y)){nan=true;}
      for(var j=i+1;j<w.players.length;j++){var q=w.players[j];var d=Math.hypot(p.x-q.x,p.y-q.y);if(d<minSep&&t>1)minSep=d;}}
    if(lastB){var dj=Math.hypot(w.ball.x-lastB.x,w.ball.y-lastB.y);if(dj>maxJump)maxJump=dj;}
    lastB={x:w.ball.x,y:w.ball.y};
    if(w.cap&&w.cap.txt!==lastCap){lastCap=w.cap.txt;caps.push(w.cap.txt);}
  }
  return {done:w.done,t:t,ev:w.ev&&w.ev.type,forced:w.forced||0,minSep:minSep,caps:caps,maxJump:maxJump,nan:nan,w:w};
}
module.exports={SIM:SIM,run:run,mkTeam:mkTeam,rnd:rnd};
if(require.main===module){
  var bad=0,tot=0;
  var combos=[[5,5],[4,6],[6,3],[7,7],[3,3],[2,4]];
  SIM.KEYS.forEach(function(k){
    ["att","def"].forEach(function(mode){
      combos.forEach(function(c,ci){
        var ok=SIM.KEYS[(SIM.KEYS.indexOf(k)+7)%SIM.KEYS.length];
        var res=run(100+ci,c[0],c[1],k,ok,mode);tot++;
        var prob=[];
        if(!res.done)prob.push("not done "+res.t.toFixed(0)+"s");
        if(!res.ev)prob.push("no event");
        if(res.forced>0)prob.push("forced "+res.forced);
        if(res.nan)prob.push("NaN");
        if(res.maxJump>3)prob.push("ball jump "+res.maxJump.toFixed(1));
        if(prob.length){bad++;console.log(k,mode,c.join("v"),prob.join(", "));}
      });
    });
  });
  console.log("runs",tot,"problem runs",bad);
}
