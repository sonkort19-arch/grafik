/* Test the actual calculator markup, JS and CSS without accessing personal schedule data. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const { chromium, webkit, devices }=require("playwright");
const root=path.resolve(__dirname,"..");
const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
const section=html.match(/<section id="repairCalculatorPage"[\s\S]*?<\/section>/)[0].replace('class="hidden"','');
const fixture='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body class="employee-phone-mode"><main class="page">'+section+'</main><script src="/repair-calculator.js"></script><script>window.MARepairCalculator.create();</script></body></html>';
async function run(engine,options,name){
  const browser=await engine.launch({headless:true});
  try{
    const context=await browser.newContext(options);
    const page=await context.newPage();
    const errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("https://ma-repair-test.invalid/**",route=>{
      const pathname=new URL(route.request().url()).pathname;
      if(pathname==="/")return route.fulfill({contentType:"text/html; charset=utf-8",body:fixture});
      const file=path.resolve(root,"."+pathname);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:""});
      return route.fulfill({path:file});
    });
    await page.route(/^(?!https:\/\/ma-repair-test\.invalid\/).*/,route=>route.abort());
    await page.goto("https://ma-repair-test.invalid/");
    const total=()=>page.locator("#repairTotal").innerText();
    const normalize=s=>s.replace(/\s/g,"");
    const expectTotal=async expected=>assert.equal(normalize(await total()),expected);
    assert.equal(await page.locator("#repairMarketDetails").getAttribute("open"),null);
    assert.equal(await page.locator('button[type="submit"]').count(),0);
    await expectTotal("—");
    await page.locator("#repairPhone").fill("45000");
    await page.locator("#repairParts").fill("5000");
    await expectTotal("9000₽");
    await page.locator('label:has(input[value="premium"])').click();
    await expectTotal("9000₽");
    await page.locator('label:has(input[value="original"])').click();
    await expectTotal("11000₽");
    await page.locator("#repairSalary").fill("100000");
    await expectTotal("15000₽");
    await page.locator("#repairModel").fill("iPhone 15 Pro");
    await page.locator('label:has(input[value="copy"])').click();
    await expectTotal("11500₽");
    await page.locator("#repairMarketDetails summary").click();
    await page.locator("#repairMarket").fill("14000");
    await expectTotal("13000₽");
    await page.locator("#repairMarketDetails summary").click();
    assert(normalize(await page.locator("#repairMarketSummary").innerText()).includes("14000₽"));
    await expectTotal("13000₽");
    await page.locator("#repairMarketDetails summary").click();
    await page.locator("#repairMarket").fill("");
    await page.locator("#repairMarketDetails summary").click();
    await page.locator("#repairService").selectOption("clean");
    assert.equal(await page.locator("#repairPartsField").isVisible(),false);
    assert.equal(await page.locator("#repairQualityField").isVisible(),false);
    assert.equal(await page.locator("#repairCostGrid").evaluate(el=>el.classList.contains("repair-single")),true);
    assert.notEqual(await total(),"—");
    await page.locator("#repairService").selectOption("display");
    assert.equal(await page.locator("#repairPartsField").isVisible(),true);
    await expectTotal("11500₽");
    const layout=await page.locator(".repair-price-card").evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth}));
    assert(layout.scrollWidth<=layout.viewport+1,JSON.stringify(layout));
    if(options.isMobile)assert(layout.height<620,JSON.stringify(layout));
    await page.locator('button[type="reset"]').click();
    await page.waitForFunction(()=>document.getElementById("repairTotal").textContent==="—");
    assert.equal(await page.locator("#repairSalary").inputValue(),"100000");
    assert.equal(await page.locator("#repairPhone").inputValue(),"");
    await page.reload();
    assert.equal(await page.locator("#repairSalary").inputValue(),"100000");
    assert.deepEqual(errors,[]);
    console.log("Compact repair UI passed: "+name+" "+JSON.stringify(layout));
    await context.close();
  }finally{await browser.close()}
}
(async()=>{
  await run(chromium,{viewport:{width:1365,height:900}},"desktop Chromium");
  await run(webkit,devices["iPhone 14"],"mobile WebKit");
})().catch(error=>{console.error(error);process.exitCode=1});
