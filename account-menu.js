/* Shared account menu. Authentication remains in app.js and irma.js. */
(function(){
  "use strict";
  const menu=document.getElementById("accountMenu");
  if(!menu)return;
  const trigger=menu.querySelector("summary");
  document.addEventListener("click",event=>{
    if(!menu.open)return;
    const target=event.target;
    if(!menu.contains(target)||target.closest?.(".ma-account-action"))menu.open=false;
  });
  document.addEventListener("keydown",event=>{
    if(event.key!=="Escape"||!menu.open)return;
    menu.open=false;
    trigger.focus();
    event.preventDefault();
  });
})();
