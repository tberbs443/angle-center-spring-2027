(() => {
'use strict';
const key='angle-spring-calendar-v1';
const names=[
  ['activation1','👥','In-person activation 1','Campus in-person activation #1.','2027-01-29'],
  ['info1','💬','Spark Tank info session 1','First Spark Tank info session.','2027-02-02'],
  ['pop2','🛍️','February pop-up','Monthly student-vendor pop-up.','2027-02-10'],
  ['activation2','👥','In-person activation 2','Campus in-person activation #2.','2027-02-12'],
  ['staatus-flower','🌸','STAATUS flower booth','11 a.m.–1 p.m.','2027-02-14'],
  ['info2','💬','Spark Tank info session 2','Second Spark Tank info session.','2027-02-16'],
  ['100','🎤','100 for 100','Students pitch in 100 seconds; Investment Club judging, Gullies.','2027-02-18'],
  ['info3','💬','Spark Tank info session 3','Third Spark Tank info session.','2027-03-02'],
  ['whop','🚀','Whop Wapathon','Build-a-company-from-scratch sprint with Whop.','2027-03-03'],
  ['spark-deadline','📋','Deadline: Sign-up form for Spark Tank','Final day to submit the Spark Tank interest form.','2027-03-04'],
  ['pop3','🛍️','March pop-up','Monthly student-vendor pop-up.','2027-03-10'],
  ['video','📋','Video pitches due','10-minute Spark Tank video pitches due.','2027-03-11'],
  ['activations','👥','Street activations','Interactive street activation with Endicott students.','2027-03-26'],
  ['speaker','🎤','Spring speaker','John Hill suggested; availability to confirm.','2027-03-30'],
  ['activation3','👥','In-person activation 3','Campus in-person activation #3.','2027-04-01'],
  ['pop4','🛍️','April pop-up','Monthly student-vendor pop-up.','2027-04-07'],
  ['final-pitch','📋','Final live presentation pitch due','Finalists submit live presentation pitch decks.','2027-04-08'],
  ['rehearsal','💬','Spark Tank rehearsal','Dress rehearsal with finalists.','2027-04-13'],
  ['spark','🦈','Spark Tank: Into the Deep','Live final event in the Cleary (850 capacity).','2027-04-14'],
  ['cab','🛍️','CAB pop-up','Post-Spark Tank pop-up with CAB before graduation.','2027-05-05'],
  ['activation4','👥','In-person activation 4','Campus in-person activation #4.','2027-05-06'],
  ['ai','🤖','AI Community Day','Late March; local businesses, Center for Belonging.',''],
  ['club','👥','Club business kickoff','Plan with Quinn.',''],
  ['coach','💬','Finalist coaching','Confirm with Marc and Katie.','']
];
let events=names.map(([id,icon,title,notes,date])=>({id,icon,title,notes,date:date||''})),selected=null,editing=null;
const $=id=>document.getElementById(id),validDate=d=>d===''||(/^2027-0[1-5]-\d{2}$/.test(d)&&new Date(d+'T12:00:00').toISOString().slice(0,10)===d);
function validate(data){if(!Array.isArray(data)||data.length>300)throw Error('Invalid plan');const ids=new Set();return data.map(e=>{if(!e||typeof e.id!=='string'||ids.has(e.id)||typeof e.title!=='string'||!e.title.trim()||e.title.length>100||typeof e.icon!=='string'||e.icon.length>16||typeof e.notes!=='string'||e.notes.length>1000||typeof e.date!=='string'||!validDate(e.date))throw Error('Invalid event');ids.add(e.id);return {id:e.id,title:e.title,icon:e.icon,notes:e.notes,date:e.date};});}
try{const saved=localStorage.getItem(key);if(saved)events=validate(JSON.parse(saved));}catch(e){$('save-status').textContent='Could not load saved plan. Export changes as a backup.';}
// Add new program ideas once for existing browsers, preserving edits and deletions afterward.
try { if (!localStorage.getItem('angle-wall-cal-v1')) { const byId=new Map(events.map(e=>[e.id,e])); names.forEach(([id,icon,title,notes,date])=>{ const cur=byId.get(id); if(!cur){events.push({id,icon,title,notes,date:date||''});}else{cur.title=title;if(date)cur.date=date;if(notes)cur.notes=notes;} }); localStorage.setItem(key,JSON.stringify(events));localStorage.setItem('angle-wall-cal-v1','1'); } } catch(e) {}
function save(){window.dispatchEvent(new Event("calendar-edited"));try{localStorage.setItem(key,JSON.stringify(events));if(!window.calendarSharedActive)$('save-status').textContent='Saved in this browser only. Export to share with Marc or move devices.';}catch(e){$('save-status').textContent='Browser storage unavailable. Export to keep your changes.';}}
function move(id,date){const e=events.find(e=>e.id===id);if(!e)return;e.date=date;selected=null;save();render();}
function dropTarget(el,date){el.addEventListener('dragover',e=>{e.preventDefault();el.classList.add('over');});el.addEventListener('dragleave',()=>el.classList.remove('over'));el.addEventListener('drop',e=>{e.preventDefault();el.classList.remove('over');move(e.dataTransfer.getData('text/plain'),date);});}
function chip(e,compact){const b=document.createElement('button');b.type='button';b.className='event'+(selected===e.id?' selected':'');b.draggable=true;if(compact){b.textContent=e.icon;}else{const icon=document.createElement('span');icon.className='event-icon';icon.textContent=e.icon;const label=document.createElement('span');label.className='event-label';label.textContent=e.title;const hint=document.createElement('small');hint.textContent='Date to confirm';label.append(hint);b.append(icon,label);}b.title=e.title+(e.notes?' — '+e.notes:'');b.setAttribute('aria-label',e.title+(e.date?' on '+e.date:', pending')+'. Select to move; select again to edit.');b.addEventListener('dragstart',ev=>ev.dataTransfer.setData('text/plain',e.id));b.addEventListener('click',ev=>{ev.stopPropagation();if(selected===e.id){openEditor(e);return;}selected=e.id;render();});return b;}
function render(){$('scheduled-count').textContent=events.filter(e=>e.date).length+' scheduled · '+events.filter(e=>!e.date).length+' pending';$('pending').replaceChildren();$('months').replaceChildren();$('pending-count').textContent=events.filter(e=>!e.date).length;events.filter(e=>!e.date).forEach(e=>$('pending').append(chip(e,false)));for(let m=0;m<5;m++){const section=document.createElement('section');section.className='month';const h=document.createElement('h2');h.textContent=['January','February','March','April','May'][m];section.append(h);const weekdays=document.createElement('div');weekdays.className='weekdays';['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(n=>{const s=document.createElement('span');s.textContent=n;weekdays.append(s);});section.append(weekdays);const days=document.createElement('div');days.className='days';const offset=new Date(2027,m,1).getDay(),count=new Date(2027,m+1,0).getDate();for(let i=0;i<42;i++){const cell=document.createElement('div');cell.className='day';const d=i-offset+1;if(d<1||d>count){cell.classList.add('blank');}else{const date=`2027-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;if(i%7===0||i%7===6)cell.classList.add('weekend');cell.tabIndex=0;cell.setAttribute('aria-label',date);const n=document.createElement('span');n.className='day-number';n.textContent=d;cell.append(n);events.filter(e=>e.date===date).forEach(e=>cell.append(chip(e,true)));dropTarget(cell,date);const choose=()=>{if(selected)move(selected,date);};cell.addEventListener('click',choose);cell.addEventListener('keydown',e=>{if(e.target===cell&&(e.key==='Enter'||e.key===' ')){e.preventDefault();choose();}});}days.append(cell);}section.append(days);$('months').append(section);}}
dropTarget($('pending'),'');$('pending').addEventListener('click',e=>{if(e.target===$('pending')&&selected)move(selected,'');});
function openEditor(e){editing=e.id;$('event-name').value=e.title;$('event-icon').value=e.icon;$('event-date').value=e.date;$('event-notes').value=e.notes;$('delete').hidden=!events.some(x=>x.id===editing);$('editor').showModal();}
$('add').onclick=()=>openEditor({id:crypto.randomUUID(),title:'',icon:'📋',date:'',notes:''});$('cancel').onclick=()=>$('editor').close();$('event-form').onsubmit=e=>{e.preventDefault();const date=$('event-date').value;if(!validDate(date))return;const entry={id:editing,title:$('event-name').value.trim(),icon:$('event-icon').value,date,notes:$('event-notes').value};if(!entry.title)return;const i=events.findIndex(e=>e.id===editing);if(i<0)events.push(entry);else events[i]=entry;selected=null;save();render();$('editor').close();};$('delete').onclick=()=>{if(confirm('Delete this event from your plan?')){events=events.filter(e=>e.id!==editing);selected=null;save();render();$('editor').close();}};
$('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(events,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='angle-spring-2027.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};$('import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>1000000)throw Error();const next=validate(JSON.parse(await file.text()));if(confirm('Replace this browser’s plan with the imported plan?')){events=next;selected=null;save();render();}}catch(e){alert('Could not import this plan. Choose a valid exported calendar JSON file.');}finally{$('import').value='';}};render();
window.calendarPlan={get:()=>structuredClone(events),validate,replace:(data)=>{events=validate(data);selected=null;render();}};
})();
