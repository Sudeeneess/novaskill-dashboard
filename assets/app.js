(function () {
  "use strict";
  const model = window.NovaModel;
  const $ = id => document.getElementById(id);
  const number = (value, precision = 1) => new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 0, maximumFractionDigits: precision
  }).format(value);
  const setText = (id, value) => { $(id).textContent = String(value); };
  // The number and its small unit are separate nodes to preserve typography.
  const setMetric = (id, value) => { $(id).firstChild.textContent = String(value); };
  const buttonGroups = Object.fromEntries(
    ["month","lead","schedule","scenario"].map(key=>[key,[...document.querySelectorAll("[data-"+key+"]")]])
  );
  const state = {month:"august",lead:"hot",schedule:5,scenario:"base",managers:7};
  const scenarios = {base:"Обычный день",launch:"Средний запуск",peak:"Максимальный пик"};
  const labels = {deficit:"Дефицит",balance:"Баланс",reserve:"Резерв"};
  const sliders = [$("managers"),$("detail-managers")];
  const detailTriggers = [$("staff-details"),$("contractor-details")];
  let detailOpener = null;

  function pressed(group,value) {
    buttonGroups[group].forEach(button=>button.setAttribute("aria-pressed",String(button.dataset[group]===String(value))));
  }
  function scrollTo(element) {
    element.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  }
  function renderMonth() {
    const data=model.SOURCE.months[state.month];
    pressed("month",state.month);
    setText("warm-count",number(data.warm));
    setText("hot-count",number(data.hot));
    setText("lead-ratio","Соотношение тёплых контактов и горячих заявок — "+number(data.warm/data.hot)+" : 1");
    ["warm","hot"].forEach(type=>{
      const growth=model.growth(state.month,type);
      setText(type+"-change",state.month==="june"?"Базовый период":"+"+number(growth)+"% к июню");
    });
    document.querySelectorAll("[data-chart]").forEach(row=>row.classList.toggle("chart-active",row.dataset.chart===state.month));
  }
  function renderFunnel() {
    const data=model.SOURCE.funnel[state.lead];
    const warm=state.lead==="warm";
    pressed("lead",state.lead);
    setText("funnel-conversion",data.paid+"%");
    setText("funnel-relative",warm?"На 36 п.п. ниже горячих":"В "+number(model.SOURCE.funnel.hot.paid/model.SOURCE.funnel.warm.paid)+" раза выше тёплых");
    setText("funnel-input-label",warm?"Входящие контакты":"Входящие заявки");
    ["dialog","order","paid"].forEach(stage=>{
      setText("funnel-"+stage,data[stage]);
      $("bar-"+stage).style.width=data[stage]+"%";
    });
  }
  function renderStaff() {
    const r=model.calculate(state);
    pressed("schedule",state.schedule);
    pressed("scenario",state.scenario);
    const progress=(state.managers-1)/29*100+"%";
    sliders.forEach(slider=>{
      slider.value=String(state.managers);
      slider.style.setProperty("--progress",progress);
    });
    $("manager-count").style.left=progress;
    setText("manager-count",state.managers);
    setText("detail-manager-count",state.managers);
    setText("compact-scenario",scenarios[state.scenario]);
    setMetric("per-person",number(r.perPerson,2));
    setText("base-staff",r.baseStaff);
    setText("reserve-staff",r.reserveStaff);
    $("capacity-box").className="capacity-box "+r.status;
    setText("capacity-status",labels[r.status]);
    setText("capacity-compact",number(r.capacity)+" из "+number(r.required)+" ч");
    setText("minimum-shift","Минимум "+r.minimum+" в смене");
    setMetric("required-hours",number(r.required));
    setMetric("capacity-hours",number(r.capacity));
    setMetric("detail-per-person",number(r.perPerson,2));
    const differenceSign=r.difference<0?"−":r.difference>0?"+":"";
    setMetric("capacity-difference",differenceSign+number(Math.abs(r.difference)));
    $("detail-status-box").className="detail-status "+r.status;
    setText("detail-status",labels[r.status]);
    setText("detail-base-staff",r.baseStaff);
    setText("detail-extra-staff",r.extraStaff);
    setText("detail-reserve-staff",r.reserveStaff);
    setText("staff-equation",state.managers+" × 7 дней ÷ "+state.schedule+" смен, округление вверх → "+r.baseStaff+" чел.");
    const difference=r.difference<0?"Не хватает "+number(-r.difference)+" ч/день.":"Запас "+number(r.difference)+" ч/день.";
    if(state.scenario==="base") {
      setText("scenario-note",difference+" Резерв 20% — плановое допущение.");
    } else {
      const flow=state.scenario==="launch"?model.SOURCE.launchContacts:model.SOURCE.maxContacts;
      setText("scenario-note","48 × "+flow+" / 176 ≈ "+number(r.required)+" ч/день. "+difference+" Расчёт штата — для постоянной такой нагрузки; на двухдневном пике используем временное усиление.");
    }
    document.querySelectorAll("[data-scenario-row]").forEach(row=>row.classList.toggle("selected",row.dataset.scenarioRow===state.scenario));
  }
  function openDetails(opener,destination) {
    detailOpener=opener;
    $("analysis-detail").hidden=false;
    detailTriggers.forEach(button=>button.setAttribute("aria-expanded","true"));
    scrollTo($(destination));
    // Keep a useful focus target for keyboard and assistive-technology users.
    $(destination).setAttribute("tabindex","-1");
    $(destination).focus({preventScroll:true});
  }
  function closeDetails() {
    $("analysis-detail").hidden=true;
    detailTriggers.forEach(button=>button.setAttribute("aria-expanded","false"));
    if(detailOpener)detailOpener.focus();
    detailOpener=null;
  }
  function setRecommendation(open,fromHero=false) {
    $("recommendation-body").hidden=!open;
    $("recommendation-toggle").setAttribute("aria-expanded",String(open));
    $("hero-recommendation").setAttribute("aria-expanded",String(open));
    if(open&&fromHero){
      scrollTo($("recommendation"));
      $("recommendation-toggle").focus({preventScroll:true});
    }
  }

  buttonGroups.month.forEach(button=>button.addEventListener("click",()=>{state.month=button.dataset.month;renderMonth();}));
  buttonGroups.lead.forEach(button=>button.addEventListener("click",()=>{state.lead=button.dataset.lead;renderFunnel();}));
  buttonGroups.schedule.forEach(button=>button.addEventListener("click",()=>{state.schedule=Number(button.dataset.schedule);renderStaff();}));
  buttonGroups.scenario.forEach(button=>button.addEventListener("click",()=>{state.scenario=button.dataset.scenario;renderStaff();}));
  sliders.forEach(slider=>slider.addEventListener("input",event=>{state.managers=Number(event.target.value);renderStaff();}));
  $("staff-details").addEventListener("click",()=>openDetails($("staff-details"),"detail-heading"));
  $("contractor-details").addEventListener("click",()=>openDetails($("contractor-details"),"contractor-detail-heading"));
  $("close-details").addEventListener("click",closeDetails);
  $("hero-recommendation").addEventListener("click",()=>setRecommendation(true,true));
  $("recommendation-toggle").addEventListener("click",()=>setRecommendation($("recommendation-body").hidden));
  renderMonth();renderFunnel();renderStaff();
})();
