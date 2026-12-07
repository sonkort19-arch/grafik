const assert = require("node:assert/strict");
const fs = require("node:fs");
const { calculate } = require("../repair-calculator.js");
const cases=[
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 5000
    },
    9000
  ],
  [
    {
      "phone": 45000,
      "salary": 100000,
      "parts": 5000
    },
    11500
  ],
  [
    {
      "phone": 45000,
      "salary": 100000,
      "parts": 5000,
      "quality": "original"
    },
    15000
  ],
  [
    {
      "phone": 25000,
      "salary": 100000,
      "parts": 5000
    },
    9700
  ],
  [
    {
      "phone": 100000,
      "salary": 63000,
      "parts": 20000
    },
    30000
  ],
  [
    {
      "phone": 100000,
      "salary": 63000,
      "parts": 40000
    },
    50000
  ],
  [
    {
      "phone": 100000,
      "salary": 63000,
      "parts": 10000,
      "quality": "original"
    },
    23000
  ],
  [
    {
      "phone": 150000,
      "salary": 63000,
      "parts": 4000,
      "quality": "original"
    },
    24000
  ],
  [
    {
      "phone": 100000,
      "salary": 63000,
      "parts": 0,
      "service": "body",
      "quality": "original"
    },
    20000
  ],
  [
    {
      "phone": 25000,
      "salary": 63000,
      "parts": 0,
      "service": "body"
    },
    4000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 0,
      "service": "body"
    },
    7000
  ],
  [
    {
      "phone": 100000,
      "salary": 63000,
      "service": "board",
      "parts": 5000
    },
    25000
  ],
  [
    {
      "phone": 50000,
      "salary": 63000,
      "service": "clean"
    },
    500
  ],
  [
    {
      "phone": 10000,
      "salary": 63000,
      "service": "clean"
    },
    300
  ],
  [
    {
      "phone": 150000,
      "salary": 63000,
      "service": "clean"
    },
    1000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 5000,
      "market": 7000
    },
    7000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 5000,
      "market": 14000
    },
    13000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 5000,
      "market": 6000
    },
    9000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 18000
    },
    22000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 3000,
      "quality": "premium"
    },
    7000
  ],
  [
    {
      "phone": 45000,
      "salary": 63000,
      "parts": 3000,
      "quality": "copy"
    },
    7000
  ]
];
for(const [input,expected] of cases)assert.equal(calculate(input).total,expected,JSON.stringify(input));
for(const input of [{phone:0,salary:63000},{phone:45000,salary:0},{phone:45000,salary:63000,parts:-1},{phone:45000,salary:63000,parts:NaN},{phone:45000,salary:63000,service:"toString"}])assert.throws(()=>calculate(input));
const html=fs.readFileSync("index.html","utf8");
const section=html.match(/<section id="repairCalculatorPage"[\s\S]*?<\/section>/)[0];
assert(!/repairPin|repairUnlock|repairAccess|type="password"|iframe/.test(section));
assert(section.includes('id="repairForm"'));
assert(!section.includes('id="repairModel"'),"Unused model field must not be required or displayed");
assert(!fs.readFileSync("repair-calculator.js","utf8").includes("repairModel"),"Pricing must not depend on device model");
const app=fs.readFileSync("app.js","utf8");
assert(!/lastTouchEndForZoom|document\.addEventListener\(["']touchend["']/.test(app),"Global touchend cancellation drops intentional rapid taps");
assert(fs.readFileSync("styles.css","utf8").includes(".bottom .tab{touch-action:manipulation}"),"Touch zoom protection must not cancel clicks");
assert(app.includes('const repairCalculator=window.MARepairCalculator?.create({loadSalary:loadRepairRegionalSalary,saveSalary:saveRepairRegionalSalary,isAdmin,notify:toast});'));
assert(!section.includes('id="repairSalary"')&&!section.includes('repairAdminSalary'),"No salary editing on employee calculator");
assert(html.includes('id="repairPricingSettings"')&&html.includes('id="repairAdminSalary"'));
assert(app.includes('const REPAIR_CONFIG_ROW_ID="repair-pricing"')&&app.includes('if(!isAdmin()||!cloudConfigured())throw Error("Настройка доступна только администратору онлайн.")'));
assert(app.includes('headers:{Authorization:"Bearer "+token,Prefer:"resolution=merge-duplicates,return=representation"}'));
assert(!fs.readFileSync("repair-calculator.js","utf8").includes("ma.repair.salary.v1"),"Old per-device salary must not override shared config");
assert(!app.includes('op:"repair-calculator"'));
assert(app.includes('$("repairTab").classList.remove("hidden")'));
assert(!fs.readFileSync("supabase/functions/ma-shifts/index.ts","utf8").includes("handleRepairCalculator"));
assert(!section.includes('type="submit"'));
assert.equal((section.match(/name="repairQuality"/g)||[]).length,3);
assert(section.includes('<details class="repair-market"'));
console.log("Public calculator: "+cases.length+" calculation cases, 5 invalid inputs and access guards passed");
