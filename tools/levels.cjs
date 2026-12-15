
const WORDLIST = ["ASH","BEECH","SYCAMORE","HAZEL","CATKIN","ACORN","CONKER","MISTLETOE","IVY","FERN","BLUEBELL","WREN","MAGPIE","WILLOW","KINGFISHER","HERON","OTTER","MINNOW","NEWT","CYGNET","PASTURE","LARK","BUTTERCUP","COWSLIP","DANDELION","CLOVER","VIOLET","NECTAR","BLACKBERRY","HEATHER","ADDER"];
const NEEDS = {"CATKIN":["HAZEL","WILLOW"],"NECTAR":["BLUEBELL","BUTTERCUP","COWSLIP","DANDELION","HEATHER","CLOVER","VIOLET","BLACKBERRY"],"HERON":["MINNOW","NEWT"],"KINGFISHER":["MINNOW","NEWT"],"OTTER":["MINNOW","NEWT"],"ADDER":["HEATHER","PASTURE"],"LARK":["PASTURE"],"MISTLETOE":["ASH","WILLOW","HAZEL","SYCAMORE","BEECH"],"WREN":["IVY","BLACKBERRY","FERN"]};
const lc = s => { const c={}; for (const ch of s) c[ch]=(c[ch]||0)+1; return c; };
function starve(valley, dead){ const d=new Set(dead); let ch=true; while(ch){ch=false; for(const w of valley){ if(d.has(w)) continue; const n=(NEEDS[w]||[]).filter(x=>valley.includes(x)); if(n.length&&n.every(x=>d.has(x))){d.add(w);ch=true;}}} return d; }
function solveLevel(valley, reqs){
  // enumerate kill sets per request (all subsets of alive words, minimal), DFS
  let best=Infinity, bestPath=null, nOpt=0;
  const n=valley.length;
  function dfs(i, dead, spare, lost, path){
    if (lost>best) return;
    if (i===reqs.length){ if(lost<best){best=lost;bestPath=path;nOpt=1;} else if(lost===best) nOpt++; return; }
    const need=lc(reqs[i]); const alive=valley.filter(w=>!dead.has(w));
    for (let m=0;m<(1<<alive.length);m++){
      const set=alive.filter((_,k)=>m>>k&1); const nd=starve(valley,[...dead,...set]); const newly=valley.filter(w=>nd.has(w)&&!dead.has(w));
      if (newly.length!==set.length && set.some(w=>!newly.includes(w))) continue;
      // set must be exactly "chosen kills"; starved ones come free (count as lost)
      const pool={...spare}; for(const w of newly) for(const [k,v] of Object.entries(lc(w))) pool[k]=(pool[k]||0)+v;
      if (!Object.entries(need).every(([k,v])=>(pool[k]||0)>=v)) continue;
      // minimality: dropping any chosen word fails
      let minimal=true; for(const w of set){ const s2=set.filter(x=>x!==w); const nd2=starve(valley,[...dead,...s2]); const p2={...spare}; for(const x of valley) if(nd2.has(x)&&!dead.has(x)) for(const [k,v] of Object.entries(lc(x))) p2[k]=(p2[k]||0)+v; if(Object.entries(need).every(([k,v])=>(p2[k]||0)>=v)){minimal=false;break;} }
      if(!minimal) continue;
      const sp={...pool}; for(const [k,v] of Object.entries(need)) sp[k]-=v;
      dfs(i+1, nd, sp, lost+newly.length, [...path, newly]);
    }
  }
  dfs(0,new Set(),{},0,[]);
  return {best,bestPath,nOpt};
}
function greedy(valley, reqs){ let dead=new Set(), spare={}, lost=0, path=[];
  for(const r of reqs){ const need=lc(r); const killed=[]; const miss=()=>{const m={}; for(const [k,v] of Object.entries(need)) if((spare[k]||0)<v) m[k]=v-(spare[k]||0); return m;};
    while(Object.keys(miss()).length){ const ms=miss(); let bw=null,bv=0; for(const w of valley){ if(dead.has(w)) continue; const c=lc(w); let v=0; for(const k in ms) v+=Math.min(ms[k],c[k]||0); if(v>bv){bv=v;bw=w;} } if(!bw) return {lost:Infinity}; const nd=starve(valley,[...dead,bw]); for(const w of valley) if(nd.has(w)&&!dead.has(w)){ killed.push(w); for(const [k,v] of Object.entries(lc(w))) spare[k]=(spare[k]||0)+v; } dead=nd; }
    for(const [k,v] of Object.entries(need)) spare[k]-=v; lost+=killed.length; path.push(killed); }
  return {lost, path}; }
function rnd(seed){ let s=seed; return ()=>{ s=(s*1103515245+12345)%2147483648; return s/2147483648; }; }
function gen(reqs, size, seed, must=[], tries=1500){ const R=rnd(seed); const out=[]; const seen=new Set();
  for(let t=0;t<tries;t++){ const pool=[...must]; while(pool.length<size){ const w=WORDLIST[Math.floor(R()*WORDLIST.length)]; if(!pool.includes(w)) pool.push(w);} const key=[...pool].sort().join(); if(seen.has(key)) continue; seen.add(key);
    const s=solveLevel(pool,reqs); if(s.best===Infinity) continue; const g=greedy(pool,reqs); out.push({pool, reqs, par:s.best, greedy:g.lost, trap:g.lost-s.best, nOpt:s.nOpt, opt:s.bestPath, gp:g.path}); }
  return out; }

const res = {};
const specs = {
 L1: [['BLOG'],5,['MAGPIE','BLUEBELL','MINNOW']],
 L2: [['CHATROOM'],6,['HAZEL','CATKIN','WILLOW']],
 L3: [['BLOG','CHATROOM'],7,['MAGPIE']],
 L4: [['VOICEMAIL','BLOG'],8,['MINNOW','NEWT','KINGFISHER','OTTER','HERON']],
 L5: [['ATTACHMENT','CHATROOM'],9,['HEATHER','ADDER','PASTURE']],
 L6: [['BROADBAND','BLOG'],8,['NECTAR','BLUEBELL','DANDELION']],
};
for (const [k,[reqs,size,must]] of Object.entries(specs)) {
  const all = gen(reqs,size,k.charCodeAt(1)*7+3,must, size>=8?500:1500);
  res[k] = all.filter(x=>x.trap>=1 && (k!=='L4' || !x.opt.flat().includes('KINGFISHER'))).sort((a,b)=>(b.trap-a.trap)||(a.nOpt-b.nOpt)).slice(0,3);
}
require('fs').writeFileSync('levels-gen.json', JSON.stringify(res,null,1));
console.log(Object.entries(res).map(([k,v])=>k+': '+v.map(x=>x.pool.join(',')+' par'+x.par+' greedy'+x.greedy+' nOpt'+x.nOpt+' opt='+x.opt.map(s=>s.join('+')).join('/')).join(' || ')).join('\n'));
