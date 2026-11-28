// Fictional fixtures used only by the sample workspace.
const samplePeople = [
  ['demo-1','Darren Bishop','Operations Director','The Coalesce Group','admin',null],
  ['demo-2','Avery Brooks','Campaign Lead','Home Lead Gen','manager','demo-1'],
  ['demo-3','Sam Patel','Account Executive','Outsourcd','staff','demo-2'],
  ['demo-4','Ellis Green','Team Coordinator','The B2B Telemarketing Company','staff','demo-1'],
  ['demo-5','Taylor Quinn','Customer Service Agent','Home Lead Gen','staff','demo-2',{1:360,3:300,5:360}],
  ['demo-6','Casey Singh','Client Support Agent','Outsourcd','staff','demo-2'],
  ['demo-7','Jamie Carter','Business Development Agent','The B2B Telemarketing Company','staff','demo-2'],
  ['demo-8','Robin Clarke','Quality and Training Lead','The Coalesce Group','manager','demo-1'],
  ['demo-9','Jordan Bell','Customer Service Agent','Outsourcd','staff','demo-8'],
  ['demo-10','Alex Morgan','Campaign Support Agent','Home Lead Gen','staff','demo-8',{2:300,4:420}]
];
const sampleWeekday = day => String(new Date(day).getUTCDay());
const sampleLeaveYear = day => Number(day.slice(0,4))-(day.slice(5,7)<'04'?1:0);
const sampleRound = n => Math.round(n*100)/100;
const sampleDescending = key => (a,b) => b[key].localeCompare(a[key]);
const sampleUkStamp = (day,minutes) => {
  const utc = Date.parse(day)+minutes*60000;
  const local = londonClock.format(new Date(utc));
  const [hours,mins] = local.split(':').map(Number);
  return new Date(utc-((hours*60+mins-minutes+720)%1440-720)*60000).toISOString();
};
function sampleAllowance(p,year,holidays,measure) {
  const start = year+'-04-01', end = (year+1)+'-04-01';
  const from = p.start_date>start?p.start_date:start;
  if (from>=end || (measure==='hours'?!p.work_hours:p.workdays!=='12345')) return null;
  const hours = JSON.parse(p.work_hours || '{}');
  const weekly = measure==='days'?5:Object.values(hours).reduce((a,b)=>a+b,0)/60;
  const share = (Date.parse(end)-Date.parse(from))/(Date.parse(end)-Date.parse(start));
  const bank = Object.keys(holidays).filter(day=>day>=from).reduce((n,day)=>n+(measure==='days'
    ? Number(p.workdays.includes(sampleWeekday(day))) : (hours[sampleWeekday(day)] || 0)/60),0);
  const step = measure==='days'?2:4;
  const amount = Math.ceil((Math.max(4*weekly*share,5.6*weekly*share-bank))*step-1e-8)/step;
  return {start:from,share,amount,bank};
}
function createSampleWorkspace(today,bankCalendar) {
  const startDate = new Date(today);
  const firstMonth = new Date(Date.UTC(startDate.getUTCFullYear(),startDate.getUTCMonth()-6,1));
  const monthDate = (index,date) => new Date(Date.UTC(firstMonth.getUTCFullYear(),firstMonth.getUTCMonth()+index,date)).toISOString().slice(0,10);
  const start = monthDate(0,Math.min(startDate.getUTCDate(),new Date(Date.UTC(firstMonth.getUTCFullYear(),firstMonth.getUTCMonth()+1,0)).getUTCDate()));
  const directory = samplePeople.map(([id,name,title,brand,role,manager_id,hours],i)=>({
    id,name,title,brand,role,manager_id,manager_name:samplePeople.find(p=>p[0]===manager_id)?.[1],
    workdays:hours?Object.keys(hours).join(''):'12345',work_hours:hours?JSON.stringify(hours):null,active:1,
    start_date:i===9?shiftDay(today,-67):i===6?shiftDay(today,-108):shiftDay(start,-400),
    email:name.toLowerCase().replace(' ','.')+'@example.com'
  }));
  const personById = Object.fromEntries(directory.map(p=>[p.id,p]));
  const closedDates = [monthDate(3,14)].filter(day=>!['0','6'].includes(sampleWeekday(day)) && !bankCalendar.dates[day]);
  const works = (p,day) => day>=p.start_date && p.workdays.includes(sampleWeekday(day)) &&
    !bankCalendar.dates[day] && !closedDates.includes(day);
  const workday = (p,day) => {
    let result=day>p.start_date?day:p.start_date;
    while (!works(p,result)) result=shiftDay(result,1);
    return result;
  };
  const lead = p => personById[p.manager_id]?.name || directory[0].name;
  const records = {leave:[],sickness:[],meetings:[],documents:[]};
  const add = (type,p,entry) => {
    const row = {id:'sample-'+type+'-'+(records[type].length+1),person_id:p?.id ?? null,name:p?.name,...entry};
    records[type].push(row);
    return row;
  };
  function timeOff(p,from,count,portion,request_type,status) {
    const start_date = workday(p,from);
    let end_date = start_date;
    for (let n=1;n<count;n++) end_date=workday(p,shiftDay(end_date,1));
    if (sampleLeaveYear(start_date)!==sampleLeaveYear(end_date)) return;
    const days = portion==='full'?count:portion==='timed'?1:0.5;
    let annual_hours = null;
    if (p.work_hours && request_type==='annual') {
      const hours = JSON.parse(p.work_hours);
      annual_hours = 0;
      for (let day=start_date; day<=end_date; day=shiftDay(day,1)) {
        if (works(p,day)) annual_hours+=hours[sampleWeekday(day)]/60*(portion==='full'?1:0.5);
      }
    }
    return add('leave',p,{
      manager_id:p.manager_id,start_date,end_date,days,annual_hours,portion,request_type,status,
      ...(portion==='timed'?{start_minute:600,end_minute:645}:{}),
      ...(status!=='Pending'?{decision_name:lead(p),decided_at:shiftDay(start_date,-7)}:{}),
      note:{annual:'Holiday booking',medical:'Appointment during working hours',unpaid:'Personal commitment'}[request_type]
    });
  }
  const sicknessDays = new Map();
  const sickness = (p,begin,count) => {
    const from=workday(p,begin), end=count?shiftDay(from,count-1):null;
    if (from>today || (end && end>=today)) return;
    add('sickness',p,{start_date:from,end_date:end,return_date:end?workday(p,shiftDay(end,1)):null,
      notes:end?'Reported unwell. Return to work confirmed.':'Reported unwell. Return date to be confirmed.'});
    sicknessDays.set(p.id,[...(sicknessDays.get(p.id) || []),[from,end || today]]);
  };
  for (let month=0;month<=6;month++) {
    directory.forEach((p,i)=>{
      const from = workday(p,monthDate(month,4+i*2%16));
      if (from<start || from>today || (month+i)%3===0) return;
      const type = (month+i)%7===0?'medical':(month+i)%8===0?'unpaid':'annual';
      const portion = type==='annual' ? ['full','am','pm'][(month+i)%3===1?0:(month+i)%2+1] : type==='medical'?'timed':'pm';
      timeOff(p,from,portion==='full'?(month+i)%4+1:1,portion,type,'Approved');
    });
    const p = directory[2+month%5];
    const meeting = workday(p,monthDate(month,22));
    if (meeting>=start && meeting<=today) {
      const subject = ['Induction check-in','Call coaching','Monthly performance check-in','Development review'][month%4];
      const outcomes = [
        ['Reviewed induction progress and access to team resources.','Finish the campaign checklist.'],
        ['Reviewed two calls and agreed how to capture clearer handover notes.','Bring two examples to the next coaching session.'],
        ['Discussed weekly targets, caseload and client handovers.','Share an updated workload plan.'],
        ['Reviewed training progress and agreed a new development goal.','Complete the reporting refresher.']
      ];
      const [summary,actions]=outcomes[month%4];
      add('meetings',p,{meeting_date:meeting,subject,summary,actions,follow_up:shiftDay(meeting,28),shared:Number(month%3!==2)});
      add('meetings',directory[2],{meeting_date:meeting,subject:'Account executive check-in',
        summary:'Reviewed campaign performance and development goals.',actions:'Bring an updated client summary.',follow_up:shiftDay(meeting,21),shared:1});
    }
    const sick = directory[2+month%7], sickStart = monthDate(month,26);
    if (sickStart>=start && sick.start_date<=sickStart) sickness(sick,sickStart,month%3+1);
  }
  const [darren] = directory;
  const darrenLeave = day => records.leave.some(row=>row.person_id===darren.id && row.start_date<=day && row.end_date>=day);
  let returnedAbsence = workday(darren,shiftDay(today,-20));
  while (darrenLeave(returnedAbsence)) returnedAbsence = workday(darren,shiftDay(returnedAbsence,1));
  sickness(darren,returnedAbsence,1);
  timeOff(darren,shiftDay(today,8),1,'am','annual','Pending');
  add('meetings',darren,{
    meeting_date:workday(darren,shiftDay(today,-18)),subject:'Operations check-in',
    summary:'Reviewed reporting deadlines, team cover and training priorities.',
    actions:'Bring an updated team cover plan to the next check-in.',
    follow_up:workday(darren,shiftDay(today,10)),shared:1
  });
  sickness(directory[2],shiftDay(today,-42),2);
  let openSickness = today;
  while (!works(directory[3],openSickness)) openSickness = shiftDay(openSickness,-1);
  sickness(directory[3],openSickness,0);
  timeOff(directory[2],shiftDay(today,5),2,'full','annual','Pending');
  timeOff(directory[4],shiftDay(today,7),1,'am','annual','Pending');
  timeOff(directory[5],shiftDay(today,9),1,'pm','annual','Approved');
  timeOff(directory[6],shiftDay(today,11),1,'timed','medical','Approved');
  timeOff(directory[8],shiftDay(today,15),1,'full','unpaid','Pending');
  timeOff(directory[2],shiftDay(today,-17),1,'pm','annual','Declined');
  timeOff(directory[3],shiftDay(today,-22),1,'full','unpaid','Cancelled');

  function document(p,title,category,uploaded_at,shared,contents) {
    add('documents',p,{title,category,uploaded_at,shared,
      filename:title.toLowerCase().replaceAll(/[^a-z0-9]+/g,'-')+'.txt',contents});
  }
  document(null,'Staff handbook','Policy',start,1,'Example handbook for the fictional team. This file illustrates a group policy.');
  document(null,'Time-off guide','Policy',shiftDay(start,12),1,'Example request process: choose the dates and duration, then submit for review.');
  document(null,'Timesheet quick guide','Training',shiftDay(start,20),1,'Example clock routine: clock in, record breaks and lunch, then clock out.');
  directory.forEach((p,i)=>{
    const joined=p.start_date>start?p.start_date:start;
    document(p,'Induction checklist','Training',joined,1,'Example tasks: review policies, confirm access and attend a team introduction.');
    if (i>=2) document(p,'Employment summary','Employment',joined,0,'Fictional filing example. Contains no employment terms or personal data.');
  });
  document(darren,'Operations role overview','Employment',shiftDay(today,-42),1,
    'Sample role overview for testing the profile. It contains no real employment terms.');
  document(darren,'Operations check-in notes','Review',shiftDay(today,-14),1,
    'Example follow-up: review the draft team cover plan and confirm training priorities.');
  for (const [key,field] of [['leave','start_date'],['sickness','start_date'],['meetings','meeting_date'],['documents','uploaded_at']]) {
    records[key].sort(sampleDescending(field));
  }

  const shifts = [], lateness = [], issues = [], corrections = {};
  const firstWeek = monday(start), currentWeek=monday(today);
  const londonMinute = londonClock.format(new Date()).split(':').reduce((h,m)=>Number(h)*60+Number(m));
  for (let day=start;day<=today;day=shiftDay(day,1)) {
    const weekIndex = Math.round((Date.parse(monday(day))-Date.parse(firstWeek))/604800000);
    const weekday = Number(sampleWeekday(day));
    directory.forEach((p,i)=>{
      if (!works(p,day) || sicknessDays.get(p.id)?.some(([from,to])=>day>=from && day<=to)) return;
      const leave = records.leave.find(r=>r.person_id===p.id && r.status==='Approved' && r.start_date<=day && r.end_date>=day);
      if (leave?.portion==='full') return;
      const timedLeave = leave?.portion==='timed';
      const startsLate = i!==1 && (weekIndex+i+weekday)%17===0 && leave?.portion!=='am';
      const planned = i%4===0?540:510;
      const delay = startsLate?5+(weekIndex+i)%4*5:0;
      const workMinutes = JSON.parse(p.work_hours || '{}')[weekday] || 450;
      const startMinute = planned+delay+(leave?.portion==='am'?Math.floor(workMinutes/2)+30:0);
      const half = ['am','pm'].includes(leave?.portion);
      const finish = planned+(leave?.portion==='pm'?Math.floor(workMinutes/2)+15:workMinutes+45);
      if (day===today && londonMinute<startMinute) return;
      const id = 'sample-shift-'+p.id+'-'+day;
      const corrected = i>=2 && weekIndex%5===0 && weekday===3 && day<currentWeek;
      const breaks = [[timedLeave?leave.end_minute+30:startMinute+100,15,'break'],[Math.max(startMinute+120,planned+240),30,'lunch']]
        .filter(([at,length,kind])=>at+length<finish && !(half && kind==='lunch') && (day<today || londonMinute>=at))
        .map(([at,length,kind])=>({id:id+'-'+kind,kind,started_at:sampleUkStamp(day,at),
          ended_at:day<today || londonMinute>=at+length?sampleUkStamp(day,at+length):null}));
      const shift = {id,person_id:p.id,work_date:day,started_at:sampleUkStamp(day,startMinute),
        ended_at:day<today || londonMinute>=finish?sampleUkStamp(day,finish):null,breaks};
      if (corrected) {
        shift.correction_id=id+'-correction';
        corrections[id]=[{name:lead(p),created_at:sampleUkStamp(shiftDay(day,1),630),reason:'Confirmed the clock-out against the shift handover.',
          before:{...shift,ended_at:sampleUkStamp(day,finish-25)},after:shift}];
      }
      shifts.push(shift);
      if (startsLate) lateness.push({id:id+'-late',person_id:p.id,name:p.name,shift_id:id,work_date:day,
        scheduled_minute:planned,arrival_minute:startMinute,minutes_late:delay,recorded_by:lead(p)});
      if (corrected) issues.push({id:id+'-issue',person_id:p.id,shift_id:id,name:p.name,work_date:day,
        reason:'Please check my recorded clock-out time.',status:'Corrected',
        reviewer:lead(p),resolution:'Clock-out confirmed and updated.'});
    });
  }
  const pendingShift=shifts.findLast(s=>s.person_id==='demo-3' && s.ended_at && !s.correction_id);
  if (pendingShift) issues.push({id:pendingShift.id+'-issue',person_id:pendingShift.person_id,shift_id:pendingShift.id,
    name:personById[pendingShift.person_id].name,work_date:pendingShift.work_date,
    reason:'My clock-out should have been 15 minutes later.',status:'Pending'});
  return {start,today,directory,personById,closedDates,bankCalendar,records,shifts,lateness,issues,corrections};
}

