"use strict";
const assert = require("node:assert/strict");
const model = require("../assets/model.js");
let cases = 0;
const check = (args, expected) => {
  const result = model.calculate(args);
  for (const [k,v] of Object.entries(expected)) assert.equal(result[k], v, k);
  cases++;
};
check({managers:6,schedule:5,scenario:"base"},{required:48,capacity:42,status:"deficit",difference:-6,minimum:7,baseStaff:9,reserveStaff:11});
check({managers:7,schedule:5,scenario:"base"},{required:48,capacity:49,status:"balance",difference:1,minimum:7,weeklyShifts:49,baseStaff:10,reserveStaff:12});
check({managers:7,schedule:6,scenario:"base"},{baseStaff:9,reserveStaff:11,availableShifts:54});
check({managers:8,schedule:5,scenario:"base"},{status:"reserve",difference:8,baseStaff:12,reserveStaff:15});
check({managers:16,schedule:5,scenario:"launch"},{status:"deficit",minimum:17});
check({managers:17,schedule:5,scenario:"launch"},{status:"balance",minimum:17});
check({managers:26,schedule:5,scenario:"peak"},{status:"deficit",minimum:27});
check({managers:27,schedule:5,scenario:"peak"},{status:"balance",minimum:27});
assert.ok(Math.abs(model.requiredHours("launch")-114.5454545454)<1e-8);
assert.ok(Math.abs(model.requiredHours("peak")-188.1818181818)<1e-8);
assert.equal(model.growth("june","warm"),0);
assert.ok(Math.abs(model.growth("august","warm")-91.304347826)<1e-8);
assert.equal(model.growth("august","hot"),100);
assert.throws(()=>model.calculate({managers:0,schedule:5,scenario:"base"}), RangeError);
assert.throws(()=>model.calculate({managers:7,schedule:4,scenario:"base"}), RangeError);
assert.throws(()=>model.requiredHours("invalid"), RangeError);
for(const schedule of [5,6]) for(const scenario of ["base","launch","peak"]) for(let managers=1;managers<=30;managers++){
  const r=model.calculate({managers,schedule,scenario});
  assert.ok(r.baseStaff*schedule >= managers*7);
  assert.ok((r.baseStaff-1)*schedule < managers*7);
  assert.ok(r.reserveStaff >= r.baseStaff*1.2 - 1e-8);
  assert.equal(r.status, r.capacity < r.required ? "deficit" : r.capacity-r.required<7 ? "balance" : "reserve");
  cases++;
}
console.log("OK:",cases,"сценариев расчёта + проверки исходных показателей и границ.");
