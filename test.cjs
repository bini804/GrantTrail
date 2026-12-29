const test=require('node:test');
const assert=require('node:assert/strict');
const {openCampaign,review,analyze}=require('./engine.js');
const sample=require('./sample.json');
test('nested access paths',()=>assert.deepEqual(analyze(sample).findings[0].evidence[0],['finance','maker','pay.create']));
test('disabled grants flagged separately',()=>assert.equal(analyze(sample).findings.filter(f=>f.id==='LAB-006').length,1));
test('four rules, five findings',()=>assert.equal(analyze(sample).findings.length,5));
test('detect indirect cycle',()=>{
  const s=structuredClone(sample);
  s.roles.reader.parents=['finance'];
  assert.throws(()=>analyze(s),/Circular/);
});
test('invalid assignments fail closed',()=>{
  const s=structuredClone(sample);
  s.accounts[0].assigned=['missing'];
  assert.throws(()=>analyze(s),/Unknown role/);
});
test('invalid decision rejected',()=>assert.throws(()=>review(openCampaign(sample),'x','Remove','')));
test('review export and restore',()=>{
  const c=openCampaign(sample);
  const key=c.report.findings[0].key;
  review(c,key,'Escalate','Split duties');
  review(c,key,'Remove','Owner agreed');
  const restored=openCampaign(JSON.parse(JSON.stringify({snapshot:sample,history:c.history})));
  assert.deepEqual(restored,c);
});
test('reject history referring to missing finding',()=>{
  const c=openCampaign(sample);
  review(c,c.report.findings[0].key,'Retain','Exception');
  c.snapshot=structuredClone(sample);
  c.snapshot.conflicts=[];
  assert.throws(()=>openCampaign(c),/Unknown finding/);
});
