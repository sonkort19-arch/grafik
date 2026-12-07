/* MA График — открытый калькулятор ремонта, первая модель. */
(function(root){
  const engine=(function priceEngine(){
  "use strict";
  const BASE_SALARY=63000;
  // Interview-based pilot anchors, not observed market statistics. 30k/40k
  // are smoothed to avoid a falling price as the value of the phone rises.
  const STANDARD=[[0,2000],[5000,2000],[10000,2500],[15000,3000],[20000,3000],[25000,3000],[30000,3500],[40000,3500],[45000,4000],[50000,4000],[60000,7000],[70000,7000],[80000,7000],[100000,10000],[150000,12000]];
  const ORIGINAL=[[0,2000*4/3],[25000,4000],[45000,6000],[100000,13000],[150000,20000]];
  const BODY=[[0,3000],[25000,4000],[45000,7000],[100000,15000],[150000,18000]];
  const CLEAN=[[0,300],[10000,300],[50000,500],[150000,1000]];
  const services=Object.freeze({
    display:{label:"Замена дисплея",parts:true,kind:"standard"},
    battery:{label:"Замена аккумулятора",parts:true,kind:"standard"},
    back:{label:"Замена заднего стекла",parts:true,kind:"standard"},
    charge:{label:"Замена разъёма зарядки",parts:true,kind:"standard"},
    speaker:{label:"Замена динамика",parts:true,kind:"standard"},
    body:{label:"Замена корпуса",parts:true,kind:"body"},
    clean:{label:"Чистка от пыли без разборки",parts:false,kind:"clean"},
    deepClean:{label:"Чистка с полной разборкой",parts:false,kind:"standard"},
    software:{label:"Восстановление ПО",parts:false,kind:"standard"},
    moisture:{label:"Восстановление после влаги",parts:false,kind:"standard"},
    board:{label:"Сложный ремонт платы (около 3 часов)",parts:false,kind:"board"}
  });
  function curve(points,x){
    for(let i=1;i<points.length;i++){
      const [a,y]=points[i-1],[b,z]=points[i];
      if(x<=b)return y+(z-y)*(x-a)/(b-a);
    }
    const [a,y]=points[points.length-1];
    return y*x/a;
  }
  function roundMarkup(value,clean){
    if(clean)return Math.max(50,Math.round(value/50)*50);
    return value<5000?Math.max(100,Math.floor(value/100)*100):Math.ceil(value/500)*500;
  }
  function valid(n,min,max){return typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max}
  function calculate({phone,salary,parts=0,service="display",quality="copy",market=null}){
    if(!Object.prototype.hasOwnProperty.call(services,service))throw Error("Выберите услугу.");
    if(!valid(phone,1,10000000)||!valid(salary,1,10000000))throw Error("Укажите положительную стоимость телефона и зарплату.");
    if(!["copy","premium","original"].includes(quality))throw Error("Выберите качество запчасти.");
    const meta=services[service];
    if(!meta.parts){parts=0;quality="copy"}
    if(!valid(parts,0,10000000))throw Error("Укажите корректную стоимость запчасти.");
    if(market!==null&&!valid(market,1,20000000))throw Error("Укажите корректную рыночную цену.");
    const standard=curve(STANDARD,phone),original=curve(ORIGINAL,phone),regional=salary/BASE_SALARY;
    let base=standard,minBase=2000;
    if(meta.kind==="clean"){base=curve(CLEAN,phone);minBase=300}
    if(meta.kind==="body"){base=curve(BODY,phone);minBase=3000;if(quality==="original"){base*=4/3;minBase*=4/3}}
    if(meta.kind==="board"){base=standard*2.5;minBase=5000}
    if(meta.kind==="standard"&&quality==="original"){base=original;minBase=2000*4/3}
    const minimum=Math.ceil(minBase*regional),markup=Math.max(minimum,roundMarkup(base*regional,meta.kind==="clean"));
    const calculated=parts+markup;
    let total=calculated,marketNote="";
    if(market!==null){
      if(market<parts+minimum){marketNote="Указанная рыночная цена ниже минимальной расчётной наценки; оставлен расчёт по формуле."}
      else{
        // Match a lower local price. For a substantially higher local price,
        // leave up to 1000 rubles below it, as in the interview examples.
        total=market<=calculated?market:Math.max(calculated,market-1000);
        marketNote="Расчёт скорректирован по введённому вами местному ориентиру.";
      }
    }
    return {base,regional,parts,minimum,markup:total-parts,calculated,total,ratio:total/phone*100,marketNote};
  }
  return {BASE_SALARY,services,calculate};
})();
  if(typeof module==="object"&&module.exports)module.exports=engine;
  if(typeof document!=="undefined"&&root)root.MARepairCalculator=(function compactPriceUI(engine){
  "use strict";
  const SALARY_CACHE_KEY="ma.repair.shared-salary.v1";
  function create({loadSalary,saveSalary,isAdmin=()=>false,notify=()=>{}}={}){
    const root=document.getElementById("repairCalculatorPage"),form=document.getElementById("repairForm");
    if(!root||!form)return null;
    const get=id=>document.getElementById(id);
    const service=get("repairService"),parts=get("repairParts"),phone=get("repairPhone"),market=get("repairMarket");
    const quality=form.elements.namedItem("repairQuality"),qualityField=get("repairQualityField"),details=get("repairMarketDetails");
    const breakdown=get("repairBreakdown"),note=get("repairMarketNote"),status=get("repairStatus");
    const format=new Intl.NumberFormat("ru-RU",{maximumFractionDigits:0});
    const money=n=>format.format(n)+" ₽";
    const text=(id,value)=>{get(id).textContent=value};
    const validSalary=n=>Number.isInteger(n)&&n>=1&&n<=10000000;
    const adminPanel=get("repairPricingSettings"),adminInput=get("repairAdminSalary"),saveButton=get("saveRepairSalaryBtn"),adminStatus=get("repairSalarySettingsStatus"),configNote=get("repairConfigNote");
    let salary=engine.BASE_SALARY,hasCache=false,confirmed=false,readFailed=false,loading=null,lastRead=0,saving=false,editing=false;
    try{
      const cached=Number(window.localStorage.getItem(SALARY_CACHE_KEY));
      if(validSalary(cached)){salary=cached;hasCache=true}
    }catch(_){}
    function renderAdmin(){
      const allowed=isAdmin();
      adminPanel.classList.toggle("hidden",!allowed);
      if(!allowed){editing=false;adminPanel.open=false}
      if(!editing)adminInput.value=String(salary);
      adminInput.disabled=!allowed||saving;
      saveButton.disabled=!allowed||saving;
    }
    function renderConfigNote(){
      const message=readFailed?(hasCache?"Нет связи с настройками. Использован последний сохранённый показатель.":"Настройки недоступны. Использован базовый показатель."):"";
      configNote.textContent=message;
      configNote.hidden=!message;
    }
    function applySharedSalary(value){
      if(!validSalary(value))throw Error("Некорректная настройка зарплаты региона.");
      salary=value;hasCache=true;confirmed=true;readFailed=false;
      try{window.localStorage.setItem(SALARY_CACHE_KEY,String(value))}catch(_){}
      renderAdmin();update();
    }
    async function refresh(force=false){
      if(saving||typeof loadSalary!=="function")return false;
      if(loading)return loading;
      if(!force&&confirmed&&Date.now()-lastRead<15000)return true;
      loading=(async()=>{
        try{
          const remote=await loadSalary();
          applySharedSalary(remote===null?engine.BASE_SALARY:remote);
          lastRead=Date.now();
          return true;
        }catch(_){
          readFailed=true;renderConfigNote();
          if(isAdmin()&&!editing)adminStatus.textContent="Не удалось обновить настройки из облака.";
          return false;
        }
      })();
      try{return await loading}finally{loading=null}
    }
    adminInput.addEventListener("input",()=>{if(isAdmin()){editing=true;adminStatus.textContent=""}});
    saveButton.addEventListener("click",async()=>{
      if(!isAdmin()||saving||typeof saveSalary!=="function")return;
      const next=adminInput.valueAsNumber;
      if(!validSalary(next)||!adminInput.validity.valid){adminStatus.textContent="Введите положительную целую сумму.";return}
      saving=true;renderAdmin();adminStatus.textContent="Сохраняем…";
      try{
        if(loading)await loading;
        if(!isAdmin())throw Error("Войдите как администратор.");
        const saved=await saveSalary(next);
        if(saved!==next)throw Error("Облако не подтвердило сохранение.");
        editing=false;applySharedSalary(saved);lastRead=Date.now();
        adminStatus.textContent="Сохранено для всех сотрудников.";
        notify("Зарплата региона сохранена для всех");
      }catch(error){adminStatus.textContent=error.message||"Не удалось сохранить настройку."}
      finally{saving=false;renderAdmin()}
    });
    function toggle(){
      const show=!!engine.services[service.value]?.parts;
      get("repairPartsField").hidden=!show;
      get("repairCostGrid").classList.toggle("repair-single",!show);
      qualityField.hidden=!show;qualityField.disabled=!show;
      parts.required=show;parts.disabled=!show;
    }
    for(const [key,meta] of Object.entries(engine.services))service.add(new Option(meta.label,key));
    function empty(message,invalid=false){
      text("repairTotal","—");
      breakdown.hidden=true;note.hidden=true;note.textContent="";
      status.hidden=false;status.textContent=message;
      status.classList.toggle("repair-price-error",invalid);
    }
    function update(){
      toggle();
      renderConfigNote();
      text("repairMarketSummary",market.value.trim()===""?"необязательно":(market.validity.valid?money(market.valueAsNumber):"проверьте цену"));
      const required=[phone,...(parts.disabled?[]:[parts])];
      if([...required,market].some(el=>el.validity.badInput||(!el.validity.valid&&el.value.trim()!==""))){
        empty("Проверьте введённые суммы.",true);return;
      }
      if(required.some(el=>el.value.trim()==="")){
        empty(parts.disabled?"Укажите цену телефона.":"Укажите цену телефона и закупку.");return;
      }
      try{
        const r=engine.calculate({phone:phone.valueAsNumber,salary,
          parts:parts.disabled?0:parts.valueAsNumber,service:service.value,quality:parts.disabled?"copy":quality.value,
          market:market.value.trim()===""?null:market.valueAsNumber});
        text("repairTotal",money(r.total));
        text("repairPartTotal",money(r.parts));
        text("repairMarkup",money(r.markup));
        text("repairRatio",format.format(r.ratio)+"%");
        note.textContent=r.marketNote;note.hidden=!r.marketNote;
        breakdown.hidden=false;status.hidden=true;status.textContent="";
      }catch(e){empty(e.message,true)}
    }
    form.addEventListener("input",update);
    form.addEventListener("change",update);
    form.addEventListener("submit",e=>{e.preventDefault();update()});
    form.addEventListener("reset",()=>setTimeout(()=>{details.open=false;update()},0));
    renderAdmin();update();
    return {
      sync(visible){renderAdmin();if(visible){update();void refresh()}},
      showSettings(){renderAdmin();if(isAdmin())void refresh()},
      refresh
    };
  }
  return {create};
})(engine);
})(typeof window==="undefined"?null:window);
