let promptEvent=null;
const button=document.getElementById('frontInstall'), install=document.getElementById('installPrompt'), dialog=document.getElementById('installGame');
const stand=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;install.hidden=false;});
window.addEventListener('appinstalled',()=>{promptEvent=null;install.hidden=true;button.hidden=true;});
if(stand())button.hidden=true;
button.onclick=()=>dialog.showModal();
install.onclick=async()=>{
 if(!promptEvent)return;
 const e=promptEvent;promptEvent=null;install.hidden=true;
 await e.prompt();
 if((await e.userChoice)?.outcome==='accepted')dialog.close();
};
if('serviceWorker' in navigator&&window.isSecureContext){
 // Keep first paint and early chapter clicks ahead of optional offline downloads.
 const register=()=>navigator.serviceWorker.register('./sw.js').catch(()=>{});
 const afterLoad=()=>setTimeout(()=>{
  if(typeof requestIdleCallback==='function')requestIdleCallback(register,{timeout:4000});
  else register();
 },2000);
 if(document.readyState==='complete')afterLoad();
 else window.addEventListener('load',afterLoad,{once:true});
}
