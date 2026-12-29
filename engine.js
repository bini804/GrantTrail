'use strict';
// Each campaign is a point-in-time snapshot. No connection to a directory.
function check(condition,message) {
  if(!condition) throw Error(message);
}
const valid=s=>typeof s==='string' && /^[a-zA-Z0-9_.-]{1,36}$/.test(s);

function analyze(snapshot) {
  const {accounts,roles,conflicts,privileged,idleDays}=snapshot||{};
  check(Array.isArray(accounts)&&accounts.length<=500,'Provide up to 500 accounts.');
  check(roles&&typeof roles==='object'&&!Array.isArray(roles)&&Object.keys(roles).length<=100,'Invalid role dictionary.');
  check(Array.isArray(privileged)&&privileged.every(valid),'Invalid privileged permission list.');
  check(Number.isInteger(idleDays)&&idleDays>0,'Use a positive inactivity threshold.');
  check(Array.isArray(conflicts)&&conflicts.every(p=>Array.isArray(p)&&p.length===2&&p.every(valid)&&p[0]!==p[1]),'Use distinct permission pairs.');
  const memo=new Map(),visiting=new Set();
  // Retain one inheritance path per permission per role for explanations.
  function expand(name) {
    check(valid(name)&&Object.prototype.hasOwnProperty.call(roles,name),'Unknown role '+name);
    check(!visiting.has(name),'Circular role inheritance at '+name);
    if(memo.has(name)) return memo.get(name);
    visiting.add(name);
    const {grants,parents}=roles[name]||{};
    check(Array.isArray(grants)&&grants.every(valid)&&Array.isArray(parents)&&parents.every(valid),'Invalid role '+name);
    const paths=new Map(grants.map(p=>[p,[name,p]]));
    for(const parent of parents) {
      for(const [p,path] of expand(parent)) if(!paths.has(p)) paths.set(p,[name,...path]);
    }
    visiting.delete(name);
    memo.set(name,paths);
    return paths;
  }
  for(const role of Object.keys(roles)) expand(role);
  const ids=new Set(),findings=[],inventory=[];
  for(const account of accounts) {
    const {id,active,mfa,days,assigned}=account||{};
    check(valid(id)&&!ids.has(id),'Each account needs a distinct short ID.');
    ids.add(id);
    check(typeof active==='boolean'&&typeof mfa==='boolean'&&Number.isInteger(days)&&days>=0&&
      Array.isArray(assigned)&&assigned.every(valid),'Check account '+id);
    const paths=new Map();
    for(const role of assigned) for(const [p,path] of expand(role)) {
      if(!paths.has(p)) paths.set(p,[]);
      paths.get(p).push(path);
    }
    const grants=[...paths.keys()];
    inventory.push({id,grants});
    function flag(level,title,reason,action,permissions) {
      findings.push({key:id+'|'+title+'|'+permissions.join(','),id,level,title,reason,action,
        evidence:permissions.flatMap(p=>paths.get(p))});
    }
    if(!active&&grants.length) flag('High','Dormant grants','Disabled account retains permissions.',
      'Review dependencies and remove obsolete assignments.',grants);
    if(!active) continue;
    const sensitive=grants.filter(p=>privileged.includes(p));
    if(sensitive.length&&!mfa) flag('Critical','Missing MFA','Privileged account has no recorded second factor.',
      'Verify enrollment or suspend privileged access pending review.',sensitive);
    if(days>=idleDays&&grants.length) flag('High','Inactive access',days+' days since last use. Policy limit is '+idleDays+'.',
      'Ask the owner to justify continued access.',grants);
    const seenPairs=new Set();
    for(const pair of conflicts) {
      const key=pair.slice().sort().join(',');
      if(pair.every(p=>paths.has(p))&&!seenPairs.has(key)) {
        seenPairs.add(key);
        flag('Critical','Conflicting duties','The same account holds '+pair.join(' and ')+'.',
          'Separate approval from initiation. Inspect all listed roles before changing access.',pair);
      }
    }
  }
  findings.sort((a,b)=>a.level.localeCompare(b.level));
  return {inventory,findings};
}

function review(campaign,key,decision,note) {
  check(campaign.history.length<5000,"Decision limit reached. Export this review.");
  check(['Escalate','Remove','Retain'].includes(decision),'Select a decision.');
  check(typeof note==='string'&&note.trim().length>=5&&note.length<=300,'Explain your decision in 5–300 characters.');
  check(campaign.report.findings.some(f=>f.key===key),'Unknown finding.');
  campaign.history.push({key,decision,note:note.trim(),at:new Date().toISOString()});
}

function openCampaign(data) {
  const snapshot=data.snapshot||data;
  const report=analyze(snapshot);
  const history=data.snapshot?data.history:[];
  check(Array.isArray(history)&&history.length<=5000,'Invalid review history.');
  const result={snapshot,report,history:[]};
  for(const h of history) {
    review(result,h.key,h.decision,h.note);
    check(typeof h.at==='string'&&Number.isFinite(Date.parse(h.at)),'Invalid decision date.');
    result.history[result.history.length-1].at=h.at;
  }
  return result;
}
if(typeof module!=='undefined') module.exports={analyze,review,openCampaign};
