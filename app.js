'use strict';
const el=id=>document.getElementById(id);
let campaign,current,dirty=false;
function show(data){
  campaign=openCampaign(data);
  current=null;
  dirty=false;
  el('filter').value='All';
  el('search').value='';
  el('notice').textContent='Snapshot loaded. No directory changes will be made.';
  el('save').disabled=false;
  draw();
}
function draw(){
  const {report,history}=campaign;
  const latest=new Map(history.map(h=>[h.key,h.decision]));
  const filter=el('filter').value,query=el('search').value.toLowerCase();
  const items=report.findings.filter(f=>f.id.toLowerCase().includes(query)&&
    ['All',f.level,latest.has(f.key)?'Reviewed':'Open'].includes(filter));
  if(!items.includes(current)) current=items[0];
  el('progress').innerHTML=report.inventory.length+' accounts　 /　 '+latest.size+' of '+report.findings.length+
    ' reviewed<progress aria-label="Review progress" value="'+latest.size+'" max="'+(report.findings.length||1)+'"></progress>';
  el('inventory').innerHTML=report.inventory.map(x=>'<p>'+x.id+'　 '+(x.grants.join(' · ')||'No permissions')+'</p>').join('');
  el('queue').innerHTML=items.map((f,i)=>'<button data-index="'+i+'" class="'+(f===current?'active':'')+'"><div class="line"><b>'+
    f.id+'</b><em class="'+f.level+'">'+f.level+'</em></div><span>'+f.title+' · '+(latest.get(f.key)||'Open')+'</span></button>').join('')||'<p>No matches. Change the filter or load a new snapshot.</p>';
  el('queue').onclick=e=>{
    const b=e.target.closest('button');
    if(b){current=items[+b.dataset.index];draw();}
  };
  const f=current;
  if(!f){el('case').textContent='No finding selected.';return;}
  el('case').innerHTML='<div class="line"><small>ACCOUNT　 /　 '+f.id+'</small><em class="'+f.level+'">'+f.level+
    '</em></div><h2>'+f.title+'</h2><p>'+f.reason+'</p><h3>Permission paths</h3>'+
    f.evidence.map(path=>'<div class="path">'+[f.id,...path].map(s=>'<code>'+s+'</code>').join(' → ')+'</div>').join('')+
    '<p>'+f.action+'</p><label>Decision rationale<textarea id="note" maxlength="300" rows="2" placeholder="Record evidence and next steps"></textarea></label>'+
    '<div class="line"><select aria-label="Decision" id="choice"><option>Escalate</option><option>Remove</option><option>Retain</option></select><button id="commit">Record decision →</button></div><div id="history"></div>';
  el('history').textContent=history.filter(h=>h.key===f.key).map(h=>h.at+' · '+h.decision+' · '+h.note).join(' / ');
  el('commit').onclick=()=>{
    try{
      review(campaign,f.key,el('choice').value,el('note').value);
      dirty=true;
      draw();
      el('notice').textContent='Decision recorded in memory. Export to keep a copy.';
    }catch(err){el('notice').textContent=err.message;}
  };
}
async function sample(){
  try{
    if(dirty&&!confirm('Replace unsaved review?')) return;
    show(await (await fetch('sample.json')).json());
  }catch(e){el('notice').textContent='Start the local HTTP server as described in README.';}
}
el('sample').onclick=sample;
el('import').onclick=()=>el('file').click();
el('file').onchange=async e=>{
  const file=e.target.files[0];
  if(!file) return;
  try{
    if(file.size>16000000) throw Error('Import limit is 16 MB.');
    const raw=await file.text();
    if(!dirty||confirm("Replace unsaved review?")) show(JSON.parse(raw));
  }catch(err){el('notice').textContent='Import rejected. '+err.message;}
  e.target.value='';
};
el('save').onclick=()=>{
  const {snapshot,history}=campaign;
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({snapshot,history},null,2)],{type:'application/json'}));
  a.download='review.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  dirty=false;
};
el('filter').onchange=el('search').oninput=()=>{if(campaign) draw();};
el('save').disabled=true;
sample();
