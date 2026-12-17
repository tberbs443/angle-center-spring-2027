/* Supabase stores one shared semester plan. Public keys are safe; RLS limits access to members. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
if(!window.supabase||!window.calendarPlan||!window.calendarConfig){$('save-status').textContent='Shared storage unavailable. Your browser plan still works; export a backup.';return;}
const db=window.supabase.createClient(window.calendarConfig.url,window.calendarConfig.key);
let session=null,revision=null,dirty=false,saving=false,blocked=false,ready=false,timer=null,loading=false,editVersion=0;
const status=text=>$('save-status').textContent=text;
const snapshotKey='angle-shared-unsaved-v1';
function backup(){try{localStorage.setItem(snapshotKey,JSON.stringify(window.calendarPlan.get()));}catch(e){}}
function controls(){
 $('restore-draft').hidden=!session;$('shared-login').hidden=!!session;$('shared-logout').hidden=!session;$('shared-refresh').hidden=!session;
}
async function load(ask=false){
 if(!session||saving||loading)return;
 if(dirty&&ask&&!confirm('Reload the shared plan? Your unsaved version stays in this browser’s backup and can be exported first.'))return;
 if(dirty&&!ask)return;
 loading=true;const startVersion=editVersion, userId=session.user.id;
 try{
  const {data,error}=await db.from('calendar_plan').select('events,revision').eq('id','spring-2027').single();
  if(error)throw error;
  if(session?.user.id!==userId)return;
  if(editVersion!==startVersion){status("Local edits arrived while refreshing. Export your version before refreshing again.");return;}
  let events=window.calendarPlan.validate(data.events);
  let syncedWall=false;
  try{if(!localStorage.getItem('angle-wall-cal-shared-v1')&&window.calendarPlan.mergeWallCalendar){events=window.calendarPlan.mergeWallCalendar(events);localStorage.setItem('angle-wall-cal-shared-v1','1');syncedWall=true;}}catch(e){}
  // Preserve the pre-login browser plan before loading shared state.
  if(!ready){try{localStorage.setItem('angle-before-shared-v1',JSON.stringify(window.calendarPlan.get()));}catch(e){}}
  window.calendarPlan.replace(events);revision=data.revision;dirty=syncedWall;blocked=false;ready=true;
  window.calendarSharedActive=true;
  if(syncedWall)setTimeout(persist,100);
  status('Shared plan · signed in as '+session.user.email+' · changes save for both of you.');
 }catch(e){ready=false;status('Could not load the shared plan. Check your connection and approved email, then Refresh. Browser edits are kept locally.');}
 finally{loading=false;}
}
async function persist(){
 if(!session||!ready||!dirty||saving||blocked)return;
 saving=true;dirty=false;
 const draft=window.calendarPlan.get(),expected=revision;
 status('Saving shared plan…');
 try{
  const {data,error}=await db.from('calendar_plan').update({events:draft}).eq('id','spring-2027').eq('revision',expected).select('revision');
  if(error)throw error;
  if(!data||data.length!==1){dirty=true;blocked=true;status('Someone else updated the plan. Export your version, then Refresh before editing again.');return;}
  revision=data[0].revision;
  if(!dirty){try{localStorage.removeItem(snapshotKey);}catch(e){}status('Saved to shared plan · '+session.user.email);}
 }catch(e){dirty=true;blocked=true;backup();status('Shared save failed. Your changes are backed up in this browser. Export them, then Refresh to reconnect.');}
 finally{saving=false;if(dirty&&!blocked)persist();}
}
window.addEventListener('calendar-edited',()=>{
 editVersion++;if(!session)return;
 dirty=true;backup();
 if(!ready){status('Shared plan is not loaded. Changes are browser-only. Export them before refreshing.');return;}
 clearTimeout(timer);timer=setTimeout(persist,300);
});
$('shared-refresh').onclick=()=>load(true);
$('restore-draft').onclick=()=>{
 if(!ready||saving){status('Load the shared plan before restoring a browser draft.');return;}
 try{
  const text=localStorage.getItem(snapshotKey)||localStorage.getItem('angle-before-shared-v1');
  if(!text){status('No browser draft is available.');return;}
  const draft=window.calendarPlan.validate(JSON.parse(text));
  if(confirm('Use your saved browser draft as the shared plan? This replaces the currently loaded plan for both of you.')){
   window.calendarPlan.replace(draft);blocked=false;window.dispatchEvent(new Event('calendar-edited'));
  }
 }catch(e){status('Could not restore the browser draft. Import an exported plan instead.');}
};
$('shared-login').onclick=()=>$('login-dialog').showModal();
$('login-cancel').onclick=()=>$('login-dialog').close();
$('login-form').onsubmit=async e=>{
 e.preventDefault();$('login-send').disabled=true;
 try{
  const {error}=await db.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});
  if(error)throw error;
  $('login-password').value='';$('login-status').textContent='';$('login-dialog').close();
 }catch(e){$('login-status').textContent='Could not sign in. Check your email and calendar password, then try again.';}
 finally{$('login-send').disabled=false;}
};
$('shared-logout').onclick=async()=>{
 if((dirty||saving)&&!confirm('There are unsaved changes. Export them before signing out. Sign out anyway?'))return;
 const {error}=await db.auth.signOut();if(error){status('Could not sign out. Try again.');return;}
 session=null;ready=false;revision=null;dirty=false;blocked=false;window.calendarSharedActive=false;controls();
 status('Signed out · edits now save only in this browser.');
};
db.auth.onAuthStateChange((event,next)=>{
 const changed=session?.user.id!==next?.user.id;session=next;controls();
 if(event==='SIGNED_OUT'){ready=false;revision=null;window.calendarSharedActive=false;status('Signed out · browser plan only.');}
 else if(next&&(changed||!ready))setTimeout(()=>load(),0);
});
setInterval(()=>{if(session&&ready&&!dirty&&!saving&&!document.querySelector('dialog[open]'))load();},20000);
status('Browser plan · sign in to load and edit the shared calendar.');
})();
