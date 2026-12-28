import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const calc = createRequire(import.meta.url)('../calc.js');

test('reject an unreachable target and verify the quoted gross', () => {
  const solve=amountSen=>calc.evaluatePayroll({dir:'netToGross',amountSen});
  const r=solve(500000);
  assert.equal(calc.evaluatePayroll({amountSen:r.grossSen}).netSen,r.netSen);
  assert.ok(r.netSen>=500000);
  const max=calc.evaluatePayroll({amountSen:100000000}).netSen;
  assert.ok(solve(max).netSen>=max);
  for(const n of [max+1,100000000]) assert.equal(solve(n).unreachable,true);
});
