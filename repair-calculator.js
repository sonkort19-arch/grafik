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
  if(typeof document!=="undefined"&&root)root.MARepairCalculator=(function priceUI(engine){
  "use strict";
  function create(){
    const root=document.getElementById("repairCalculatorPage"),form=document.getElementById("repairForm");
    if(!root||!form)return null;
    const get=id=>document.getElementById(id);
    const service=get("repairService"),quality=get("repairQuality"),parts=get("repairParts"),out=get("repairResult"),error=get("repairStatus");
    const fields=[get("repairPhone"),get("repairSalary"),parts,get("repairMarket")];
    const format=new Intl.NumberFormat("ru-RU",{maximumFractionDigits:0});
    const money=n=>format.format(n)+" ₽";
    const text=(id,value)=>{get(id).textContent=value};
    const toggle=()=>{
      const meta=engine.services[service.value];
      const show=!!meta?.parts;
      get("repairPartsField").hidden=!show;
      get("repairQualityField").hidden=!show;
      parts.required=show;parts.disabled=!show;quality.disabled=!show;
    };
    for(const [key,meta] of Object.entries(engine.services))service.add(new Option(meta.label,key));
    const clear=()=>{out.hidden=true;error.textContent=""};
    const update=()=>{
      clear();
      try{
        const r=engine.calculate({phone:fields[0].valueAsNumber,salary:fields[1].valueAsNumber,
          parts:parts.disabled?0:parts.valueAsNumber,service:service.value,quality:quality.value,
          market:fields[3].value.trim()===""?null:fields[3].valueAsNumber});
        text("repairTotal",money(r.total));
        text("repairBreakdown","Запчасть: "+money(r.parts)+" · Работа и наценка: "+money(r.markup));
        text("repairRatio",format.format(r.ratio)+"% от стоимости исправного телефона");
        text("repairMarketNote",r.marketNote);
        text("repairModelResult",get("repairModel").value.trim()||engine.services[service.value].label);
        out.hidden=false;
      }catch(e){error.textContent=e.message}
    };
    service.addEventListener("change",()=>{toggle();clear()});
    form.addEventListener("input",clear);
    form.addEventListener("submit",e=>{e.preventDefault();update()});
    form.addEventListener("reset",()=>{setTimeout(()=>{toggle();clear()},0)});
    toggle();
    return {sync(visible){if(visible)toggle()}};
  }
  return {create};
})(engine);
})(typeof window==="undefined"?null:window);
