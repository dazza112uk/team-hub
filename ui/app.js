'use strict';

const $ = s => document.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const attrs = (key,value) => value ? ' '+key : '';
const staging = typeof netlifyStaging !== 'undefined' && netlifyStaging;
const demo = !staging && location.pathname==='/demo';
const brandNames = ['The Coalesce Group','Home Lead Gen','The B2B Telemarketing Company','Outsourcd'];
const categories = ['Employment','Policy','Training','Review','Other'];
const timeOffTypes = {annual:'Annual leave',medical:'Medical appointment',unpaid:'Unpaid leave'};
const roles = {admin:'HR administrator',manager:'Line manager',staff:'Staff'};
const weekdays = [[1,'Mon'],[2,'Tue'],[3,'Wed'],[4,'Thu'],[5,'Fri'],[6,'Sat'],[0,'Sun']];
const paths = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  people:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
  leave:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-12 5 2 2 4-4"/>',
  sickness:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2m-3 4v6m-3-3h6"/>',
  meetings:'<path d="M21 12a4 4 0 0 1-4 4H8l-5 4V6a3 3 0 0 1 3-3h11a4 4 0 0 1 4 4Z"/><path d="M8 8h8m-8 4h5"/>',
  documents:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h8"/>',
  settings:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
  shield:'<path d="M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>', left:'<path d="m15 18-6-6 6-6"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>', menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  upload:'<path d="M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4"/>',
  download:'<path d="M12 4v12m-4-4 4 4 4-4M4 18v2h16v-2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'
};
const icon = name => '<svg class="svg" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
const tile = (which,tone='') => '<span class="tile-icon '+tone+'">'+icon(which)+'</span>';
const labels = {overview:'Overview',profile:'My Profile',people:'People',timesheets:'Timesheets',leave:'Time Off',sickness:'Sickness',meetings:'One-to-Ones',documents:'Documents',settings:'Settings'};
const minorTitleWords = new Set(['a','an','and','as','at','but','by','for','in','of','on','or','the','to','via','with']);
function titleCase(text) {
  return text.replace(/[a-z]+/gi,(word,index)=>minorTitleWords.has(word.toLowerCase()) &&
    index>0 && /[a-z]/i.test(text.slice(index+word.length)) ? word.toLowerCase() : word[0].toUpperCase()+word.slice(1));
}
const dateFmt = day => day ? new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day)) : '—';
const fmtRange = (start,end) => start===end ? dateFmt(start) : dateFmt(start)+' to '+dateFmt(end);
const ukDate = iso => iso.split('-').reverse().join('/');
const ukRange = (start,end) => start===end ? ukDate(start) : ukDate(start)+' to '+ukDate(end);
function leaveIso(value) {
  const found = /^(\d{2})\/(\d{2})\/(20\d{2})$/.exec(value.trim());
  if (!found) return null;
  const iso = found[3]+'-'+found[2]+'-'+found[1];
  const parsed = new Date(iso);
  return !isNaN(parsed) && parsed.toISOString().slice(0,10)===iso ? iso : null;
}

const initials = name => name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
const unit = (amount,measure='days') => {
  const value = new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}).format(amount);
  return value+' '+(amount===1?(measure==='hours'?'hour':'day'):(measure==='hours'?'hours':'days'));
};
const requestType = row => timeOffTypes[row.request_type || 'annual'];
const minuteTime = minutes => String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
function calendarPortion(row) {
  if (row.portion==='timed') return minuteTime(row.start_minute)+' to '+minuteTime(row.end_minute);
  if (row.portion==='full') return 'Full day';
  return row.portion.toUpperCase()+' half day';
}
function requestDuration(row) {
  if (row.annual_hours!=null) return unit(row.annual_hours,'hours')+(row.portion==='full'?'':' · '+calendarPortion(row));
  return row.portion==='full'?unit(row.days):calendarPortion(row);
}

const prettyMonth = n => new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,n-1,1)));
const atLondon = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(new Date());
const currentHref = () => location.pathname+(location.hash||'');
let state, sampleWorkspace, sampleActor, loadError, loadStatus = 0, page = 'overview', selectedYear, calendarDate, filters = {};
let leaveTab = 'requests', toastTimer;
const admin = () => state.actor.role==='admin';
const manager = () => state.actor.role!=='staff';
const canManage = person => admin() || (manager() && person?.manager_id===state.actor.id);
const isMe = item => item.person_id===state.actor.id;
const person = id => state.directory.find(row=>row.id===id);
const ownBalance = () => state.balances.find(row=>row.id===state.actor.id);
const dayCode = (year,month,day) => String(year)+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
const isWorking = (id,date) => (person(id)?.workdays || '12345').includes(String(new Date(date).getUTCDay())) && !state.policy.closedDates.includes(date) && !state.bankHolidays[date];