function sampleSnapshot(workspace,year,actorId) {
  const {today,directory,records,closedDates,bankCalendar}=workspace;
  const currentYear = sampleLeaveYear(today);
  year ||= currentYear;
  const actor = workspace.personById[actorId] || directory[0];
  const visiblePeople = actor.role==='staff'?directory.filter(p=>p.id===actor.id):directory;
  const withinScope = row => actor.role==='admin' || row.person_id===actor.id ||
    (actor.role==='manager' && workspace.personById[row.person_id]?.manager_id===actor.id);
  const sharedWithActor = row => actor.role==='admin' || row.person_id!==actor.id || row.shared;
  const yearLeave = records.leave.filter(r=>sampleLeaveYear(r.start_date)===year);
  const holidays = Object.fromEntries(Object.entries(bankCalendar.dates).filter(([day])=>sampleLeaveYear(day)===year));
  const balances = visiblePeople.map(p=>{
    const unit = p.work_hours?'hours':'days';
    const estimates = {days:sampleAllowance(p,year,holidays,'days'),hours:sampleAllowance(p,year,holidays,'hours')};
    const basis = estimates[unit], opening_days = basis?.amount ?? null;
    const adjustments = sampleAdjustments(workspace,p.id,year,basis,unit);
    const carry_over = adjustments.find(row=>row.kind==='carry_over')?.change_days || 0;
    const manual = adjustments.find(row=>row.kind==='manual')?.change_days || 0;
    const entitlement = opening_days===null?null:opening_days+carry_over+manual;
    const count = status => sampleRound(yearLeave.filter(r=>r.person_id===p.id && r.request_type==='annual' && r.status===status)
      .reduce((sum,r)=>sum+(r.annual_hours ?? r.days),0));
    const booked=count('Approved');
    return {id:p.id,unit,basis,estimates,opening_days,carry_over,manual,entitlement,booked,pending:count('Pending'),
      remaining:entitlement===null?null:sampleRound(Math.max(0,entitlement-booked))};
  });
  return {actor,today,year,currentYear,directory:visiblePeople,balances,policy:{firstMonth:4,closedDates},
    bankHolidays:holidays,bankHolidayRegion:bankCalendar.region,bankHolidayRange:[bankCalendar.firstYear,bankCalendar.lastYear],
    leave:yearLeave.filter(withinScope),
    calendar:yearLeave.filter(r=>r.status==='Approved' && (actor.role!=='staff' || r.person_id===actor.id))
      .map(({person_id,name,start_date,end_date,portion,start_minute,end_minute})=>({person_id,name,start_date,end_date,portion,start_minute,end_minute})),
    sickness:records.sickness.filter(withinScope),
    meetings:records.meetings.filter(r=>withinScope(r) && sharedWithActor(r)),
    documents:records.documents.filter(r=>!r.person_id || (withinScope(r) && sharedWithActor(r)))};
}
function sampleAdjustments(workspace,id,year,basis,unit) {
  if (!basis || year>sampleLeaveYear(workspace.today)) return [];
  const name=workspace.directory[0].name;
  const rows=[{kind:'opening',name,unit,created_at:basis.start,opening_days:basis.amount,
    total_before:null,total_after:basis.amount,reason:'Calculated opening allowance'}];
  if (['demo-1','demo-2','demo-3','demo-5'].includes(id) && year===sampleLeaveYear(workspace.today)) {
    const change_days=unit==='hours'?4:1.5;
    rows.unshift({kind:'carry_over',name,unit,created_at:basis.start,change_days,
      total_before:basis.amount,total_after:basis.amount+change_days,reason:'Unused entitlement carried forward'});
    const adjustment=unit==='hours'?1.5:0.5;
    rows.unshift({kind:'manual',name,unit,created_at:shiftDay(workspace.today,-3),change_days:-adjustment,
      total_before:basis.amount+change_days,total_after:basis.amount+change_days-adjustment,reason:'Reconciled opening balance after an audit'});
  }
  return rows;
}
function sampleTimesheets(week) {
  const currentWeek=monday(state.today), selected=week || currentWeek, end=shiftDay(selected,6);
  const team=state.directory.filter(p=>admin() || p.id===state.actor.id || (manager() && p.role==='staff'));
  const ids=new Set(team.map(p=>p.id));
  const inWeek=day=>day>=selected && day<=end;
  const shifts=sampleWorkspace.shifts.filter(s=>ids.has(s.person_id) && (inWeek(s.work_date) || !s.ended_at));
  const lateness=sampleWorkspace.lateness.filter(r=>ids.has(r.person_id) && inWeek(r.work_date)).sort(sampleDescending('work_date'));
  const issues=sampleWorkspace.issues.filter(r=>ids.has(r.person_id) && inWeek(r.work_date)).sort(sampleDescending('work_date'));
  const reviews=[];
  if (selected<currentWeek) {
    for (const p of team) {
      const records=shifts.filter(s=>s.person_id===p.id && inWeek(s.work_date));
      if (p.role==='admin' || !records.length || issues.some(r=>r.person_id===p.id && r.status==='Pending') || (p.id==='demo-4' && selected===shiftDay(currentWeek,-7))) continue;
      reviews.push({person_id:p.id,revision:1,approved_at:sampleUkStamp(shiftDay(selected,7),600),
        approver:sampleWorkspace.personById[p.manager_id]?.name || sampleWorkspace.directory[0].name});
    }
  }
  return {week:selected,currentWeek,team,shifts,lateness,issues,reviews};
}
function sampleContact(id) {
  const p=sampleWorkspace.personById[id];
  const index=sampleWorkspace.directory.indexOf(p);
  const phone=offset=>'+44 7700 900'+String(index*2+offset).padStart(3,'0');
  return {phone:phone(1),personal_email:'sample.'+p.email,home_address:(index+1)+' Example Road\nExample Town',
    emergency_name:'Example contact for '+p.name,emergency_relationship:index%2?'Sibling':'Partner',emergency_phone:phone(2)};
}
function sampleDownload(filename,content,type) {
  const url=URL.createObjectURL(new Blob([content],{type}));
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=filename;
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function sampleTimesheetExport() {
  const {week,shifts,reviews}=timesheetData;
  const csv=[['Employee','Work email','Week starting','Work date','Clock in (UK)','Clock out (UK)',
    'Break minutes','Lunch minutes','Worked minutes','Worked hours','Approved by','Approved at (UK)']];
  const london=stamp=>londonDate.format(new Date(stamp))+'T'+londonClock.format(new Date(stamp));
  for (const review of reviews) {
    if (!review.approved_at || (timesheetPerson && timesheetPerson!==review.person_id)) continue;
    const p=person(review.person_id);
    for (const shift of shifts.filter(row=>row.person_id===p.id && row.ended_at && row.work_date>=week && row.work_date<=shiftDay(week,6))) {
      csv.push([p.name,p.email,week,shift.work_date,london(shift.started_at),london(shift.ended_at),
        (breakDuration(shift,'break')/60000).toFixed(2),(breakDuration(shift,'lunch')/60000).toFixed(2),
        (netDuration(shift)/60000).toFixed(2),(netDuration(shift)/3600000).toFixed(4),review.approver,london(review.approved_at)]);
    }
  }
  sampleDownload('sample-timesheets-'+week+'.csv','\uFEFF'+csv.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n','text/csv;charset=utf-8');
}
