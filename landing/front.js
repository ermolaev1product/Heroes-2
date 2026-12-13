const $=s=>document.querySelector(s);
const modes=$('#friend-dialog');
$('#friend-open').addEventListener('click',e=>{
 if(!modes.showModal||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 e.preventDefault();modes.showModal();
});