function button(text,action,{kind='',graphic='',id='',data='',disabled=false}={}) {
  return '<button type="button" class="button '+kind+'" data-action="'+action+'" data-id="'+esc(id)+'" '+data+attrs('disabled',disabled)+'>'+(graphic?icon(graphic):'')+esc(text)+'</button>';
}
function link(text,href,kind='',graphic='') {
  return '<a class="button '+kind+'" href="'+esc(href)+'">'+(graphic?icon(graphic):'')+esc(text)+'</a>';
}
const badge = label => '<span class="status" data-status="'+esc(label.toLowerCase().replaceAll(' ','-'))+'">'+esc(label)+'</span>';
const option = (value,label,selected) => '<option value="'+esc(value)+'"'+attrs('selected',String(value)===String(selected))+'>'+esc(label)+'</option>';
const td = (...values) => '<tr>'+values.map(value=>'<td>'+value+'</td>').join('')+'</tr>';
const table = (head,body) => '<div class="table-wrap"><table><thead><tr>'+head.map(name=>'<th scope="col">'+esc(titleCase(name))+'</th>').join('')+'</tr></thead><tbody>'+body.join('')+'</tbody></table></div>';
const nameCell = (name,secondary) => '<strong>'+esc(name)+'</strong>'+(secondary?'<small>'+esc(secondary)+'</small>':'');
const panel = (title,body,action='',subtitle='') => '<section class="panel"><div class="panel-head"><div><h2>'+esc(titleCase(title))+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+action+'</div>'+body+'</section>';
const empty = (graphic,title,message,action='') => '<div class="empty">'+tile(graphic)+'<h3>'+esc(titleCase(title))+'</h3><p>'+esc(message)+'</p>'+action+'</div>';
const title = (heading,description,action='') => '<div class="page-title"><div><h1>'+esc(titleCase(heading))+'</h1><p>'+esc(description)+'</p></div>'+action+'</div>';
const field = (label,markup,wide=false) => '<label class="field'+(wide?' wide':'')+'"><span>'+esc(label)+'</span>'+markup+'</label>';
const input = (name,value='',type='text',required=false,extra='') => '<input name="'+name+'" type="'+type+'" value="'+esc(value)+'"'+attrs('required',required)+' '+extra+'>';
const dateInput = (name,value,required=true) => input(name,value,'date',required,'min="2000-01-01" max="2099-12-31"');
const textarea = (name,value,maxlength,rows=3) => '<textarea name="'+name+'" rows="'+rows+'" maxlength="'+maxlength+'">'+esc(value)+'</textarea>';
const checkbox = (name,checked,label) => '<label class="check"><input type="checkbox" name="'+name+'" value="true"'+attrs('checked',checked)+'>'+esc(label)+'</label>';
const select = (name,values,value,first=null) => '<select name="'+name+'">'+(first!==null?option('',first,value):'')+values.map(([v,l])=>option(v,l,value)).join('')+'</select>';
function myBalanceDescription() {
  const b=ownBalance();
  return b?.entitlement===null ? 'Allowance to be set' : (b ? unit(b.booked,b.unit)+' booked of '+unit(b.entitlement,b.unit) : 'Leave allowance');
}
function yearLabel(year=state.year) {
  return '01/04/'+year+' to 31/03/'+(year+1);
}
function yearSelect() {
  const years = new Set([state.year,state.currentYear-2,state.currentYear-1,state.currentYear,state.currentYear+1,state.currentYear+2]);
  return '<label class="year-select">Leave year <select id="year">'+[...years].sort((a,b)=>b-a).map(y=>option(y,yearLabel(y),state.year)).join('')+'</select></label>';
}
const photoPath = id => '/api/profile/photo/'+encodeURIComponent(id);
function avatar(profile) {
  return '<span class="avatar" aria-hidden="true">'+esc(initials(profile.name))+
    (profile.photo_key?'<img src="'+esc(photoPath(profile.id)+'?v='+encodeURIComponent(profile.photo_key))+'" alt="">':'')+'</span>';
}
function displayActor() {
  const name = state?.actor.name || 'Team HUB';
  const detail = state?.actor ? roles[state.actor.role] : 'Staff sign-in';
  const contents = avatar(state?.actor || {name})+'<span><strong>'+esc(name)+'</strong><small>'+esc(detail)+'</small></span>';
  return state ? '<a class="profile-link" href="#profile" aria-label="My profile">'+contents+'</a>' : '<div class="profile-link">'+contents+'</div>';
}
function navigation() {
  if (!state) return '';
  const tabs = ['overview','profile', ...(manager()?['people']:[]), 'timesheets','leave','sickness','meetings','documents'];
  const active = page==='profile' && profileId!==state.actor.id ? 'people' : page;
  const navLink = key => '<a class="nav-link" href="#'+key+'" '+(active===key?'aria-current="page"':'')+'>'+icon(key==='timesheets'?'clock':key)+esc(labels[key])+'</a>';
  return '<div class="nav-label">Workspace</div>'+tabs.map(navLink).join('')+
    (admin()?'<div class="nav-label">Administration</div>'+navLink('settings'):'');
}
function metric(label,num,detail,graphic,tone,href) {
  return '<a class="stat" href="#'+href+'"><div class="stat-top">'+tile(graphic,tone)+'<span class="stat-label">'+esc(titleCase(label))+'</span></div><strong class="stat-number">'+esc(num)+'</strong><small>'+esc(detail)+'</small></a>';
}
function shortcut(label,sub,graphic,tone,action) {
  return '<button type="button" class="shortcut" data-action="'+action+'">'+tile(graphic,tone)+
    '<span><strong>'+esc(titleCase(label))+'</strong><small>'+esc(sub)+'</small></span></button>';
}
function overview() {
  const first = state.actor.name.split(' ')[0];
  const b=ownBalance();
  const pending = state.leave.filter(r=>r.status==='Pending' && (manager()?canManage(r):isMe(r)));
  const open = state.sickness.filter(r=>!r.return_date);
  const follow = state.meetings.filter(r=>r.follow_up && r.follow_up>=state.today).sort((a,b)=>a.follow_up.localeCompare(b.follow_up));
  const recent = pending.slice(0,4).map(r=>'<div class="list-row"><div>'+nameCell(r.name,requestType(r)+' · '+ukRange(r.start_date,r.end_date)+' · '+requestDuration(r))+'</div>'+button('Review','leave-view',{kind:'small',id:r.id})+'</div>').join('');
  const shortcuts = [
    ...(manager()?[shortcut('Team leave balances','See remaining annual leave by staff member','leave','','team-allowances')]:[]),
    manager() ? shortcut('Record sickness','Log an absence or return date','sickness','sage','sick-new') : shortcut('My sickness','View your recorded absences','sickness','sage','goto-sickness'),
    manager() ? shortcut('Add a one-to-one','Capture discussion and follow-up actions','meetings','charcoal','meeting-new') : shortcut('My one-to-ones','View shared meeting notes and actions','meetings','charcoal','goto-meetings'),
    manager() ? shortcut('Upload a document','Add to a staff file or shared library','documents','grey-green','doc-new') : shortcut('My documents','Find policies and shared staff files','documents','grey-green','goto-documents')
  ].join('');
  const hour = Number(new Intl.DateTimeFormat('en-GB',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/London'}).format(new Date()));
  const greeting=hour<12?'Good Morning':hour<18?'Good Afternoon':'Good Evening';
  return '<section class="hero"><div class="hero-content"><h1>'+greeting+', '+esc(first)+'</h1><p>Manage leave, sickness, one-to-ones and staff documents.</p>'+overviewTimeClock()+
    '<div class="actions">'+button('Request time off','leave-new',{kind:'secondary',graphic:'plus'})+
    link('View timesheets','#timesheets','secondary','clock')+'</div>'+
    '</div><div class="hero-art" aria-hidden="true"><i></i><i></i></div></section>'+
    '<div class="section-head"><h2>At a Glance</h2>'+yearSelect()+'</div><div class="stat-grid overview-metrics">'+
    metric('My leave remaining',b?.remaining==null?'—':unit(b.remaining,b.unit),myBalanceDescription(),'leave','','leave')+
    metric(manager()?'Time-off approvals':'My pending requests',pending.length,pending.length?'Awaiting a decision':'No pending requests','clock','sage','leave')+
    metric(manager()?'Open sickness':'My open sickness',open.length,open.length?'Return date to confirm':'No open absences','sickness','grey-green','sickness')+
    metric('One-to-one follow-ups',follow.length,follow.length?'Next '+dateFmt(follow[0].follow_up):'No upcoming follow-ups','meetings','charcoal','meetings')+'</div>'+
    '<div class="dashboard-grid overview-panels">'+panel(manager()?'Time-off requests to review':'My pending time off',
      recent?'<div class="panel-body">'+recent+'</div>':'<div class="queue-empty">'+tile('check')+'<p>No Pending Requests</p></div>',
      link('View time off','#leave','small'))+
    panel('Quick actions','<div class="shortcuts">'+shortcuts+'</div>')+'</div>';
}
function filterValue(name) { return filters[name] || ''; }
function staffPairs(onlyManaged=false) {
  return state.directory.filter(p=>(!onlyManaged || p.active) && (!onlyManaged || canManage(p))).map(p=>[p.id,p.name]);
}
function filterPerson(name) {
  if(!manager()) return '';
  const people = ['balance-person','calendar-person'].includes(name)
    ? staffPairs()
    : state.directory.filter(p=>p.id===state.actor.id || canManage(p)).map(p=>[p.id,p.name]);
  return '<label class="year-select">Staff member '+select(name,people,filterValue(name),'All staff')+'</label>';
}
function queueTools(r) {
  const eligible=canManage(r), id=r.id;
  if(r.status==='Pending' && eligible) return button('Approve','leave-approve',{kind:'primary small',id})+button('Decline','leave-decline',{kind:'small',id});
  if((r.status==='Pending' && isMe(r)) || (r.status==='Approved' && eligible)) return button('Cancel booking','leave-cancel',{kind:'danger small',id});
  return '';
}
function leave() {
  const tabs = [['requests','Requests'],['calendar','Calendar'],['balances','Annual Leave Allowances']];
  const tabMarkup = '<div class="tabs" aria-label="Time-off views">'+tabs.map(([key,label])=>'<button type="button" data-action="leave-tab" data-id="'+key+'" aria-pressed="'+(key===leaveTab)+'">'+label+'</button>').join('')+'</div>';
  let detail;
  if (leaveTab==='calendar') detail = calendar();
  else if (leaveTab==='balances') detail = balances();
  else {
    const rows = state.leave.filter(r=>(!filterValue('leave-person') || r.person_id===filterValue('leave-person')) &&
      (!filterValue('leave-status') || r.status===filterValue('leave-status')) &&
      (!filterValue('leave-type') || (r.request_type||'annual')===filterValue('leave-type')));
    const statusFilter = '<label class="year-select">Status '+select('leave-status',['Pending','Approved','Declined','Cancelled'].map(s=>[s,s]),filterValue('leave-status'),'All statuses')+'</label>';
    const typeFilter = '<label class="year-select">Type '+select('leave-type',Object.entries(timeOffTypes),filterValue('leave-type'),'All types')+'</label>';
    detail = '<div class="toolbar inline">'+filterPerson('leave-person')+typeFilter+statusFilter+'</div>'+
      panel('Time-off requests',rows.length?table(['Staff member','Type','Dates','Duration','Status','Actions'],rows.map(r=>td(
        nameCell(r.name,r.decision_name?'Updated by '+r.decision_name:''),esc(requestType(r)),
        esc(ukRange(r.start_date,r.end_date)),esc(requestDuration(r)),badge(r.status),
        '<div class="actions">'+button('View','leave-view',{kind:'small',id:r.id})+queueTools(r)+'</div>'
      ))):empty('leave','No requests to show','Time-off requests and decisions for this leave year will appear here.'));
  }
  return title('Time off','Request annual leave, medical appointments or unpaid leave.',button('Request time off','leave-new',{kind:'primary',graphic:'plus'}))+
    '<div class="toolbar">'+tabMarkup+yearSelect()+'</div>'+detail;
}
function balances() {
  const rows = state.balances.filter(r=>!filterValue('balance-person') || r.id===filterValue('balance-person'));
  const columns = ['Staff member','Opening','Bank holidays','Carry-over','Adjustments','Bookable allowance','Approved','Pending','Remaining'];
  return '<div class="toolbar">'+filterPerson('balance-person')+'</div>'+
    panel('Allowances for '+yearLabel(),table([...columns,...(admin()?['Actions']:[])],rows.map(r=>{
      const p = person(r.id);
      const actions = '<div class="actions">'+button(r.opening_days==null?'Set allowance':'Adjust allowance','allowance-edit',{kind:'small',id:r.id})+
        (r.opening_days==null?'':button('History','allowance-history',{kind:'small',id:r.id}))+'</div>';
      return td(nameCell(p.name,p.brand),esc(annualDays(r.opening_days,r.unit))+(r.basis?.share<1?'<small>Pro rata from '+esc(ukDate(r.basis.start))+'</small>':''),
        bankHolidayYearComplete(state.year)?esc(unit(r.basis?.bank ?? scheduledBankHolidays(p,r.unit),r.unit)):'–',
        r.opening_days==null?'–':esc(unit(r.carry_over,r.unit)),
        r.opening_days==null?'–':esc(signedDays(r.manual,r.unit)),esc(annualDays(r.entitlement,r.unit)),
        esc(unit(r.booked,r.unit)),esc(unit(r.pending,r.unit)),
        r.remaining==null?'–':'<strong>'+esc(unit(r.remaining,r.unit))+'</strong>',...(admin()?[actions]:[]));
    })), '', 'Bank holidays are shown separately from bookable days. Remaining is the bookable allowance minus approved annual leave.');
}
const calendarTypes = {...timeOffTypes,bank:'Bank holiday',pending:'Pending',away:'Time off (private type)'};
const currentMonth = () => Number(state.today.slice(0,4))*12+Number(state.today.slice(5,7))-1;
const monthName = index => prettyMonth(index%12+1)+' '+Math.floor(index/12);

function calendarBookingKey(row) {
  return JSON.stringify([row.person_id,row.start_date,row.end_date,row.portion,row.start_minute ?? null,row.end_minute ?? null]);
}
function calendarBookings() {
  // The request list is already authorised on the server. Bookings visible only
  // for team cover retain the calendar API's limited, reason-free data.
  const visible = state.leave.filter(row=>['Approved','Pending'].includes(row.status));
  const approved = new Set(visible.filter(row=>row.status==='Approved').map(calendarBookingKey));
  return [
    ...visible.map(row=>({...row,kind:row.status==='Pending'?'pending':row.request_type || 'annual'})),
    ...state.calendar.filter(row=>!approved.has(calendarBookingKey(row))).map(row=>({...row,kind:'away'}))
  ].sort((a,b)=>a.name.localeCompare(b.name) || (a.start_minute ?? 0)-(b.start_minute ?? 0));
}
function calendarEntries(stamp, bookings=calendarBookings()) {
  const staff = filterValue('calendar-person');
  const kind = filterValue('calendar-type');
  return bookings.filter(row=>row.start_date<=stamp && row.end_date>=stamp &&
    (!staff || row.person_id===staff) && (!kind || row.kind===kind) && isWorking(row.person_id,stamp));
}
function calendarDay(stamp) {
  const entries = calendarEntries(stamp);
  if (!entries.length) return;
  modal('Time off on '+dateFmt(stamp),details(entries.map(row=>[
    row.name,calendarTypes[row.kind]+' · '+calendarPortion(row)
  ]),true));
}
function calendar() {
  const firstIndex = state.year*12+state.policy.firstMonth-1;
  if (!calendarDate || calendarDate<firstIndex || calendarDate>firstIndex+11) {
    calendarDate = state.year===state.currentYear ? currentMonth() : firstIndex;
  }
  const year = Math.floor(calendarDate/12), month = calendarDate%12+1;
  const offset = (new Date(Date.UTC(year,month-1,1)).getUTCDay()+6)%7;
  const count = new Date(Date.UTC(year,month,0)).getUTCDate();
  const headings = weekdays.map(([,name])=>'<div class="day-label">'+name+'</div>').join('');
  const total = Math.ceil((offset+count)/7)*7;
  const bookings = calendarBookings();
  const keys = Object.entries(calendarTypes).filter(([key])=>key!=='away' || manager());
  const kind = filterValue('calendar-type');
  const cells = Array.from({length:total},(_,i)=>{
    const day = i-offset+1;
    if (day<1 || day>count) return '<div class="day blank" aria-hidden="true"></div>';
    const stamp = dayCode(year,month,day);
    const entries = calendarEntries(stamp,bookings);
    const holiday = !kind || kind==='bank' ? state.bankHolidays[stamp] : null;
    const contents = '<span class="day-number">'+day+'</span>'+
      (holiday?'<span class="event bank" title="'+esc(holiday)+'"><span class="event-name">'+esc(holiday)+'</span></span>':'')+
      entries.map(row=>calendarEvent(row)).join('');
    const css = 'day'+(stamp===state.today?' current':'');
    return entries.length
      ? '<button type="button" class="'+css+' booked-day" data-action="calendar-day" data-id="'+stamp+
        '" aria-label="'+esc([dateFmt(stamp),holiday,...entries.map(calendarEventLabel)].filter(Boolean).join('. '))+'">'+contents+'</button>'
      : '<div class="'+css+'">'+contents+'</div>';
  }).join('');
  const legend = '<ul class="calendar-key" aria-label="Time-off key">'+keys.map(([id,label])=>
    '<li><span class="calendar-swatch event '+id+'" aria-hidden="true"></span>'+esc(label)+'</li>').join('')+'</ul>';
  const months = Array.from({length:12},(_,i)=>[firstIndex+i,monthName(firstIndex+i)]);
  const filters = '<div class="calendar-toolbar">'+
    '<label class="year-select">Month '+select('calendar-month',months,calendarDate)+'</label>'+
    filterPerson('calendar-person')+
    '<label class="year-select">Type '+select('calendar-type',keys,filterValue('calendar-type'),'All types')+'</label></div>';
  const monthTools = '<div class="actions">'+
    '<button type="button" class="icon-btn" aria-label="Previous month" data-action="calendar-prev"'+attrs('disabled',calendarDate===firstIndex)+'>'+icon('left')+'</button>'+
    button('Today','calendar-today',{kind:'small',disabled:calendarDate===currentMonth()})+
    '<button type="button" class="icon-btn" aria-label="Next month" data-action="calendar-next"'+attrs('disabled',calendarDate===firstIndex+11)+'>'+icon('chevron')+'</button></div>';
  return panel(monthName(calendarDate),filters+legend+
    '<div class="calendar-scroll" role="region" tabindex="0" aria-label="Monthly time-off calendar"><div class="calendar">'+headings+cells+'</div></div>',
    monthTools,(manager()?'Team time off':'Your time off')+' · '+state.bankHolidayRegion+
      (year>state.bankHolidayRange[1] || year<state.bankHolidayRange[0]?' · Bank holiday dates unavailable for this month':' bank holidays'));
}
function calendarEventLabel(row) {
  return row.name+', '+calendarTypes[row.kind]+', '+calendarPortion(row);
}
function calendarEvent(row) {
  const halfDay = row.portion==='am' || row.portion==='pm';
  return '<span class="event '+row.kind+'" title="'+esc(calendarEventLabel(row))+'"><span class="event-name">'+esc(row.name)+'</span>'+
    (halfDay?'<span class="event-portion">'+row.portion.toUpperCase()+'</span>':'')+'</span>';
}
function profileDetails(p) {
  return [
    ['Work email',p.email],['Job title',p.title || 'Not set'],['Start date',p.start_date?dateFmt(p.start_date):'Not set'],
    ['Brand',p.brand],['Portal role',roles[p.role]],
    ['Line manager',p.manager_name || 'Not set'],['Working days',weekdays.filter(([day])=>p.workdays.includes(String(day))).map(([,label])=>label).join(', ')]
  ];
}
function leaveDetails(id) {
  const b = state.balances.find(row=>row.id===id);
  return [
    ['Allowance',annualDays(b?.entitlement,b?.unit)],
    ['Calculation',b?.basis?.share<1?'Pro rata from '+ukDate(b.basis.start):null],
    ['Approved',unit(b?.booked || 0,b?.unit)],['Pending',unit(b?.pending || 0,b?.unit)],
    ['Remaining',annualDays(b?.remaining,b?.unit)]
  ];
}
async function getContact(id) {
  if (demo) return sampleContact(id);
  const result = await fetch('/api/profile/contact?person='+encodeURIComponent(id),{cache:'no-store'});
  const payload = await result.json();
  if (!result.ok) throw new Error(payload.error || 'Contact details could not be loaded.');
  return payload;
}
function contactDetails(contact) {
  return details([
    ['Phone number',contact.phone || 'Not set'],
    ['Personal email',contact.personal_email || 'Not set'],
    ['Home address',contact.home_address || 'Not set']
  ]);
}
function emergencyDetails(contact) {
  return details([
    ['Name',contact.emergency_name || 'Not set'],
    ['Relationship',contact.emergency_relationship || 'Not set'],
    ['Phone number',contact.emergency_phone || 'Not set']
  ]);
}
async function loadContactDetails(id, element, section) {
  try {
    const contact = await getContact(id);
    if (!element.isConnected) return;
    const edit = (admin() || id===state.actor.id) ? button('Edit contact details','contact-edit',{id,kind:'small'}) : '';
    element.innerHTML = section==='emergency'
      ? panel('Emergency contact','<div class="panel-body">'+emergencyDetails(contact)+'</div>',edit)
      : panel('Personal contact details','<div class="panel-body">'+contactDetails(contact)+'</div>',edit);
  } catch(error) {
    if (element.isConnected) element.textContent=error.message;
  }
}
async function contactForm(id) {
  modal('Edit contact details','<p class="subtle">Loading contact details…</p>');
  const pending = $('#dialog-form');
  try {
    const contact = await getContact(id);
    if (!pending.isConnected || !$('#dialog').open) return;
    modal('Edit contact details','<div class="fields">'+
      field('Personal phone number',input('phone',contact.phone,'tel',false,'maxlength="40"'))+
      field('Personal email',input('personal_email',contact.personal_email,'email',false,'maxlength="254"'))+
      field('Home address',textarea('home_address',contact.home_address,500),true)+
      '<fieldset class="wide"><legend>Emergency Contact</legend><div class="fields">'+
        field('Full name',input('emergency_name',contact.emergency_name,'text',false,'maxlength="100"'))+
        field('Relationship',input('emergency_relationship',contact.emergency_relationship,'text',false,'maxlength="80"'))+
        field('Phone number',input('emergency_phone',contact.emergency_phone,'tel',false,'maxlength="40"'))+
      '</div></fieldset></div>',
      jsonCommit('/api/profile/contact',form=>({...formData(form),person_id:id}),'Contact details saved'));
  } catch(error) {
    if (pending.isConnected && $('#dialog').open) modal('Contact details unavailable','<p>'+esc(error.message)+'</p>');
  }
}

const profileSections = {
  attendance:'Attendance',employment:'Employment',personal:'Personal',emergency:'Emergency Contact',
  documents:'Documents',meetings:'One-to-Ones'
};
let profileId, profileTab='attendance', profileHistoryKind='';
const profilePath = id => id===state.actor.id ? '#profile' : '#person/'+encodeURIComponent(id);
const canViewPrivateProfile = p => p.id===state.actor.id || canManage(p);
const canViewProfileLateness = p => canViewPrivateProfile(p) || canLogLateness(p);

function profileMetric(label,value,description,graphic,tone) {
  return '<div class="stat"><div class="stat-top">'+tile(graphic,tone)+esc(titleCase(label))+'</div>'+
    '<strong class="stat-number">'+esc(value)+'</strong><small>'+esc(description)+'</small></div>';
}
function profileAttendance(p,late) {
  const b = state.balances.find(row=>row.id===p.id);
  const yearStart = dayCode(state.year,state.policy.firstMonth,1);
  const nextStart = dayCode(state.year+1,state.policy.firstMonth,1);
  const privateView = canViewPrivateProfile(p);
  const requests = privateView ? state.leave.filter(row=>row.person_id===p.id) : [];
  const sick = privateView ? state.sickness.filter(row=>row.person_id===p.id && row.start_date<nextStart &&
    (!row.end_date || row.end_date>=yearStart)) : [];
  const other = requests.filter(row=>row.request_type && row.request_type!=='annual' && ['Approved','Pending'].includes(row.status));
  const first = profileMetric('Annual leave left',annualDays(b?.remaining,b?.unit),
    b?.entitlement==null?'Allowance to be set':unit(b.booked,b.unit)+' booked of '+unit(b.entitlement,b.unit)+
      (b.basis?.share<1?' · Pro rata from '+ukDate(b.basis.start):''),'leave','');
  if (!canViewProfileLateness(p)) {
    return '<div class="dashboard-grid">'+panel('Annual leave for '+yearLabel(),
      '<div class="panel-body">'+details(leaveDetails(p.id))+'</div>')+'</div>';
  }
  const minutes = late?.reduce((sum,row)=>sum+row.minutes_late,0);
  const metrics = '<div class="stat-grid profile-metrics">'+first+
    (privateView ? profileMetric('Sickness',sick.length,'Recorded absences','sickness','sage') : '')+
    profileMetric('Lateness',late?.length ?? '–',late ? minutes+' minutes late' : 'Lateness unavailable','clock','charcoal')+
    (privateView ? profileMetric('Other time off',other.length,'Active medical or unpaid requests','calendar','grey-green') : '')+'</div>';
  const historyTypes = [['annual','Annual leave'],['sickness','Sickness'],['lateness','Lateness'],['other','Other time off']];
  const history = [
    ...requests.map(row=>({
      kind:!row.request_type || row.request_type==='annual'?'annual':'other',day:row.start_date,label:requestType(row),
      dates:fmtRange(row.start_date,row.end_date),description:requestDuration(row),status:row.status,
      action:button('View request','leave-view',{kind:'small',id:row.id})
    })),
    ...sick.map(row=>({
      kind:'sickness',day:row.start_date,label:'Sickness',dates:row.end_date?fmtRange(row.start_date,row.end_date):dateFmt(row.start_date),
      description:row.return_date?'Returned '+dateFmt(row.return_date):'Return date pending',
      status:row.return_date?'Returned':'Open',
      action:row.notes?button('View notes','sick-notes',{kind:'small',id:row.id}):''
    })),
    ...(late || []).map(row=>({
      kind:'lateness',day:row.work_date,label:'Lateness',dates:dateFmt(row.work_date),
      description:minuteTime(row.scheduled_minute)+' scheduled · '+minuteTime(row.arrival_minute)+' arrival · '+row.minutes_late+' min late',
      status:'Recorded'
    }))
  ].filter(row=>!profileHistoryKind || row.kind===profileHistoryKind).sort((a,b)=>b.day.localeCompare(a.day));
  const filter = privateView
    ? '<label class="year-select">Record type '+select('profile-history',historyTypes,profileHistoryKind,'All records')+'</label>' : '';
  return metrics+panel('Attendance history',history.length
    ? table(['Type','Date','Details','Status','Actions'],history.map(row=>td(
      nameCell(row.label,''),esc(row.dates),esc(row.description),badge(row.status),row.action || ''
    )))
    : empty('calendar','No matching attendance records','Records for the selected leave year will appear here.'),filter);
}
async function loadProfileAttendance(p,element) {
  let rows;
  try {
    if (demo) rows = sampleWorkspace.lateness.filter(row=>row.person_id===p.id && sampleLeaveYear(row.work_date)===state.year).sort(sampleDescending('work_date'));
    else {
      const result = await fetch('/api/profile/lateness?person='+encodeURIComponent(p.id)+'&year='+state.year,{cache:'no-store'});
      if (!result.ok) throw new Error('Lateness could not be loaded.');
      rows = await result.json();
    }
  } catch {
    rows = null;
  }
  if (element.isConnected) element.innerHTML=profileAttendance(p,rows);
}
function profileDocuments(p) {
  const rows = state.documents.filter(row=>row.person_id===p.id);
  return panel('Staff documents',rows.length
    ? table(['Document','Category','Uploaded','Actions'],rows.map(row=>td(
      nameCell(row.title,row.filename),esc(row.category),dateFmt(row.uploaded_at),
      demo?button('Download','demo-download',{kind:'small',graphic:'download',id:row.id}):
        link('Download','/api/documents/'+encodeURIComponent(row.id),'small','download')
    )))
    : empty('documents','No staff documents','Documents available to you will appear here.'));
}
function profileMeetings(p) {
  const rows = state.meetings.filter(row=>row.person_id===p.id);
  return panel('One-to-ones',rows.length
    ? table(['Meeting','Date','Follow-up','Actions'],rows.map(row=>td(
      nameCell(row.subject,''),dateFmt(row.meeting_date),dateFmt(row.follow_up),button('View notes','meeting-view',{kind:'small',id:row.id})
    )))
    : empty('meetings','No one-to-ones recorded','Meeting notes available to you will appear here.'));
}
function profile() {
  const p = person(profileId || state.actor.id);
  const own = p.id===state.actor.id;
  const privateView = canViewPrivateProfile(p);
  const tabs = Object.entries(profileSections).filter(([key])=>privateView || ['attendance','employment'].includes(key));
  const editEmployment = admin()?button('Edit employment','person-edit',{id:p.id}):'';
  const logLateness = p.active && canLogLateness(p)
    ? button('Log lateness','profile-lateness',{graphic:'clock',id:p.id}) : '';
  const topActions = (own || canManage(p)) && p.active
    ? button('Request time off','profile-time-off',{kind:'primary',graphic:'plus',id:p.id}) : '';
  const timesheetLink = (own || admin() || (manager() && p.role==='staff'))
    ? button('View timesheets','profile-timesheets',{id:p.id}) : '';
  const sampleLink = own && admin() && !demo && !staging
    ? '<div class="notice sample-notice"><span>See example annual leave and one-to-ones in the sample workspace.</span>'+
      link('View sample profile','/demo#profile','small')+'</div>' : '';
  const photoAction = !p.photo_key && (own || admin())
    ? button('Add Profile Photo','profile-photo',{kind:'small',id:p.id}) : '';
  const loginAction = staging && admin() && !own && p.active
    ? (p.login_linked ? badge('Login Enabled') : button('Enable Login','person-login',{id:p.id})) : '';
  const header = '<div class="profile-summary"><div class="profile-identity">'+avatar(p)+
    '<div><p class="profile-label">'+(own?'My Profile':'Staff Profile')+'</p><h1>'+esc(p.name)+'</h1>'+
    '<p class="profile-role">'+esc([p.title,p.brand].filter(Boolean).join(' · '))+'</p>'+photoAction+'</div></div>'+
    '<div class="actions">'+(!own?link('Back to People','#people'):'')+loginAction+timesheetLink+logLateness+topActions+'</div></div>';
  const nav = '<div class="profile-tabs" aria-label="Profile sections">'+tabs.map(([key,name])=>
    '<button type="button" data-action="profile-tab" data-id="'+key+'" aria-pressed="'+(profileTab===key)+'">'+esc(name)+'</button>'
  ).join('')+'</div>';
  let body;
  switch (profileTab) {
    case 'employment':
      body = panel('Employment details','<div class="panel-body">'+details([...profileDetails(p),['Profile status',p.active?'Active':'Inactive']])+'</div>',editEmployment);
      break;
    case 'personal':
    case 'emergency':
      body = '<div id="profile-contact-section" aria-live="polite"><p class="subtle">Loading contact details…</p></div>';
      break;
    case 'documents':
      body = profileDocuments(p);
      break;
    case 'meetings':
      body = profileMeetings(p);
      break;
    default:
      body = '<div class="toolbar profile-period">'+yearSelect()+'</div>'+
        (canViewProfileLateness(p)?'<div id="profile-attendance" aria-live="polite"><p class="subtle">Loading attendance…</p></div>':profileAttendance(p,null));
  }
  return sampleLink+header+nav+body;
}
function people() {
  const rows=state.directory.filter(p=>!filterValue('people-brand') || p.brand===filterValue('people-brand'));
  return title('People','View staff profiles, reporting lines and remaining annual leave.',
    '<div class="actions">'+button('Team leave balances','team-allowances')+
    (staging && admin()?button('Import BrightHR CSV','people-import'):'')+
    (admin()?button('Add staff member','person-new',{kind:'primary',graphic:'plus'}):'')+'</div>')+
    '<div class="toolbar"><label class="year-select">Brand '+select('people-brand',brandNames.map(s=>[s,s]),filterValue('people-brand'),'All brands')+'</label>'+yearSelect()+'</div>'+
    panel('Staff directory',rows.length?table(['Staff member','Brand','Role','Line manager','Annual leave left','Status','Actions'],rows.map(p=>{
      const balance=state.balances.find(row=>row.id===p.id);
      return td('<div class="person-with-photo">'+avatar(p)+'<div>'+nameCell(p.name,p.title||p.email)+'</div></div>',esc(p.brand),esc(roles[p.role]),esc(p.manager_name||'—'),
        balance?.remaining==null?'Not set':'<strong>'+esc(unit(balance.remaining,balance.unit))+'</strong>',badge(p.active?'Active':'Inactive'),
        '<div class="actions">'+link('View profile',profilePath(p.id),'small')+
        (admin()?button('Edit','person-edit',{kind:'small',id:p.id})+button('Allowance','allowance-edit',{kind:'small',id:p.id}):'')+'</div>');
    })):empty('people','No staff match this brand','Choose another brand to view staff profiles.'));
}
function sickness() {
  const rows=state.sickness.filter(r=>(!filterValue('sickness-person') || r.person_id===filterValue('sickness-person')) &&
    (!filterValue('sickness-status') || (r.return_date?'Returned':'Open')===filterValue('sickness-status')));
  const managed=state.directory.some(p=>p.active && canManage(p));
  return title('Sickness',manager()?'Record sickness absence dates and confirm returns to work.':'View dates and status for your recorded sickness absences.',
    manager()?button('Record sickness','sick-new',{kind:'primary',graphic:'plus',disabled:!managed}):'')+
    '<div class="toolbar inline">'+filterPerson('sickness-person')+
    '<label class="year-select">Status '+select('sickness-status',[['Open','Open'],['Returned','Returned']],filterValue('sickness-status'),'All statuses')+'</label></div>'+
    panel('Sickness records',rows.length?table(['Staff member','First day absent','Last day absent','Return date','Status','Notes','Actions'],rows.map(r=>td(
      esc(r.name),dateFmt(r.start_date),dateFmt(r.end_date),dateFmt(r.return_date),badge(r.return_date?'Returned':'Open'),
      r.notes?button('View notes','sick-notes',{kind:'small',id:r.id}):'–',
      canManage(person(r.person_id))?button('Edit record','sick-edit',{kind:'small',id:r.id}):'—'
    ))):empty('sickness','No sickness records to show','Recorded absences will appear here.'));
}
function meetings() {
  const rows=state.meetings.filter(r=>!filterValue('meeting-person') || r.person_id===filterValue('meeting-person'));
  return title('One-to-ones','Record discussions, agreed actions and follow-up dates.',
    manager()?button('Add a one-to-one','meeting-new',{kind:'primary',graphic:'plus',disabled:!state.directory.some(p=>p.active&&canManage(p))}):'')+
    '<div class="toolbar">'+filterPerson('meeting-person')+'</div>'+
    panel('Meeting records',rows.length?table(['Meeting','Staff member','Date','Follow-up','Visibility','Actions'],rows.map(r=>td(
      nameCell(r.subject,''),esc(r.name),dateFmt(r.meeting_date),dateFmt(r.follow_up),badge(r.shared?'Shared':'Private'),
      '<div class="actions">'+button('View notes','meeting-view',{kind:'small',id:r.id})+
      (canManage(person(r.person_id))?button('Edit','meeting-edit',{kind:'small',id:r.id}):'')+'</div>'
    ))):empty('meetings','No one-to-ones to show',manager()?'Add a one-to-one to record the discussion and next steps.':'Notes shared with you will appear here.'));
}
function documents() {
  const rows=state.documents.filter(r=>(!filterValue('doc-category') || r.category===filterValue('doc-category')) &&
    (!filterValue('doc-owner') || (filterValue('doc-owner')==='mine' ? isMe(r) : !r.person_id)));
  return title('Documents','Find group policies and documents held on staff files.',
    manager()?button('Upload document','doc-new',{kind:'primary',graphic:'upload',disabled:!admin()&&!state.directory.some(p=>p.active&&canManage(p))}):'')+
    '<div class="toolbar inline"><label class="year-select">Category '+select('doc-category',categories.map(s=>[s,s]),filterValue('doc-category'),'All categories')+'</label>'+
    '<label class="year-select">Library '+select('doc-owner',[['mine','My documents'],['group','Group library']],filterValue('doc-owner'),'All documents')+'</label></div>'+
    panel('Document library',rows.length?table(['Document','Category','Filed under','Uploaded','Actions'],rows.map(r=>td(
      nameCell(r.title,r.filename),esc(r.category),esc(r.name||'Group library')+(r.person_id?'<small>'+(r.shared?'Shared with employee':'Managers and HR')+'</small>':''),
      dateFmt(r.uploaded_at),'<div class="actions">'+(demo?button('Download','demo-download',{kind:'small',graphic:'download',id:r.id}):link('Download','/api/documents/'+encodeURIComponent(r.id),'small','download'))+
      ((r.person_id?canManage(person(r.person_id)):admin())?button('Delete','doc-delete',{kind:'small danger',id:r.id}):'')+'</div>'
    ))):empty('documents','No documents to show',manager()?'Upload a file to start your document library.':'Group policies and documents shared with you will appear here.'));
}
function settings() {
  return title('Settings','Manage holiday policy and additional group closures.')+
    panel('Annual leave policy','<form class="policy-form" id="policy-form"><div class="panel-body fields">'+
    '<div class="wide">'+details([
      ['Leave year','1 April to 31 March'],
      ['Bank holiday calendar',state.bankHolidayRegion],
      ['Full-time allowance','20 bookable days plus bank holidays. If fewer than eight fall in the leave year, the full-time preset adds bookable days to reach 28.']
    ])+'</div>'+
    field('Additional group closures',textarea('closedDates',state.policy.closedDates.map(ukDate).join('\n'),3500,6)+
      '<span class="hint">Enter one date per line in DD/MM/YYYY format. Bank holidays are already included. Updates apply to new bookings.</span>',true)+
    '<div class="wide"><button class="button primary" type="submit">Save leave policy</button><p id="policy-error" class="dialog-error" hidden></p></div></div></form>');
}
const duration = (milliseconds) => {
  const minutes = Math.max(0,Math.floor(milliseconds/60000));
  return Math.floor(minutes/60)+'h '+String(minutes%60).padStart(2,'0')+'m';
};
const londonClock = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const londonDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'});
const shiftDay = (day,offset) => new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
const monday = day => shiftDay(day,-((new Date(day).getUTCDay()+6)%7));

function clockTime(stamp,workDate) {
  if (!stamp) return '–';
  const date = new Date(stamp);
  const nextDay = londonDate.format(date);
  return londonClock.format(date)+(nextDay===workDate?'':' · '+dateFmt(nextDay));
}
function breakDuration(shift, kind) {
  return shift.breaks.filter(row=>row.kind===kind && row.ended_at)
    .reduce((total,row)=>total+Date.parse(row.ended_at)-Date.parse(row.started_at),0);
}
function netDuration(shift) {
  return shift.ended_at ? Math.max(0,Date.parse(shift.ended_at)-Date.parse(shift.started_at)-
    breakDuration(shift,'break')-breakDuration(shift,'lunch')) : 0;
}
let timesheetData, timesheetError, timesheetLoading = false, timesheetSaving = false;
let timesheetPerson = '';
let timesheetRequest = 0;
async function loadTimesheets(week=timesheetData?.week) {
  const requestId = ++timesheetRequest;
  timesheetLoading = true;
  timesheetError = null;
  if (page==='timesheets') render();
  try {
    let data;
    if (demo) data = sampleTimesheets(week);
    else {
      const result = await fetch('/api/timesheets'+(week?'?week='+encodeURIComponent(week):''),{cache:'no-store'});
      data = await result.json();
      if (!result.ok) throw new Error(data.error || 'Timesheets could not be loaded.');
    }
    if (requestId===timesheetRequest) timesheetData = data;
  } catch(error) {
    if (requestId===timesheetRequest) timesheetError = error.message;
  } finally {
    if (requestId===timesheetRequest) {
      timesheetLoading = false;
      if (page==='timesheets') render();
    }
  }
}
let overviewShift, overviewClockError, overviewClockRequest = 0;
async function loadOverviewClock() {
  const request = ++overviewClockRequest;
  overviewShift=undefined;
  overviewClockError=null;
  render();
  try {
    let shift;
    if (demo) shift=sampleTimesheets().shifts.find(row=>isMe(row) && !row.ended_at);
    else {
      const result=await fetch('/api/time-clock',{cache:'no-store'});
      const data=await result.json();
      if (!result.ok) throw new Error(data.error || 'The time clock could not be loaded.');
      shift=data.shift;
    }
    if (request===overviewClockRequest) overviewShift=shift || null;
  } catch(error) {
    if (request===overviewClockRequest) overviewClockError=error.message;
  } finally {
    if (request===overviewClockRequest && page==='overview') render();
  }
}
function overviewTimeClock() {
  const body = overviewClockError ? '<p>'+esc(overviewClockError)+'</p>'+button('Retry time clock','clock-retry',{kind:'secondary'})
    : overviewShift===undefined ? '<p role="status">Loading time clock…</p>'
    : clockContents(overviewShift,timesheetSaving,true);
  return '<section class="hero-clock" aria-labelledby="overview-clock-title"><h2 id="overview-clock-title">'+icon('clock')+'My Time Clock</h2>'+body+'</section>';
}
function liveClock() {
  return panel('My time clock',clockContents(timesheetData.shifts.find(row=>isMe(row) && !row.ended_at),
    timesheetSaving || timesheetLoading));
}
function clockContents(shift,disabled,overview=false) {
  const pause = shift?.breaks.find(row=>!row.ended_at);
  const primary = pause
    ? button(pause.kind==='lunch'?'End lunch':'End break','clock-end-break',{kind:'primary',disabled})
    : shift
      ? button('Clock out','clock-out',{kind:'primary',disabled})
      : button('Clock in','clock-in',{kind:'primary',graphic:'clock',disabled});
  const kind = overview?'secondary':'';
  const secondary = shift && !pause
    ? button('Start break','clock-break',{kind,disabled})+button('Start lunch','clock-lunch',{kind,disabled})
    : '';
  const status = pause ? (pause.kind==='lunch'?'On lunch':'On break') : shift?'Clocked in':'Clocked out';
  const context = shift
    ? 'Clocked in at '+clockTime(shift.started_at,shift.work_date)+' on '+dateFmt(shift.work_date)+
      (pause?' · '+(pause.kind==='lunch'?'Lunch':'Break')+' started at '+clockTime(pause.started_at,shift.work_date):'')
    : 'Clock in when you start your shift.';
  if (overview) {
    const clockState = pause?'paused':shift?'active':'idle';
    return '<div class="clock-controls"><span class="clock-pill '+clockState+'" role="status">'+titleCase(status)+'</span>'+
      primary+secondary+'</div><p class="subtle">'+esc(context)+'</p>';
  }
  return '<div class="panel-body clock-row"><div role="status">'+badge(status)+
    '<p class="subtle">'+esc(context)+'</p></div><div class="actions">'+secondary+primary+'</div></div>';
}
function weekTotals(team,shifts) {
  const rows = team.map(p=>{
    const records = shifts.filter(row=>row.person_id===p.id);
    const checkedOut = records.filter(row=>row.ended_at);
    const open = timesheetData.shifts.find(row=>row.person_id===p.id && !row.ended_at);
    const rest = open?.breaks.find(row=>!row.ended_at);
    const status = rest ? (rest.kind==='lunch'?'On lunch':'On break') : open?'Clocked in':p.active?'Clocked out':'Inactive';
    return td(nameCell(p.name,''),badge(status),String(checkedOut.length),
      duration(checkedOut.reduce((sum,row)=>sum+breakDuration(row,'break'),0)),
      duration(checkedOut.reduce((sum,row)=>sum+breakDuration(row,'lunch'),0)),
      '<strong>'+duration(checkedOut.reduce((sum,row)=>sum+netDuration(row),0))+'</strong>',reviewButton(p,records));
  });
  return panel(manager()?'Team totals':'My weekly totals',table(
    ['Staff member','Current status','Completed shifts','Breaks','Lunch','Worked time','Weekly approval'],rows),'',
    'Totals deduct recorded breaks and lunches. Approval opens after the week ends and all corrections are resolved.');
}
const canLogLateness = p => admin() || (manager() && p?.role==='staff');

function latenessPanel() {
  const records = timesheetData.lateness.filter(row=>!timesheetPerson || row.person_id===timesheetPerson);
  const canEdit = manager();
  const activeTargets = canEdit && timesheetData.team.some(p=>p.active && canLogLateness(p));
  const rows = records.map(row=>td(
    nameCell(row.name,dateFmt(row.work_date)),
    esc(minuteTime(row.scheduled_minute)),esc(minuteTime(row.arrival_minute)),
    '<strong>'+row.minutes_late+' min</strong>',
    esc(row.recorded_by),
    ...(canEdit?[canLogLateness(timesheetData.team.find(p=>p.id===row.person_id))
      ? button('Edit','lateness-edit',{kind:'small',id:row.id}) : ''] : [])
  ));
  return panel(canEdit?'Lateness':'My reported lateness',rows.length
    ? table(['Staff member and date','Scheduled start','Actual arrival','Minutes late','Last updated by',...(canEdit?['Actions']:[])],rows)
    : empty('clock','No lateness recorded','Lateness entries for this week will appear here.'),
    activeTargets?button('Log lateness','lateness-new',{kind:'primary',graphic:'plus'}):'',
    canEdit?'Times are shown in UK local time.':'Your manager records lateness. Times are shown in UK local time.');
}
function latenessForm({record,shift,profilePerson}={}) {
  const knownId = record?.person_id || shift?.person_id || profilePerson?.id;
  const team = timesheetData?.team || [];
  const target = profilePerson || team.find(p=>p.id===knownId);
  const targets = team.filter(p=>p.active && canLogLateness(p));
  if (knownId ? !target || !canLogLateness(target) : !targets.length) return;
  const weekDate = timesheetData && timesheetData.week!==timesheetData.currentWeek ? timesheetData.week : state.today;
  const workDate = record?.work_date || shift?.work_date || (profilePerson ? state.today : weekDate);
  const linked = Boolean(shift || record?.shift_id);
  const arrival = record ? minuteTime(record.arrival_minute) : shift ? londonClock.format(new Date(shift.started_at)) : '';
  const scheduled = record ? minuteTime(record.scheduled_minute) : '';
  const selected = targets.some(p=>p.id===timesheetPerson) ? timesheetPerson : targets[0]?.id;
  modal(record?'Edit lateness entry':'Log lateness','<div class="fields">'+
    field('Staff member',knownId?input('staff_display',target.name,'text',false,'readonly'):
      select('person_id',targets.map(p=>[p.id,p.name]),selected),true)+
    field('Work date',input('work_date',workDate,'date',true,
      'min="2000-01-01" max="'+esc(state.today)+'"'+attrs('readonly',linked)),true)+
    field('Scheduled start',input('scheduled_start',scheduled,'time',true))+
    field(linked?'Recorded clock-in':'Actual arrival',input('actual_arrival',arrival,'time',true,attrs('readonly',linked)))+
    (linked?'<p class="hint wide">Actual arrival comes from the shift clock-in.</p>':'')+'</div>',
    async form=>{
      const data=formData(form);
      await send('/api/timesheets/lateness',{...data,id:record?.id,shift_id:shift?.id,person_id:knownId || data.person_id});
      if (profilePerson) {
        profileTab='attendance';
        profileHistoryKind='';
        const year=Number(data.work_date.slice(0,4))-(Number(data.work_date.slice(5,7))<state.policy.firstMonth?1:0);
        return {message:'Lateness saved',year};
      }
      if (timesheetPerson) timesheetPerson=knownId || data.person_id;
      await loadTimesheets(monday(data.work_date));
      return {message:'Lateness saved'};
    });
}

const canReviewTime = person => person && person.id!==state.actor.id &&
  (admin() || (manager() && person.role==='staff'));
const weekRecord = id => timesheetData.reviews.find(row=>row.person_id===id);
const timePerson = id => timesheetData.team.find(row=>row.id===id);
const shiftInSheet = id => timesheetData.shifts.find(row=>row.id===id);
const issueInSheet = id => timesheetData.issues.find(row=>row.id===id);
const localPunchInput = stamp => stamp ? londonDate.format(new Date(stamp))+'T'+londonClock.format(new Date(stamp)) : '';
const actualTime = stamp => stamp ? dateFmt(londonDate.format(new Date(stamp)))+' at '+londonClock.format(new Date(stamp)) : 'Missing';

function reviewButton(person,records) {
  const review = weekRecord(person.id);
  const pending = timesheetData.issues.some(row=>row.person_id===person.id && row.status==='Pending');
  const ready = records.length && records.every(row=>row.ended_at && row.breaks.every(pause=>pause.ended_at));
  const status = review?.approved_at ? badge('Approved')+'<small>By '+esc(review.approver)+'</small>'
    : pending ? badge('Pending')+'<small>Correction request</small>' : badge(ready?'Ready for review':'Incomplete');
  if (!canReviewTime(person)) return status;
  const action = review?.approved_at ? 'Reopen week' : 'Approve week';
  const disabled = !review?.approved_at && (timesheetData.week===timesheetData.currentWeek || !ready || pending);
  return '<div class="stack review-status">'+status+button(action,review?.approved_at?'time-reopen':'time-approve',
    {kind:'small',id:person.id,disabled})+'</div>';
}
function timeIssues(selected) {
  const open = !weekRecord(state.actor.id)?.approved_at;
  const selectedIds = new Set(selected.map(p=>p.id));
  const rows = timesheetData.issues.filter(row=>selectedIds.has(row.person_id));
  return panel('Correction requests',rows.length ? table(['Staff member and date','Request','Status','Review','Actions'],rows.map(row=>{
    const review = row.status==='Pending' && canReviewTime(timePerson(row.person_id));
    return td(nameCell(row.name,dateFmt(row.work_date)),esc(row.reason),badge(row.status),
      row.reviewer ? nameCell(row.reviewer,row.resolution || '') : '–',
      review ? '<div class="actions">'+button('Review request','time-review-issue',{kind:'small',id:row.id})+
        button('Decline','time-decline',{kind:'small',id:row.id})+'</div>' : '');
  })) : empty('clock','No correction requests','Staff can flag missed clock-ins, clock-outs, breaks or entire shifts.'),
  open ? button('Flag a missing shift','time-flag-missing',{kind:'small',graphic:'plus'}) : '');
}
function commitTime(path,body,message,week=timesheetData.week) {
  return async form=>{
    await send(path,body(form));
    return {message,week:typeof week==='function'?week(form):week};
  };
}
function flagTimeIssue(shift) {
  const initial = timesheetData.week===timesheetData.currentWeek ? state.today : timesheetData.week;
  modal(shift?'Flag a correction':'Flag a missing shift','<div class="fields">'+
    field('Work date',input('work_date',shift?.work_date||initial,'date',true,
      'min="2000-01-01" max="'+esc(state.today)+'" '+attrs('readonly',shift)),true)+
    field('What needs correcting?',textarea('reason','',500,4),true)+
    '<p class="hint wide">Include the actual times and any missed breaks or lunch.</p></div>',
    commitTime('/api/timesheets/issue',form=>({...formData(form),shift_id:shift?.id}),
      'Correction submitted',form=>monday(form.get('work_date'))),'Submit request');
  $('#dialog-form [name=reason]').required=true;
}
function reviewWeek(personId,action) {
  const person = timePerson(personId);
  const review = weekRecord(personId);
  const approve = action==='approve';
  if (!person || !review) return;
  modal(approve?'Approve weekly timesheet':'Reopen weekly timesheet',
    details([['Staff member',person.name],['Week',fmtRange(timesheetData.week,shiftDay(timesheetData.week,6))]])+
    '<p class="hint review-hint">'+(approve?'Approval locks the week and includes it in CSV exports.':'Reopening removes the week from approved exports until it is approved again.')+'</p>',
    commitTime('/api/timesheets/review',()=>({action,person_id:personId,week:timesheetData.week,revision:review.revision}),
      approve?'Weekly timesheet approved':'Weekly timesheet reopened'),approve?'Approve week':'Reopen week');
}
function declineIssue(issue) {
  if (!issue) return;
  modal('Decline correction request',details([['Staff member',issue.name],['Request',issue.reason]])+
    '<div class="review-hint">'+field('Reason for declining',textarea('reason','',500))+'</div>',
    commitTime('/api/timesheets/issue/decline',form=>({id:issue.id,reason:form.get('reason')}),'Correction declined'),'Decline request');
  $('#dialog-form [name=reason]').required=true;
}
function reviewIssue(issue) {
  if (!issue) return;
  const existing = shiftInSheet(issue.shift_id);
  if (existing) return correctShift({shift:existing,issue});
  const candidates = timesheetData.shifts.filter(row=>row.person_id===issue.person_id && row.work_date===issue.work_date);
  modal('Review correction request',details([['Staff member',issue.name],['Work date',dateFmt(issue.work_date)],['Request',issue.reason]])+
    '<div class="review-hint">'+field('Shift',select('correction_shift',candidates.map(row=>[row.id,'Clock-in at '+clockTime(row.started_at,row.work_date)]),
      '','Add a missing shift'))+'</div>'+
    '<div class="review-hint">'+button('Continue to correction','time-continue-issue',{kind:'primary',id:issue.id})+'</div>');
}
function timeOccurrence(name) {
  return field('Clock change occurrence',select(name,[['first','First occurrence'],['second','Second occurrence']],'','Automatic'));
}
function correctionPause(pause={}) {
  return '<fieldset class="correction-pause" data-pause-id="'+esc(pause.id)+'"><legend>Break or Lunch</legend><div class="fields">'+
    field('Type',select('pause_kind',[['break','Break'],['lunch','Lunch']],pause.kind || 'break'))+
    '<div class="pause-remove">'+button('Remove','time-remove-pause',{kind:'small'})+'</div>'+
    field('Started',input('pause_start',localPunchInput(pause.started_at),'datetime-local',true))+
    field('Ended',input('pause_end',localPunchInput(pause.ended_at),'datetime-local',true))+
    '<details class="wide clock-change"><summary>Clock change options</summary><div class="fields">'+
    timeOccurrence('pause_start_occurrence')+timeOccurrence('pause_end_occurrence')+'</div></details></div></fieldset>';
}
function correctShift({shift,issue}) {
  const person = timePerson(shift?.person_id || issue?.person_id);
  if (!canReviewTime(person)) return;
  const workDate = shift?.work_date || issue.work_date;
  const review = weekRecord(person.id);
  modal(shift?'Correct shift':'Add missing shift','<div class="stack">'+
    details([['Staff member',person.name],['Work date',dateFmt(workDate)],['Staff request',issue?.reason]])+
    '<div class="fields">'+
    field('Clock in',input('start',localPunchInput(shift?.started_at),'datetime-local',true))+
    field('Clock out',input('end',localPunchInput(shift?.ended_at),'datetime-local',true))+
    '<details class="wide clock-change"><summary>Clock change options</summary><div class="fields">'+
    timeOccurrence('start_occurrence')+timeOccurrence('end_occurrence')+'</div></details></div>'+
    '<div id="correction-pauses" class="stack">'+(shift?.breaks || []).map(correctionPause).join('')+'</div>'+
    '<div>'+button('Add break or lunch','time-add-pause',{kind:'small',graphic:'plus'})+'</div>'+
    field('Reason for correction',textarea('reason','',500,3))+'</div>',
    commitTime('/api/timesheets/correction',form=>{
      const rows = [...$('#correction-pauses').querySelectorAll('.correction-pause')];
      return {person_id:person.id,work_date:workDate,shift_id:shift?.id,issue_id:issue?.id,revision:review?.revision ?? 0,
        start:form.get('start'),end:form.get('end'),reason:form.get('reason'),
        start_occurrence:form.get('start_occurrence'),end_occurrence:form.get('end_occurrence'),
        breaks:rows.map(row=>({
          id:row.dataset.pauseId,kind:row.querySelector('[name=pause_kind]').value,
          start:row.querySelector('[name=pause_start]').value,end:row.querySelector('[name=pause_end]').value,
          start_occurrence:row.querySelector('[name=pause_start_occurrence]').value,
          end_occurrence:row.querySelector('[name=pause_end_occurrence]').value
        }))};
    },'Timesheet correction saved'),'Save correction');
  $('#dialog-form [name=reason]').required=true;
}
function auditTimes(row) {
  if (!row) return '<p class="subtle">No shift had been recorded.</p>';
  return details([['Clock in',actualTime(row.started_at)],['Clock out',actualTime(row.ended_at)],
    ...row.breaks.map(pause=>[pause.kind==='lunch'?'Lunch':'Break',actualTime(pause.started_at)+' to '+actualTime(pause.ended_at)])]);
}
async function showTimeHistory(shiftId) {
  modal('Correction history','<p class="subtle">Loading history…</p>');
  const target = $('#dialog-form');
  try {
    let rows = sampleWorkspace?.corrections[shiftId] || [];
    if (!demo) {
      const result = await fetch('/api/timesheets/history?shift='+encodeURIComponent(shiftId),{cache:'no-store'});
      rows = await result.json();
      if (!result.ok) throw new Error(rows.error || 'History could not be loaded.');
    }
    if (target.isConnected && $('#dialog').open) modal('Correction history','<div class="stack">'+rows.map(row=>
      '<section class="correction-audit"><h3>'+esc(row.name)+' · '+esc(actualTime(row.created_at))+'</h3>'+
      '<p class="review-hint">'+esc(row.reason)+'</p><div class="fields"><div><h3>Before</h3>'+auditTimes(row.before)+
      '</div><div><h3>After</h3>'+auditTimes(row.after)+'</div></div></section>').join('')+'</div>');
  } catch(error) {
    if (target.isConnected && $('#dialog').open) modal('Correction history','<p>'+esc(error.message)+'</p>');
  }
}

function timesheets() {
  const hasApproved = timesheetData?.reviews.some(row=>row.approved_at && (!timesheetPerson || row.person_id===timesheetPerson));
  const exportPath = timesheetData && '/api/timesheets/export?week='+encodeURIComponent(timesheetData.week)+
    (timesheetPerson?'&person='+encodeURIComponent(timesheetPerson):'');
  const heading = title('Timesheets','Track shifts, review corrections and approve weekly hours.',
    '<div class="actions">'+button('Refresh','timesheet-refresh',{disabled:timesheetLoading})+
    (manager() && hasApproved ? (demo?button('Export approved CSV','demo-timesheet-export',{kind:'primary',graphic:'download'}):link('Export approved CSV',exportPath,'primary','download')) : '')+'</div>');
  if (timesheetError) return heading+empty('clock','Timesheets unavailable',timesheetError,button('Try again','timesheet-refresh'));
  if (!timesheetData) return heading+'<div class="loading">Loading timesheets…</div>';
  const {week,currentWeek,team,shifts} = timesheetData;
  const lastDay = shiftDay(week,6);
  const selected = team.filter(p=>timesheetPerson ? p.id===timesheetPerson : p.active || shifts.some(row=>row.person_id===p.id) || timesheetData.issues.some(row=>row.person_id===p.id));
  const records = shifts.filter(row=>row.work_date>=week && row.work_date<=lastDay &&
    (!timesheetPerson || row.person_id===timesheetPerson));
  const picker = manager()
    ? '<label class="year-select">Staff member '+select('timesheet-person',team.map(p=>[p.id,p.name]),timesheetPerson,'All staff')+'</label>'
    : '';
  const weekButtons = '<div class="actions">'+
    '<button type="button" class="icon-btn" aria-label="Previous week" data-action="timesheet-prev"'+attrs('disabled',timesheetLoading||week<='2000-01-03')+'>'+icon('left')+'</button>'+
    '<strong>'+esc(fmtRange(week,lastDay))+'</strong>'+
    '<button type="button" class="icon-btn" aria-label="Next week" data-action="timesheet-next"'+attrs('disabled',timesheetLoading||week>=currentWeek)+'>'+icon('chevron')+'</button>'+
    button('This week','timesheet-current',{kind:'small',disabled:timesheetLoading||week===currentWeek})+'</div>';
  const toolbar = '<div class="toolbar timesheet-toolbar">'+weekButtons+picker+'</div>';
  const rows = records.map(row=>td(
    nameCell(team.find(p=>p.id===row.person_id)?.name||'',dateFmt(row.work_date)),
    esc(clockTime(row.started_at,row.work_date)),
    row.ended_at?esc(clockTime(row.ended_at,row.work_date)):badge('In progress'),
    duration(breakDuration(row,'break')),
    duration(breakDuration(row,'lunch')),
    row.ended_at?'<strong>'+duration(netDuration(row))+'</strong>':'–',
    '<div class="actions">'+button('View log','timesheet-detail',{kind:'small',id:row.id})+
    (!weekRecord(row.person_id)?.approved_at && isMe(row)
      ? button('Flag correction','time-flag-shift',{kind:'small',id:row.id}) : '')+
    (!weekRecord(row.person_id)?.approved_at && canReviewTime(timePerson(row.person_id))
      ? button('Correct shift','time-correct-shift',{kind:'small',id:row.id}) : '')+
    (row.correction_id ? button('History','time-history',{kind:'small',id:row.id}) : '')+
    (canLogLateness(team.find(p=>p.id===row.person_id)) && !timesheetData.lateness.some(entry=>entry.shift_id===row.id)
      ? button('Log lateness','lateness-from-shift',{kind:'small',id:row.id}) : '')+'</div>'
  ));
  const report = panel('Shift records',rows.length
    ? table(['Staff member and date','Clock in','Clock out','Breaks','Lunch','Worked time','Actions'],rows)
    : empty('clock','No shifts recorded','Clocked shifts for this week will appear here.'),'','Times shown in UK local time.');
  return heading+liveClock()+toolbar+'<div class="stack">'+timeIssues(selected)+report+weekTotals(selected,records)+latenessPanel()+'</div>';
}
async function punchClock(action,kind) {
  const onOverview=page==='overview';
  if (timesheetSaving || (onOverview ? overviewShift===undefined : timesheetLoading || !timesheetData)) return;
  const shift=onOverview ? overviewShift : timesheetData.shifts.find(row=>isMe(row) && !row.ended_at);
  const openBreak=shift?.breaks.find(row=>!row.ended_at);
  timesheetSaving=true;
  render();
  try {
    await send('/api/timesheets',{action,kind,shiftId:shift?.id,breakId:openBreak?.id});
    if (page==='overview') await loadOverviewClock();
    if (page==='timesheets') await loadTimesheets();
    const messages={'clock-in':'Clocked in','clock-out':'Clocked out',
      'start-break':kind==='lunch'?'Lunch started':'Break started',
      'end-break':openBreak?.kind==='lunch'?'Lunch ended':'Break ended'};
    showToast(messages[action]);
  } catch(error) {
    if (!demo && page==='overview') await loadOverviewClock();
    if (!demo && page==='timesheets') await loadTimesheets();
    showToast(error.message);
  } finally {
    timesheetSaving=false;
    if (page==='timesheets' || page==='overview') render();
  }
}
function shiftDetail(id) {
  const row=timesheetData.shifts.find(record=>record.id===id);
  if (!row) return;
  const entries = [
    ['Clock in',clockTime(row.started_at,row.work_date)],
    ...row.breaks.map(pause=>[
      pause.kind==='lunch'?'Lunch':'Break',
      clockTime(pause.started_at,row.work_date)+' to '+(pause.ended_at
        ? clockTime(pause.ended_at,row.work_date)+' ('+duration(Date.parse(pause.ended_at)-Date.parse(pause.started_at))+')'
        : 'in progress')
    ]),
    ['Clock out',row.ended_at?clockTime(row.ended_at,row.work_date):'Shift in progress']
  ];
  if(row.ended_at) entries.push(['Worked time',duration(netDuration(row))]);
  modal('Shift log for '+dateFmt(row.work_date),details(entries));
}

const pages={overview,profile,people,timesheets,leave,sickness,meetings,documents,settings};

function render() {
  $('#sample-link').hidden=demo || staging;
  $('#today').textContent=state ? dateFmt(state.today) : '';
  $('#profile').innerHTML=displayActor();
  $('#navigation').innerHTML=navigation();
  const breadcrumb = page==='profile' && profileId && profileId!==state?.actor.id ? 'Staff Profile' : labels[page];
  $('#breadcrumb').innerHTML='<span class="crumb-root">Team HUB</span>'+icon('chevron')+' <strong>'+esc(breadcrumb)+'</strong>';
  if(loadError) {
    const signin=staging?'/?signin=1':'/signin-with-chatgpt?return_to='+encodeURIComponent(currentHref());
    $('#content').innerHTML='<section class="panel error-panel"><h1>Team HUB</h1><p>'+esc(loadError)+'</p><div class="actions">'+
      (loadStatus===401?'<a class="button primary" href="'+esc(signin)+'" target="_top">Sign in</a>':'')+
      (staging?'':link('Open sample workspace','/demo'))+'</div></section>';
    return;
  }
  if(!state) return;
  const sample=demo?'<div class="notice sample-notice"><div><strong>Sample workspace</strong> · Six months of fictional records · Read-only<br>'+
    (page==='profile'?'<a href="/#profile">Back to my live profile</a>':'<a href="/">Open live workspace</a>')+'</div>'+
    '<label class="year-select">View as '+select('sample-actor',sampleWorkspace.directory.map(p=>[p.id,p.name+' ('+roles[p.role]+')']),state.actor.id)+'</label></div>':'';
  $('#content').innerHTML=sample+pages[page]();
  if (page==='profile') {
    const p = person(profileId || state.actor.id);
    const contact = $('#profile-contact-section');
    const attendance = $('#profile-attendance');
    if (contact) loadContactDetails(p.id,contact,profileTab);
    if (attendance) loadProfileAttendance(p,attendance);
  }
}
async function refresh(year) {
  loadError=null;
  try {
    if(demo) {
      if (!sampleWorkspace) {
        const result = await fetch('/bank-holidays.json');
        if (!result.ok) throw new Error('Bank holidays could not be loaded.');
        sampleWorkspace = createSampleWorkspace(atLondon(),await result.json());
      }
      state=sampleSnapshot(sampleWorkspace,year,sampleActor);
    }
    else {
      const result=await fetch('/api/state'+(year?'?year='+encodeURIComponent(year):''),{cache:'no-store'});
      const json=await result.json();
      loadStatus=result.status;
      if(!result.ok) throw new Error(json.error || 'Team HUB is unavailable.');
      state=json;
    }
    selectedYear=state.year;
    readRoute();
  } catch(error) {
    loadError=error.message;
    render();
  }
}
function readRoute() {
  const proposed=location.hash.slice(1);
  const staffRoute=proposed.startsWith('person/');
  const requestedId=staffRoute?proposed.slice(7):state?.actor.id;
  const nextProfile = state && (proposed==='profile' || (staffRoute && manager() && person(requestedId))) ? requestedId : null;
  if (profileId!==nextProfile) {
    profileId=nextProfile;
    profileTab='attendance';
    profileHistoryKind='';
  }
  page=nextProfile?'profile':staffRoute && state && manager()?'people':Object.hasOwn(pages,proposed)?proposed:'overview';
  if(state && ((page==='people'&&!manager()) || (page==='settings'&&!admin()))) page='overview';
  if (nextProfile && !canViewPrivateProfile(person(nextProfile)) && !['attendance','employment'].includes(profileTab)) profileTab='attendance';
  closeMenu();
  if (state && page==='timesheets' && !loadError) loadTimesheets();
  else if (state && page==='overview' && !loadError) loadOverviewClock();
  else render();
}
function showToast(message) {
  const toast=$('#toast'); toast.textContent=message; toast.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{toast.hidden=true;},4000);
}
async function send(path,body,method='POST') {
  if(demo) throw new Error('The sample workspace is read-only. Open the live workspace to save records.');
  const multipart=body instanceof FormData;
  const binary=body instanceof Blob;
  const options={method};
  if(method!=='DELETE') {
    options.body=multipart || binary ? body : JSON.stringify(body);
    if(!multipart) options.headers={'Content-Type':binary?body.type:'application/json'};
  }
  const r=await fetch(path,options);
  const payload=await r.json();
  if(!r.ok) throw new Error(payload.error || 'This change could not be saved.');
  return payload;
}
function modal(heading,markup,commit=null,submitLabel='Save',customHeading=false) {
  const dialog=$('#dialog');
  if(dialog.open) dialog.close();
  dialog.innerHTML='<form id="dialog-form"><div class="dialog-head"><h2 id="dialog-title">'+esc(customHeading?heading:titleCase(heading))+'</h2>'+
    '<button class="icon-btn" type="button" data-action="close" aria-label="Close">'+icon('x')+'</button></div>'+
    '<div class="dialog-body">'+markup+'<p class="dialog-error" id="dialog-error" role="alert" hidden></p></div>'+
    '<div class="dialog-actions">'+button(commit?'Cancel':'Close','close')+
    (commit?'<button type="submit" class="button primary" id="commit">'+esc(submitLabel)+'</button>':'')+'</div></form>';
  if(commit) $('#dialog-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const commitButton=$('#commit'), error=$('#dialog-error');
    commitButton.disabled=true;
    error.hidden=true;
    try {
      const outcome = await commit(new FormData(event.currentTarget));
      dialog.close();
      if (outcome?.week && page==='timesheets') await loadTimesheets(outcome.week);
      else await refresh(outcome?.year ?? selectedYear);
      showToast(outcome?.message || 'Saved');
    } catch(problem) {
      error.textContent=problem.message;
      error.hidden=false;
    } finally { commitButton.disabled=false; }
  });
  dialog.showModal();
}
const formData = form => Object.fromEntries(form);
const jsonCommit = (path,transform=formData,message='Saved') => async form=>{
  await send(path,transform(form)); return {message};
};
const details = (entries,customHeadings=false) => '<div class="detail-list">'+entries.filter(([,v])=>v!==null && v!==undefined && v!=='').map(([k,v])=>'<div><h3>'+esc(customHeadings?k:titleCase(k))+'</h3><p>'+(!customHeadings && k==='Status'?badge(v):esc(v))+'</p></div>').join('')+'</div>';
async function prepareProfilePhoto(file) {
  if (!file?.size || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024) {
    throw new Error('Choose a JPG, PNG or WebP image up to 10 MB.');
  }
  let image;
  try {
    image=await createImageBitmap(file);
  } catch {
    throw new Error('This image could not be opened. Choose another image.');
  }
  try {
    const canvas=document.createElement('canvas');
    const size=Math.min(image.width,image.height);
    canvas.width=canvas.height=Math.min(size,512);
    const context=canvas.getContext('2d');
    context.fillStyle='#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,canvas.width,canvas.height);
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.88));
    if (!jpeg) throw new Error('This image could not be prepared.');
    return jpeg;
  } finally {
    image.close();
  }
}
function profilePhotoForm(p) {
  modal(p.photo_key?'Change Profile Photo':'Add Profile Photo',
    '<div class="fields">'+field('Photo',input('photo','','file',true,'accept="image/jpeg,image/png,image/webp"'),true)+
    '<p class="hint wide">JPG, PNG or WebP up to 10 MB. The image is centred and cropped to a square.</p></div>'+
    (p.photo_key?button('Remove Photo','profile-photo-remove',{kind:'danger',id:p.id}):''),
    async form=>{
      if (demo) throw new Error('The sample workspace is read-only. Open the live workspace to save records.');
      await send(photoPath(p.id),await prepareProfilePhoto(form.get('photo')));
      return {message:'Profile photo saved'};
    },'Save Photo');
}
function removeProfilePhoto(p) {
  modal('Remove Profile Photo','<p>The profile will display initials again.</p>',async()=>{
    await send(photoPath(p.id),null,'DELETE');
    return {message:'Profile photo removed'};
  },'Remove Photo');
}
function personOptions(defaultId,includeSelf=false) {
  const options=staffPairs(true);
  if(includeSelf && !options.some(([id])=>id===state.actor.id)) options.unshift([state.actor.id,state.actor.name]);
  return select('person_id',options,defaultId||options[0]?.[0]);
}
function leaveForm(defaultId=state.actor.id) {
  const initial = state.year===state.currentYear?state.today:dayCode(state.year,state.policy.firstMonth,1);
  const portions = [['full','Full day(s)'],['am','Morning (half day)'],['pm','Afternoon (half day)'],['timed','Specific times']];
  modal('Request time off','<div class="fields">'+
    (manager()?field('Staff member',personOptions(defaultId,true),true):'')+
    field('Type of time off',select('request_type',Object.entries(timeOffTypes),'annual'),true)+
    '<fieldset class="wide"><legend>Duration</legend><div class="leave-duration">'+portions.map(([value,label])=>
      '<label><input type="radio" name="portion" value="'+value+'"'+attrs('checked',value==='full')+'>'+esc(label)+'</label>'
    ).join('')+'</div></fieldset>'+
    field('Start date (DD/MM/YYYY)',input('start_date',ukDate(initial),'text',true,'placeholder="DD/MM/YYYY" maxlength="10"'))+
    field('End date (DD/MM/YYYY)',input('end_date',ukDate(initial),'text',true,'placeholder="DD/MM/YYYY" maxlength="10"'))+
    '<div id="leave-times" class="fields wide" hidden>'+
      field('Start time',input('start_time','','time'))+
      field('End time',input('end_time','','time'))+'</div>'+
    field('Note (optional)',textarea('note','',500)+'<span id="leave-medical-hint" class="hint" hidden>Only include information needed to approve the time off. Leave out diagnoses or treatment details.</span>',true)+'</div>',
    async form=>{
      const data=formData(form);
      data.start_date = leaveIso(data.start_date);
      data.end_date = data.portion==='full' ? leaveIso(data.end_date) : data.start_date;
      if (!data.start_date || !data.end_date) throw new Error('Enter a valid start and end date in DD/MM/YYYY format.');
      await send('/api/leave',data);
      leaveTab='requests';
      delete filters['leave-type'];
      delete filters['leave-status'];
      delete filters['leave-person'];
      const year=Number(data.start_date.slice(0,4))-(Number(data.start_date.slice(5,7))<state.policy.firstMonth?1:0);
      return {message:'Time-off request submitted',year};
    },'Submit request');
  const form = $('#dialog-form');
  const {request_type:type,portion,start_date:start,end_date:end,start_time:startTime,end_time:endTime} = form.elements;
  const timedOption = form.querySelector('[name=portion][value=timed]');
  const update = () => {
    const timed = portion.value==='timed';
    const singleDay = portion.value!=='full';
    timedOption.disabled = type.value==='annual';
    timedOption.closest('label').hidden = timedOption.disabled;
    end.disabled = singleDay;
    end.closest('label').hidden = singleDay;
    start.closest('label').querySelector('span').textContent = (singleDay?'Date':'Start date')+' (DD/MM/YYYY)';
    const from = leaveIso(start.value), to = leaveIso(end.value);
    if (singleDay || !end.value || (from && to && to<from)) end.value=start.value;
    $('#leave-times').hidden=!timed;
    startTime.required=endTime.required=timed;
    startTime.disabled=endTime.disabled=!timed;
    $('#leave-medical-hint').hidden=type.value!=='medical';
  };
  type.addEventListener('change',()=>{
    if (type.value==='medical') portion.value='timed';
    if (type.value==='annual' && portion.value==='timed') portion.value='full';
    update();
  });
  form.querySelectorAll('[name=portion]').forEach(choice=>choice.addEventListener('change',update));
  start.addEventListener('change',update);
  update();
}
function leaveView(r) {
  modal('Time-off request',details([['Staff member',r.name],['Type',requestType(r)],['Dates',ukRange(r.start_date,r.end_date)],
    ['Duration',requestDuration(r)],['Status',r.status],['Updated by',r.decision_name],['Note',r.note]])+
    '<div class="actions panel-body">'+queueTools(r)+'</div>');
}
function leaveDecision(id,status) {
  const r=state.leave.find(item=>item.id===id);
  const verbs={Approved:'Approve',Declined:'Decline',Cancelled:'Cancel'};
  const verb=verbs[status];
  modal(verb+' time off',details([['Staff member',r.name],['Type',requestType(r)],['Dates',ukRange(r.start_date,r.end_date)],['Duration',requestDuration(r)]]),
    jsonCommit('/api/leave/status',()=>({id,status}),'Time-off request '+status.toLowerCase()),verb+' request');
}
function personForm(p={}) {
  const hours = p.work_hours ? JSON.parse(p.work_hours) : {};
  const supervisor=state.directory.filter(m=>m.id!==p.id && m.active && m.role!=='staff').map(m=>[m.id,m.name]);
  modal(p.id?'Edit staff profile':'Add staff member','<div class="fields">'+
    field('Full name',input('name',p.name,'text',true,'maxlength="100"'))+
    field('Work email',input('email',p.email,'email',true,'maxlength="254"'))+
    field('Job title',input('title',p.title,'text',false,'maxlength="100"'))+
    field('Start date',dateInput('start_date',p.start_date,false))+
    field('Brand',select('brand',brandNames.map(s=>[s,s]),p.brand||brandNames[0]))+
    field('Role',select('role',Object.entries(roles),p.role||'staff'))+
    field('Line manager',select('manager_id',supervisor,p.manager_id,'No line manager'))+
    '<fieldset class="wide"><legend>Working Days</legend><div class="group">'+weekdays.map(([value,name])=>
      '<label class="check"><input type="checkbox" name="workdays" value="'+value+'"'+attrs('checked',(p.workdays||'12345').includes(String(value)))+'>'+name+'</label>').join('')+'</div></fieldset>'+
    '<fieldset class="wide"><legend>Contracted Hours by Day</legend><p class="hint">For hourly leave, enter hours on each working day, for example 7.5. Hours are rounded to the nearest minute. Leave all fields blank if an hourly schedule is unnecessary.</p><div class="fields">'+
    weekdays.map(([day,label])=>field(label,input('work_hours_'+day,hours[day]?Number((hours[day]/60).toFixed(4)):'','number',false,'min="0.01" max="24" step="any"'))).join('')+'</div></fieldset>'+
    '<div class="wide">'+checkbox('active',p.active===undefined||p.active,'Active staff profile')+'</div></div>',
    jsonCommit('/api/people',form=>({...formData(form),id:p.id,workdays:form.getAll('workdays').join(''),
      work_hours:Object.fromEntries(weekdays.map(([day])=>[day,form.get('work_hours_'+day)]))
    }),'Staff profile saved'));
}
function brightHrRows(text) {
  const rows=[];
  let row=[], value='', quoted=false;
  for (let i=0; i<text.length; i++) {
    const char=text[i];
    if (char==='"') {
      if (quoted && text[i+1]==='"') { value+='"'; i++; }
      else quoted=!quoted;
    } else if (!quoted && (char===',' || char==='\n' || char==='\r')) {
      row.push(value.trim());
      value='';
      if (char!==',') {
        if (row.some(Boolean)) rows.push(row);
        row=[];
        if (char==='\r' && text[i+1]==='\n') i++;
      }
    } else value+=char;
  }
  if (quoted) throw new Error('A quoted field is incomplete. Download the CSV again from BrightHR.');
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  const [header,...records]=rows;
  if (!header?.includes('First name') || !header.includes('Last name') || records.some(record=>record.length!==header.length)) {
    throw new Error('Choose a BrightHR Employees CSV containing First name and Last name.');
  }
  return records.map(record=>{
    const data=Object.fromEntries(header.map((key,index)=>[key,record[index]]));
    const emergencyName=[data['Primary emergency contact first name'],data['Primary emergency contact last name']].filter(Boolean).join(' ');
    const emergencyPhone=data['Primary emergency contact mobile number'] || data['Primary emergency contact land line number'] || data['Primary emergency contact work number'];
    return {
      name:[data['First name'],data['Last name']].filter(Boolean).join(' '),
      work_email:data['Work email'] || '',
      title:data['Job title'] || '',phone:data['Mobile number'] || '',personal_email:data['Personal email address'] || '',
      home_address:data['Full address'] || [data['Address 1'],data['Town city'],data['Postcode']].filter(Boolean).join(', '),
      emergency_name:emergencyPhone?emergencyName:'',
      emergency_phone:emergencyName?emergencyPhone || '':'',
      emergency_relationship:emergencyName && emergencyPhone?data['Primary emergency contact relationship'] || '':''
    };
  });
}
function previewBrightHrImport(rows) {
  const normalise=name=>name.trim().replace(/\s+/g,' ').toLowerCase();
  const names=new Map(), emails=new Map();
  for (const row of rows) {
    const name=normalise(row.name), email=row.work_email.toLowerCase();
    names.set(name,(names.get(name) || 0)+1);
    if (email) emails.set(email,(emails.get(email) || 0)+1);
  }
  const candidates=[], skipped=[];
  for (const row of rows) {
    const name=normalise(row.name);
    const email=row.work_email.toLowerCase();
    const namesakes=state.directory.filter(p=>normalise(p.name)===name);
    const valid=name && names.get(name)===1 && (!email || emails.get(email)===1);
    const [profile]=namesakes;
    if (valid && namesakes.length===1 && profile.active && (!email || profile.email.toLowerCase()===email)) {
      candidates.push({...row,id:profile.id});
    } else if (valid && !namesakes.length && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
      !state.directory.some(p=>p.email.toLowerCase()===email)) candidates.push(row);
    else skipped.push(row.name || 'Missing name');
  }
  const fields={title:'Job title',phone:'Mobile',personal_email:'Personal email',home_address:'Home address',emergency_name:'Emergency contact'};
  const preview=candidates.length?table(['Import','Staff profile','Fields in export','Action'],candidates.map((row,index)=>td(
    '<input type="checkbox" name="import_profile" value="'+index+'" aria-label="Import '+esc(row.name)+'" checked>',
    nameCell(row.name,row.id?person(row.id).email:row.work_email),
    esc(Object.entries(fields).filter(([key])=>row[key]).map(([,label])=>label).join(', ') || 'None'),
    row.id?'Fill blank fields':'<strong>New profile</strong>'+
      field('Role',select('import_role_'+index,[['staff','Staff'],['manager','Line manager']],'staff'))+
      field('Brand',select('import_brand_'+index,brandNames.map(brand=>[brand,brand]),brandNames[0])))))
    : '<p>No profiles can be imported from this file.</p>';
  const created=candidates.filter(row=>!row.id).length;
  modal('Review BrightHR Import','<p class="hint">'+created+' new '+(created===1?'profile':'profiles')+' found. Existing profiles keep their current details, and only blank fields are filled.'+
    (created?' New profiles default to Monday to Friday. Check their role and brand below. No invitations are sent.':'')+'</p>'+preview+
    (skipped.length?'<p class="hint">Skipped because a name or work email was missing, duplicated, or conflicted with a profile: '+esc(skipped.join(', '))+'</p>':''),
  candidates.length?async form=>{
    const selected=new Set(form.getAll('import_profile'));
    const rows=candidates.flatMap((row,index)=>selected.has(String(index))
      ? [{...row,role:form.get('import_role_'+index),brand:form.get('import_brand_'+index)}] : []);
    if (!rows.length) throw new Error('Select at least one profile to import.');
    const result=await send('/api/people/import-details',{rows});
    return {message:`BrightHR import complete. ${result.created} created and ${result.processed-result.created} existing profiles processed.`};
  }:null,'Import Selected Profiles');
}
function brightHrImportForm() {
  modal('Import BrightHR CSV','<p class="hint">Choose the Employees report to preview new and existing profiles. New profiles need a work email.</p>'+
    field('Employees CSV','<input type="file" id="brighthr-csv" accept=".csv,text/csv">'));
  const picker=$('#brighthr-csv');
  picker.addEventListener('change',async()=>{
    const file=picker.files[0];
    if (!file) return;
    try {
      if (file.size>256000) throw new Error('Choose a CSV smaller than 256 KB.');
      const rows=brightHrRows(await file.text());
      if (!rows.length || rows.length>50) throw new Error('Choose an Employees report containing 1 to 50 rows.');
      if (picker.isConnected && $('#dialog').open) previewBrightHrImport(rows);
    } catch(error) {
      if (!picker.isConnected || !$('#dialog').open) return;
      const notice=$('#dialog-error');
      notice.textContent=error.message;
      notice.hidden=false;
      picker.value='';
    }
  });
}
function enableLoginForm(p) {
  modal('Enable Login',details([['Staff member',p.name],['Work email',p.email]])+
    '<p class="hint">This does not send an email. Tell the staff member to choose Set Up or Reset Password on the Team HUB sign-in page when they are ready.</p>',
  async ()=>{
    const {status}=await send('/api/people/login',{id:p.id});
    if (status==='pending') {
      throw new Error('This person already has a pending invitation. They can use the email they already received.');
    }
    return {message:'Login enabled. No invitation sent.'};
  },'Enable Login');
}
const allowanceKinds = {opening:'Opening allowance',carry_over:'Carry-over',manual:'Manual adjustment'};
const annualDays = (value,measure) => value==null ? 'Not set' : unit(value,measure);
const signedDays = (value,measure) => (value>0?'+':value<0?'−':'')+unit(Math.abs(value),measure);
const bankHolidayYearComplete = year => year>=state.bankHolidayRange[0] && year+1<=state.bankHolidayRange[1];
function scheduledBankHolidays(person,measure) {
  const hours = person.work_hours ? JSON.parse(person.work_hours) : {};
  return Object.keys(state.bankHolidays).filter(day=>!person.start_date || day>=person.start_date).reduce((count,day)=>{
    const weekday = String(new Date(day).getUTCDay());
    return count+(measure==='hours'?(hours[weekday] || 0)/60:Number(person.workdays.includes(weekday)));
  },0);
}
function allowanceForm(id) {
  const p = person(id);
  const b = state.balances.find(row=>row.id===id);
  const year = state.year;
  const reference = crypto.randomUUID();
  const chosenUnit = b?.unit || (p.work_hours?'hours':'days');
  const choices = b?.opening_days==null ? [['opening',allowanceKinds.opening]] : Object.entries(allowanceKinds);
  modal('Adjust holiday allowance',details([['Staff member',p.name],['Leave year',yearLabel(year)],
    ['Current allowance',annualDays(b?.entitlement,b?.unit)],['Remaining',annualDays(b?.remaining,b?.unit)]])+
    '<div class="fields review-hint">'+field('Adjustment type',select('kind',choices,'opening'))+
    field('Allowance unit',select('unit',p.work_hours||chosenUnit==='hours'?[['days','Days'],['hours','Hours']]:[['days','Days']],chosenUnit))+
    field('Opening allowance',input('days',b?.opening_days,'number',true),true)+
    '<div id="calculated-opening" class="wide">'+checkbox('preset',false,'Use calculated allowance')+'</div>'+
    '<p id="allowance-hint" class="hint wide"></p>'+
    field('Reason',textarea('reason','',500,3),true)+'</div>',
    async form=>{
      const data = formData(form);
      await send('/api/allowance',{...data,unit:data.unit || chosenUnit,preset:data.preset?'calculated':undefined,person_id:id,year,id:reference});
      return {message:'Holiday allowance updated',year};
    },'Save adjustment');
  const form = $('#dialog-form');
  const {kind,unit:measure,days,preset,reason} = form.elements;
  const descriptions = {
    opening:'Enter bookable annual leave. Bank holidays and existing adjustments are separate.',
    carry_over:'Add a positive amount carried from the previous leave year.',
    manual:'Use a positive amount to add leave or a negative amount to deduct leave.'
  };
  const update = () => {
    const value = kind.value;
    measure.disabled = value!=='opening';
    if (measure.disabled) measure.value=chosenUnit;
    const label = measure.value;
    const step = label==='hours'?0.25:0.5;
    const max = label==='hours'?8760:366;
    const estimate = b?.estimates?.[label];
    days.min = value==='manual'?String(-max):value==='carry_over'?String(step):'0';
    days.max = String(max);
    days.step = String(step);
    preset.disabled = value!=='opening' || !estimate;
    $('#calculated-opening').hidden = preset.disabled;
    if (preset.disabled) preset.checked=false;
    if (estimate) {
      preset.closest('label').lastChild.textContent = 'Use calculated allowance ('+
        unit(estimate.amount,label)+(estimate.share<1?', pro rata from '+ukDate(estimate.start):'')+')';
    }
    days.readOnly = preset.checked;
    days.value = preset.checked?estimate.amount:value==='opening' && label===chosenUnit?b?.opening_days ?? '':'';
    days.closest('label').querySelector('span').textContent =
      (value==='opening'?'Opening allowance':value==='carry_over'?'Carry-over':'Change')+' ('+label+')';
    $('#allowance-hint').textContent = descriptions[value]+(value==='opening'&&!estimate?
      ' To calculate it automatically, set a start date and working pattern. The full leave year must have published bank holidays.':'');
  };
  kind.addEventListener('change',update);
  measure.addEventListener('change',update);
  preset.addEventListener('change',update);
  reason.required=true;
  update();
}
async function showAllowanceHistory(id) {
  const p = person(id);
  const year = state.year;
  modal('Holiday adjustment history','<p class="subtle">Loading adjustments…</p>');
  const target = $('#dialog-form');
  try {
    const balance = state.balances.find(row=>row.id===id);
    let rows = demo?sampleAdjustments(sampleWorkspace,id,year,balance?.basis,balance?.unit):[];
    if (!demo) {
      const result = await fetch('/api/allowance/history?person='+encodeURIComponent(id)+'&year='+year,{cache:'no-store'});
      rows = await result.json();
      if (!result.ok) throw new Error(rows.error || 'Adjustment history could not be loaded.');
    }
    const history = rows.length ? '<div class="stack">'+rows.map(row=>
      '<section class="correction-audit">'+nameCell(allowanceKinds[row.kind],row.name+' · '+dateFmt(row.created_at))+
      '<div class="review-hint">'+details([
        [row.kind==='opening'?'Opening allowance':'Adjustment',row.kind==='opening'?unit(row.opening_days,row.unit):signedDays(row.change_days,row.unit)],
        ['Total allowance',annualDays(row.total_before,row.prior_unit || row.unit)+' → '+annualDays(row.total_after,row.unit)],
        ['Reason',row.reason]
      ])+'</div></section>').join('')+'</div>' :
      empty('leave','No adjustments recorded','New changes for this leave year will appear here.');
    if (target.isConnected && $('#dialog').open) modal('Holiday adjustment history',
      '<p class="subtle">'+esc(p.name+' · '+yearLabel(year))+'</p><div class="review-hint">'+history+'</div>');
  } catch(error) {
    if (target.isConnected && $('#dialog').open) modal('Holiday adjustment history','<p>'+esc(error.message)+'</p>');
  }
}
function sicknessForm(r={}) {
  if(!r.id && !staffPairs(true).length) return showToast('Add a staff profile before recording sickness.');
  modal(r.id?'Edit sickness record':'Record sickness absence','<div class="fields">'+
    field('Staff member',r.id?input('staff_display',r.name,'text',false,'readonly'):personOptions(),true)+
    field('First day absent',dateInput('start_date',r.start_date||state.today))+
    field('Last day absent',dateInput('end_date',r.end_date,false))+
    field('Actual return to work',dateInput('return_date',r.return_date,false),true)+
    field('Reason or notes (optional)',textarea('notes',r.notes,1000),true)+
    '<p class="hint wide">Keep notes brief. They are visible to the employee and authorised managers and HR.</p>'+
    '<p class="hint wide">Leave the return date blank while the absence is open.</p></div>',
    jsonCommit('/api/sickness',form=>({...formData(form),id:r.id}),'Sickness record saved'));
}
function meetingForm(r={}) {
  if(!r.id && !staffPairs(true).length) return showToast('Add a staff profile before recording a one-to-one.');
  modal(r.id?'Edit one-to-one':'Add a one-to-one','<div class="fields">'+
    field('Staff member',r.id?input('staff_display',r.name,'text',false,'readonly'):personOptions(),true)+
    field('Meeting date',dateInput('meeting_date',r.meeting_date||state.today))+
    field('Follow-up date',dateInput('follow_up',r.follow_up,false))+
    field('Subject',input('subject',r.subject,'text',true,'maxlength="100"'),true)+
    field('Discussion summary',textarea('summary',r.summary,8000),true)+
    field('Agreed actions',textarea('actions',r.actions,4000),true)+
    '<div class="wide">'+checkbox('shared',r.shared,'Share these notes with the employee')+'</div></div>',
    jsonCommit('/api/meetings',form=>({...formData(form),id:r.id}),'One-to-one saved'));
}
function meetingView(r) {
  modal(r.subject,details([['Staff member',r.name],['Meeting date',dateFmt(r.meeting_date)],
    ['Discussion summary',r.summary||'No summary recorded.'],['Agreed actions',r.actions||'No actions recorded.'],['Follow-up date',r.follow_up?dateFmt(r.follow_up):null],
    ['Visibility',r.shared?'Shared with the employee':'Managers and HR']]),null,'Save',true);
}
function uploadForm() {
  const staff=staffPairs(true);
  if(!admin() && !staff.length) return showToast('Add a staff profile before uploading a document.');
  if(admin()) staff.unshift(['','Group library (visible to all staff)']);
  modal('Upload document','<div class="fields">'+
    field('File under',select('person_id',staff,staff[0]?.[0]),true)+
    field('Document title',input('title','','text',true,'maxlength="100"'),true)+
    field('Category',select('category',categories.map(s=>[s,s]),'Policy'))+
    field('File','<input type="file" name="file" required accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv,.png,.jpg,.jpeg">')+
    '<p class="hint wide">PDF, modern Office files, text files and images up to '+(staging?4:10)+' MB.</p>'+
    '<div class="wide" id="doc-share">'+checkbox('shared',false,'Share with the employee')+'</div></div>',
    async form=>{await send('/api/documents',form); return {message:'Document uploaded'};},'Upload document');
  const owner=$('#dialog-form [name=person_id]');
  const update=()=>{$('#doc-share').hidden=!owner.value;};
  owner.addEventListener('change',update); update();
}
function deleteDoc(id) {
  const r=state.documents.find(item=>item.id===id);
  modal('Delete document',details([['Document',r.title],['File',r.filename]])+'<p class="hint panel-body">This permanently removes the file from the portal.</p>',
    async()=>{await send('/api/documents/'+encodeURIComponent(id),null,'DELETE');return {message:'Document deleted'};},'Delete document');
}
function closeMenu(restoreFocus=false) {
  const sidebar=$('#sidebar');
  if (!sidebar.classList.contains('open')) return;
  if (restoreFocus) $('#menu').focus();
  sidebar.classList.remove('open');
  $('#menu').setAttribute('aria-expanded','false');
}
$('#menu').innerHTML=icon('menu');
$('#menu-close').innerHTML=icon('x');
$('#private-icon').innerHTML=icon('shield');
$('#menu').addEventListener('click',()=>{
  $('#sidebar').classList.add('open');
  $('#menu').setAttribute('aria-expanded','true');
  $('#menu-close').focus();
});
$('#menu-close').addEventListener('click',()=>closeMenu(true));
$('.menu-backdrop').addEventListener('click',()=>closeMenu(true));
$('#sidebar').addEventListener('click',event=>{
  if (event.target.closest('a')) closeMenu(true);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape') closeMenu(true);});
document.addEventListener('click',event=>{
  const control=event.target.closest('button[data-action]');
  if (!control) {
    if(!event.target.closest('.sidebar,#menu')) closeMenu();
    return;
  }
  const {action,id}=control.dataset;
  if(action==='close') return $('#dialog').close();
  if(!state) return;
  const operations={
    'leave-new':leaveForm,'leave-view':()=>leaveView(state.leave.find(r=>r.id===id)),
    'leave-approve':()=>leaveDecision(id,'Approved'),'leave-decline':()=>leaveDecision(id,'Declined'),
    'leave-cancel':()=>leaveDecision(id,'Cancelled'),
    'leave-tab':()=>{leaveTab=id; render();},
    'team-allowances':()=>{
      leaveTab='balances';
      delete filters['balance-person'];
      if (page==='leave') render();
      else location.hash='leave';
    },
    'calendar-day':()=>calendarDay(id),
    'calendar-today':()=>{
      calendarDate=currentMonth();
      if (state.year!==state.currentYear) refresh(state.currentYear);
      else render();
    },
    'calendar-prev':()=>{calendarDate--; render();},'calendar-next':()=>{calendarDate++; render();},
    'profile-photo':()=>profilePhotoForm(person(id)),
    'profile-photo-remove':()=>removeProfilePhoto(person(id)),
    'profile-tab':()=>{profileTab=id; render();},
    'profile-time-off':()=>leaveForm(id),
    'profile-lateness':()=>latenessForm({profilePerson:person(id)}),
    'profile-timesheets':()=>{timesheetPerson=manager()?id:''; location.hash='timesheets';},
    'contact-edit':()=>contactForm(id),
    'person-new':()=>personForm(),'person-edit':()=>personForm(person(id)),'allowance-edit':()=>allowanceForm(id),
    'people-import':()=>brightHrImportForm(),
    'person-login':()=>enableLoginForm(person(id)),
    'allowance-history':()=>showAllowanceHistory(id),
    'sick-new':()=>sicknessForm(),'sick-edit':()=>sicknessForm(state.sickness.find(r=>r.id===id)),
    'sick-notes':()=>{
      const record=state.sickness.find(r=>r.id===id);
      if (record?.notes) modal('Sickness notes',details([['Staff member',record.name],['Reason or notes',record.notes]]));
    },
    'meeting-new':()=>meetingForm(),'meeting-edit':()=>meetingForm(state.meetings.find(r=>r.id===id)),
    'meeting-view':()=>meetingView(state.meetings.find(r=>r.id===id)),
    'doc-new':uploadForm,'doc-delete':()=>deleteDoc(id),
    'demo-download':()=>{
      const record = demo && state.documents.find(row=>row.id===id);
      if (record) sampleDownload(record.filename,'SAMPLE TEAM HUB DOCUMENT\n\n'+record.title+'\n\n'+record.contents+'\n','text/plain;charset=utf-8');
    },
    'demo-timesheet-export':()=>{if (demo && manager()) sampleTimesheetExport();},
    'goto-sickness':()=>{location.hash='sickness';},'goto-meetings':()=>{location.hash='meetings';},
    'goto-documents':()=>{location.hash='documents';},
    'timesheet-refresh':()=>loadTimesheets(),
    'timesheet-prev':()=>loadTimesheets(shiftDay(timesheetData.week,-7)),
    'timesheet-next':()=>loadTimesheets(shiftDay(timesheetData.week,7)),
    'timesheet-current':()=>loadTimesheets(timesheetData.currentWeek),
    'timesheet-detail':()=>shiftDetail(id),
    'time-flag-missing':()=>flagTimeIssue(),
    'time-flag-shift':()=>flagTimeIssue(shiftInSheet(id)),
    'time-correct-shift':()=>correctShift({shift:shiftInSheet(id)}),
    'time-approve':()=>reviewWeek(id,'approve'),
    'time-reopen':()=>reviewWeek(id,'reopen'),
    'time-review-issue':()=>reviewIssue(issueInSheet(id)),
    'time-continue-issue':()=>correctShift({shift:shiftInSheet($('#dialog-form [name=correction_shift]').value),issue:issueInSheet(id)}),
    'time-decline':()=>declineIssue(issueInSheet(id)),
    'time-history':()=>showTimeHistory(id),
    'time-add-pause':()=>{
      const rows=$('#correction-pauses');
      if (rows.children.length<30) rows.insertAdjacentHTML('beforeend',correctionPause());
    },
    'time-remove-pause':()=>control.closest('.correction-pause').remove(),
    'lateness-new':()=>latenessForm(),
    'lateness-edit':()=>latenessForm({record:timesheetData.lateness.find(row=>row.id===id)}),
    'lateness-from-shift':()=>latenessForm({shift:timesheetData.shifts.find(row=>row.id===id)}),
    'clock-retry':loadOverviewClock,
    'clock-in':()=>punchClock('clock-in'),
    'clock-out':()=>punchClock('clock-out'),
    'clock-break':()=>punchClock('start-break','break'),
    'clock-lunch':()=>punchClock('start-break','lunch'),
    'clock-end-break':()=>punchClock('end-break')
  };
  operations[action]?.();
});
document.addEventListener('error',event=>{
  if (event.target.matches?.('.avatar img')) event.target.hidden=true;
},true);
document.addEventListener('change',event=>{
  if (demo && event.target.name==='sample-actor') {
    sampleActor=event.target.value;
    filters={};
    timesheetPerson='';
    if (location.hash.startsWith('#person/')) history.replaceState(null,'','#profile');
    refresh(selectedYear);
  } else if(event.target.id==='year') {
    calendarDate=undefined;
    refresh(Number(event.target.value));
  } else if (event.target.name==='profile-history') {
    profileHistoryKind=event.target.value;
    render();
  } else if (event.target.name==='calendar-month') {
    calendarDate=Number(event.target.value);
    render();
  } else if (event.target.name==='timesheet-person') {
    timesheetPerson=event.target.value;
    render();
  } else if (event.target.closest('#content') && event.target.matches('select') && event.target.closest('.toolbar,.panel-head,.calendar-toolbar')) {
    filters[event.target.name]=event.target.value;
    render();
  }
});
document.addEventListener('submit',async event=>{
  if(event.target.id!=='policy-form') return;
  event.preventDefault();
  const button=event.target.querySelector('button'), error=$('#policy-error');
  button.disabled=true;
  error.hidden=true;
  try {
    await send('/api/policy',formData(new FormData(event.target)));
    await refresh();
    showToast('Leave policy saved');
  } catch(problem) {
    error.textContent=problem.message;
    error.hidden=false;
  } finally {button.disabled=false;}
});
window.addEventListener('hashchange',readRoute);
refresh();
