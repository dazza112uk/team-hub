const DEFAULT_ADMIN = 'darren.bishop@thecoalescegroup.co.uk';
const DAYS = 86400000;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_PROFILE_PHOTO = 512 * 1024;
const BRANDS = ['The Coalesce Group','Home Lead Gen','The B2B Telemarketing Company','Outsourcd'];
const CATEGORIES = ['Employment','Policy','Training','Review','Other'];
const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

class InputError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const requireValue = (test, message, status) => {
  if (!test) throw new InputError(message, status);
};
const sql = (db, statement, ...values) => db.prepare(statement).bind(...values);
const all = async (db, statement, ...values) => (await sql(db, statement, ...values).all()).results;
const one = (db, statement, ...values) => sql(db, statement, ...values).first();
const run = (db, statement, ...values) => sql(db, statement, ...values).run();
const now = () => new Date().toISOString();
const localDate = (value = new Date()) => new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/London'}).format(new Date(value));
const today = () => localDate();
const uuid = () => crypto.randomUUID();
function response(payload, status = 200, type = 'application/json; charset=utf-8', headers = {}) {
  return new Response(type.startsWith('application/json') ? JSON.stringify(payload) : payload, {
    status, headers:{...BASE_HEADERS, 'Content-Type':type, ...headers}
  });
}
function field(value, length, label, optional = false) {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  requireValue((optional || trimmed.length > 0) && trimmed.length <= length,
    label + ' must ' + (optional ? 'be no more than ' : 'contain 1 to ') + length + ' characters.');
  return trimmed;
}
function date(value, label, optional = false) {
  if (!value && optional) return null;
  requireValue(typeof value === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value,
    'Enter a valid ' + label + '.');
  return value;
}
function yearOf(day, firstMonth) {
  return Number(day.slice(0,4)) - (Number(day.slice(5,7)) < firstMonth ? 1 : 0);
}
function canManage(actor, target) {
  return actor.role === 'admin' ||
    (actor.role === 'manager' && target.manager_id === actor.id);
}
async function findPerson(db, id) {
  const person = await one(db, 'SELECT * FROM people WHERE id=?', id);
  requireValue(person, 'Staff profile not found.', 404);
  return person;
}
async function identity(request, env) {
  const authId = env.authenticatedUser?.id ?? request.headers.get('oai-authenticated-user-id');
  const email = (env.authenticatedUser?.email ?? request.headers.get('oai-authenticated-user-email'))?.trim().toLowerCase();
  requireValue(authId && email, 'Sign in with ChatGPT to open Team HUB.', 401);
  const initial = (env.PEOPLE_HUB_ADMIN_EMAIL || DEFAULT_ADMIN).toLowerCase();
  if (email === initial) {
    await run(env.DB, `INSERT INTO people(id,email,user_id,name,title,brand,role)
      VALUES('initial-admin',?,?,?,?,?,'admin') ON CONFLICT(email) DO NOTHING`,
      email, authId, 'Darren Bishop', 'Operations Director', 'The Coalesce Group');
  }
  const match = await one(env.DB, 'SELECT * FROM people WHERE email=? AND active=1', email);
  requireValue(match, 'Your work email has not been added to Team HUB. Contact your HR administrator.', 403);
  if (!match.user_id) {
    await run(env.DB, 'UPDATE people SET user_id=? WHERE id=? AND user_id IS NULL AND active=1', authId, match.id);
  }
  const actor = await one(env.DB, 'SELECT * FROM people WHERE id=? AND user_id=? AND active=1', match.id, authId);
  requireValue(actor, 'This staff profile is linked to another account. Contact your HR administrator.', 403);
  return actor;
}
const LEAVE_START_MONTH = 4;
async function readPolicy(db) {
  const stored = await one(db,'SELECT closed_dates FROM policy WHERE id=1');
  return {firstMonth:LEAVE_START_MONTH,closedDates:stored ? JSON.parse(stored.closed_dates) : []};
}
function leaveDate(value,label) {
  const uk = typeof value==='string' && /^(\d{2})\/(\d{2})\/(20\d{2})$/.exec(value.trim());
  return date(uk ? uk[3]+'-'+uk[2]+'-'+uk[1] : value,label);
}
function bankHolidaysForYear(year) {
  return Object.fromEntries(Object.entries(BANK_HOLIDAYS.dates)
    .filter(([day])=>yearOf(day,LEAVE_START_MONTH)===year));
}
function schedule(person) {
  return person.work_hours ? JSON.parse(person.work_hours) : null;
}
function parseWorkHours(value,weekdays) {
  if (value==null) return null;
  requireValue(typeof value==='object' && !Array.isArray(value),'Enter valid contracted working hours.');
  const entries = Object.entries(value).filter(([,hours])=>hours!=='');
  if (!entries.length) return null;
  requireValue(entries.length===weekdays.length && entries.every(([day,hours])=>
    /^[0-6]$/.test(day) && weekdays.includes(day) && Number(hours)>=1/60 && Number(hours)<=24),
    'Enter contracted hours for each selected working day.');
  return JSON.stringify(Object.fromEntries(entries.map(([day,hours])=>[day,Math.round(Number(hours)*60)])));
}
function openingEstimate(year,person,unit) {
  if (!person.start_date || year<BANK_HOLIDAYS.firstYear || year+1>BANK_HOLIDAYS.lastYear) return null;
  const start = `${year}-04-01`, end = `${year+1}-04-01`;
  const from = person.start_date>start?person.start_date:start;
  if (from>=end) return null;
  const hours = schedule(person);
  const weekly = unit==='hours' && hours ? Object.values(hours).reduce((a,b)=>a+b,0)/60 : 5;
  if (unit==='hours' ? !hours : person.workdays!=='12345') return null;
  const share = (Date.parse(end)-Date.parse(from))/(Date.parse(end)-Date.parse(start));
  const holidays = Object.keys(bankHolidaysForYear(year)).filter(day=>day>=from);
  const bank = holidays.reduce((count,day)=>{
    const weekday = String(new Date(day).getUTCDay());
    return count+(unit==='hours'?(hours[weekday] || 0)/60:Number(person.workdays.includes(weekday)));
  },0);
  const step = unit==='hours' ? 4 : 2;
  return {
    amount:Math.ceil((Math.max(4*weekly*share,5.6*weekly*share-bank))*step-1e-8)/step,
    start:from,share,bank
  };
}
function worktime(start,end,weekdays,closed,hours=null) {
  let amount = 0;
  for (let t=Date.parse(start); t<=Date.parse(end); t+=DAYS) {
    const d = new Date(t);
    const weekday = String(d.getUTCDay());
    if (weekdays.includes(weekday) && !closed.includes(d.toISOString().slice(0,10))) {
      amount += hours ? (hours[weekday] || 0)/60 : 1;
    }
  }
  return amount;
}
function scope(actor, column) {
  if (actor.role === 'admin') return {filter:'1=1', args:[]};
  if (actor.role === 'manager') return {filter:`(${column}=? OR ${column} IN (SELECT id FROM people WHERE manager_id=?))`,args:[actor.id,actor.id]};
  return {filter:`${column}=?`,args:[actor.id]};
}
async function snapshot(db, actor, params) {
  const policy = await readPolicy(db);
  const current = yearOf(today(),policy.firstMonth);
  const year = Number(params.get('year') || current);
  requireValue(Number.isInteger(year) && year>=2000 && year<=2099, 'Enter a valid leave year.');
  const people = actor.role === 'staff'
    ? {filter:'p.id=?',args:[actor.id]}
    : {filter:'1=1',args:[]};
  const rows = scope(actor,'r.person_id');
  const visibility = actor.role === 'admin'
    ? {filter:'1=1',args:[]}
    : {filter:'(r.person_id!=? OR r.shared=1)',args:[actor.id]};
  const [directory, balances, leave, calendar, sickness, meetings, documents] = await Promise.all([
    all(db,`SELECT p.id,p.email,p.name,p.title,p.brand,p.role,p.manager_id,p.workdays,p.active,p.start_date,p.work_hours,p.photo_key,
        m.name AS manager_name, CASE WHEN ? AND p.user_id IS NOT NULL THEN 1 ELSE 0 END AS login_linked
        FROM people p LEFT JOIN people m ON p.manager_id=m.id
        WHERE ${people.filter} ORDER BY p.active DESC,p.name`,Number(actor.role==='admin'),...people.args),
    all(db,`SELECT p.id,a.unit,a.basis,a.total_days AS entitlement,a.opening_days,COALESCE(a.carry_over,0) AS carry_over,COALESCE(a.manual,0) AS manual,
        COALESCE(SUM(CASE WHEN r.status='Approved' THEN COALESCE(r.annual_hours,r.days) ELSE 0 END),0) AS booked,
        COALESCE(SUM(CASE WHEN r.status='Pending' THEN COALESCE(r.annual_hours,r.days) ELSE 0 END),0) AS pending
        FROM people p LEFT JOIN annual_allowance a ON a.person_id=p.id AND a.year=?
        LEFT JOIN leave_request r ON r.person_id=p.id AND r.year=? AND r.request_type='annual'
        WHERE ${people.filter} GROUP BY p.id,a.unit,a.basis,a.total_days,a.opening_days,a.carry_over,a.manual`,year,year,...people.args),
    all(db,`SELECT r.*,p.name,p.manager_id,d.name AS decision_name
        FROM leave_request r JOIN people p ON p.id=r.person_id LEFT JOIN people d ON d.id=r.decided_by
        WHERE ${rows.filter} AND r.year=? ORDER BY r.start_date DESC,r.created_at DESC`,...rows.args,year),
    all(db,`SELECT r.person_id,p.name,r.start_date,r.end_date,r.portion,r.start_minute,r.end_minute
        FROM leave_request r JOIN people p ON p.id=r.person_id
        WHERE ${people.filter} AND r.year=? AND r.status='Approved' ORDER BY p.name,r.start_date,r.start_minute`,
      ...people.args,year),
    all(db,`SELECT r.*,p.name FROM sickness r JOIN people p ON p.id=r.person_id
        WHERE ${rows.filter} ORDER BY r.start_date DESC`,...rows.args),
    all(db,`SELECT r.*,p.name FROM check_in r JOIN people p ON p.id=r.person_id
        WHERE ${rows.filter} AND ${visibility.filter} ORDER BY r.meeting_date DESC`,...rows.args,...visibility.args),
    all(db,`SELECT r.*,p.name FROM document r LEFT JOIN people p ON p.id=r.person_id
        WHERE (r.person_id IS NULL OR (${rows.filter} AND ${visibility.filter}))
        ORDER BY r.uploaded_at DESC`,...rows.args,...visibility.args)
  ]);
  return {
    actor:{id:actor.id,name:actor.name,email:actor.email,role:actor.role,title:actor.title,photo_key:actor.photo_key},
    today:today(), year, currentYear:current, policy, directory,
    bankHolidays:bankHolidaysForYear(year), bankHolidayRegion:BANK_HOLIDAYS.region,
    bankHolidayRange:[BANK_HOLIDAYS.firstYear,BANK_HOLIDAYS.lastYear],
    balances:balances.map(row=>{
      const person = directory.find(p=>p.id===row.id);
      return {...row,basis:row.basis?JSON.parse(row.basis):null,
        estimates:{days:openingEstimate(year,person,'days'),hours:openingEstimate(year,person,'hours')},
        remaining:row.entitlement===null?null:Math.max(0,row.entitlement-row.booked)};
    }),
    leave,calendar,sickness,meetings,documents
  };
}
async function savePerson(db, actor, body) {
  requireValue(actor.role==='admin','Only HR administrators can manage staff profiles.',403);
  const email = field(body.email,254,'Work email').toLowerCase();
  const name = field(body.name,100,'Full name');
  const title = field(body.title,100,'Job title',true);
  const {brand,role} = body;
  const manager = body.manager_id || null;
  const active = Number(Boolean(body.active));
  const workdays = [...new Set(String(body.workdays || ''))].sort().join('');
  requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid work email.');
  requireValue(BRANDS.includes(brand) && ['admin','manager','staff'].includes(role),'Select a valid brand and role.');
  requireValue(/^[0-6]{1,7}$/.test(workdays),'Select at least one working day.');
  const id = body.id || uuid();
  if (manager) {
    const supervisor = await findPerson(db,manager);
    requireValue(manager!==id && supervisor.active && supervisor.role!=='staff','Select an active manager or HR administrator.');
    const cycle = await one(db,`WITH RECURSIVE chain(id) AS (
      SELECT ? UNION SELECT p.manager_id FROM people p JOIN chain c ON p.id=c.id WHERE p.manager_id IS NOT NULL
    ) SELECT id FROM chain WHERE id=?`,manager,id);
    requireValue(!cycle,'That assignment would create a circular reporting line.');
  }
  const before = body.id ? await findPerson(db,id) : null;
  const start = Object.hasOwn(body,'start_date') ? date(body.start_date,'start date',true) : before?.start_date ?? null;
  const workHours = Object.hasOwn(body,'work_hours') ? parseWorkHours(body.work_hours,workdays) : before?.work_hours ?? null;
  if (workHours) {
    const daysWithHours = Object.keys(JSON.parse(workHours)).sort().join('');
    requireValue(daysWithHours===workdays,'Update contracted hours to match the selected working days.');
  }
  if (before && ['initial-admin',actor.id].includes(id)) {
    requireValue(active && role==='admin' && email===before.email,'Keep this administrator profile active with its current email and role.');
  }
  if (before && (!active || role==='staff')) {
    const direct = await one(db,'SELECT id FROM people WHERE manager_id=? AND active=1 LIMIT 1',id);
    requireValue(!direct,'Reassign active direct reports before changing this manager’s access.');
  }
  const duplicate = await one(db,'SELECT id FROM people WHERE email=? AND id<>?',email,id);
  requireValue(!duplicate,'This email already has a staff profile.',409);
  if (before) {
    requireValue(!before.user_id || email===before.email,'This profile is linked to a ChatGPT account. Its email is locked.');
    await run(db,'UPDATE people SET email=?,name=?,title=?,brand=?,role=?,manager_id=?,workdays=?,active=?,start_date=?,work_hours=? WHERE id=?',
      email,name,title,brand,role,manager,workdays,active,start,workHours,id);
  } else {
    await run(db,`INSERT INTO people(id,email,name,title,brand,role,manager_id,workdays,active,start_date,work_hours)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`,id,email,name,title,brand,role,manager,workdays,active,start,workHours);
  }
  return {id};
}
async function enableStaffLogin(env, actor, body) {
  requireValue(actor.role==='admin','Only HR administrators can enable staff logins.',403);
  requireValue(env.provisionLogin,'Login setup is unavailable on this deployment.',503);
  const person=await findPerson(env.DB,field(body.id,100,'Staff profile'));
  requireValue(person.active,'Activate this staff profile before enabling login.',409);
  if (person.user_id) return {status:'enabled'};

  const account=await env.provisionLogin(person.email);
  requireValue(account?.id && account.email?.toLowerCase()===person.email,
    'The login account could not be verified. Try again shortly.',502);
  if (!account.confirmedAt) return {status:'pending'};

  const userId='netlify:'+account.id;
  const result=await run(env.DB,`UPDATE people SET user_id=?
    WHERE id=? AND email=? AND active=1 AND (user_id IS NULL OR user_id=?)`,
    userId,person.id,person.email,userId);
  requireValue(result.meta.changes,'The profile changed during setup. Reopen it and check the work email.',409);
  return {status:'enabled'};
}
async function readContact(db, actor, id) {
  const person = id && id!==actor.id ? await findPerson(db,id) : actor;
  requireValue(person.id===actor.id || canManage(actor,person),'You cannot view these contact details.',403);
  return await one(db,`SELECT phone,personal_email,home_address,emergency_name,emergency_relationship,emergency_phone
    FROM staff_contact WHERE person_id=?`,person.id) || {};
}
function phoneField(value,label) {
  const phone = field(value,40,label,true);
  const digits = phone.replace(/[^0-9]/g,'');
  requireValue(!phone || (/^\+?[0-9 .()\-]+$/.test(phone) && digits.length>=5 && digits.length<=20),
    'Enter a valid '+label.toLowerCase()+'.');
  return phone;
}
function contactFields(body) {
  const phone = phoneField(body.phone,'Phone number');
  const email = field(body.personal_email,254,'Personal email',true);
  const address = field(body.home_address,500,'Home address',true);
  const emergencyName = field(body.emergency_name,100,'Emergency contact name',true);
  const relationship = field(body.emergency_relationship,80,'Relationship',true);
  const emergencyPhone = phoneField(body.emergency_phone,'Emergency contact phone number');
  requireValue(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid personal email.');
  requireValue(!emergencyName && !relationship && !emergencyPhone || emergencyName && emergencyPhone,
    'Enter both a name and phone number for the emergency contact.');
  return [phone,email,address,emergencyName,relationship,emergencyPhone];
}
async function saveContact(db, actor, body) {
  const id = body.person_id || actor.id;
  requireValue(id===actor.id || actor.role==='admin','You cannot edit these contact details.',403);
  const person = id===actor.id ? actor : await findPerson(db,id);
  await run(db,`INSERT INTO staff_contact(person_id,phone,personal_email,home_address,emergency_name,emergency_relationship,emergency_phone)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(person_id) DO UPDATE SET phone=excluded.phone,personal_email=excluded.personal_email,
    home_address=excluded.home_address,emergency_name=excluded.emergency_name,
    emergency_relationship=excluded.emergency_relationship,emergency_phone=excluded.emergency_phone`,
    person.id,...contactFields(body));
  return {};
}
async function importStaffDetails(db, actor, body) {
  requireValue(actor.role==='admin','Only HR administrators can import staff details.',403);
  const rows=body.rows;
  requireValue(Array.isArray(rows) && rows.length>0 && rows.length<=50,'Select up to 50 staff profiles.');
  const people=await all(db,'SELECT id,name,email,active FROM people');
  const byId=new Map(people.map(person=>[person.id,person]));
  const existingEmails=new Set(people.map(person=>person.email.toLowerCase()));
  const selectedEmails=new Set();
  const selectedNames=new Set();
  const statements=[];
  let created=0;
  const emptyEmergency="COALESCE(staff_contact.emergency_name,'')='' AND COALESCE(staff_contact.emergency_phone,'')='' AND COALESCE(staff_contact.emergency_relationship,'')=''";
  const normalise=name=>name.trim().replace(/\s+/g,' ').toLowerCase();
  for (const row of rows) {
    requireValue(row && typeof row==='object' && !Array.isArray(row),'Invalid staff import row.');
    const id=field(row.id,100,'Staff profile',true);
    const name=field(row.name,100,'Employee name');
    const workEmail=field(row.work_email,254,'Work email',true).toLowerCase();
    const person=id?byId.get(id):{id:uuid(),name,email:workEmail};
    if (id) {
      requireValue(person?.active && normalise(person.name)===normalise(name) &&
        (!workEmail || person.email.toLowerCase()===workEmail),
        'A staff profile has changed. Review the import again.',409);
    } else {
      requireValue(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(workEmail),`${name}: Enter a valid work email.`);
      requireValue(!existingEmails.has(workEmail) && !people.some(p=>normalise(p.name)===normalise(name)),
        'A staff profile already exists for this name or work email. Review the import again.',409);
      requireValue(BRANDS.includes(row.brand) && ['manager','staff'].includes(row.role),`${name}: Select a valid brand and role.`);
    }
    const email=person.email.toLowerCase();
    requireValue(!selectedEmails.has(email),'A work email was selected twice.');
    requireValue(!selectedNames.has(normalise(name)),'An employee name was selected twice.');
    selectedEmails.add(email);
    selectedNames.add(normalise(name));
    try {
      const title=field(row.title,100,'Job title',true);
      const contact=contactFields(row);
      if (!id) {
        statements.push(sql(db,'INSERT INTO people(id,email,name,title,brand,role) VALUES(?,?,?,?,?,?)',
          person.id,person.email,name,title,row.brand,row.role));
        created++;
      } else if (title) statements.push(sql(db,"UPDATE people SET title=? WHERE id=? AND name=? AND email=? AND active=1 AND COALESCE(title,'')=''",title,person.id,person.name,person.email));
      if (contact.some(Boolean)) statements.push(sql(db,`INSERT INTO staff_contact
        (person_id,phone,personal_email,home_address,emergency_name,emergency_relationship,emergency_phone)
        SELECT id,?,?,?,?,?,? FROM people WHERE id=? AND name=? AND email=? AND active=1
        ON CONFLICT(person_id) DO UPDATE SET
          phone=COALESCE(NULLIF(staff_contact.phone,''),excluded.phone),
          personal_email=COALESCE(NULLIF(staff_contact.personal_email,''),excluded.personal_email),
          home_address=COALESCE(NULLIF(staff_contact.home_address,''),excluded.home_address),
          emergency_name=CASE WHEN ${emptyEmergency} THEN excluded.emergency_name ELSE staff_contact.emergency_name END,
          emergency_relationship=CASE WHEN ${emptyEmergency} THEN excluded.emergency_relationship ELSE staff_contact.emergency_relationship END,
          emergency_phone=CASE WHEN ${emptyEmergency} THEN excluded.emergency_phone ELSE staff_contact.emergency_phone END`,
        ...contact,person.id,person.name,person.email));
    } catch(error) {
      if (error instanceof InputError) throw new InputError(`${person.name}: ${error.message}`,error.status);
      throw error;
    }
  }
  if (statements.length) {
    try { await db.batch(statements); }
    catch (error) {
      if (String(error.message).includes('UNIQUE constraint failed: people.email')) {
        throw new InputError('A work email was added while the import was open. Review the CSV again.',409);
      }
      throw error;
    }
  }
  return {processed:rows.length,created};
}
function allowanceYear(value) {
  const year = Number(value);
  requireValue(Number.isInteger(year) && year>=2000 && year<=2099,'Enter a valid leave year.');
  return year;
}
async function saveAllowance(db,actor,body) {
  requireValue(actor.role==='admin','Only HR administrators can change annual leave allowances.',403);
  const person = await findPerson(db,body.person_id || '');
  const year = allowanceYear(body.year);
  const kind = body.kind ?? 'opening';
  requireValue(['opening','carry_over','manual'].includes(kind),'Choose a holiday adjustment type.');
  const existing = await one(db,'SELECT unit FROM allowance WHERE person_id=? AND year=?',person.id,year);
  const preset = body.preset==='full_time' || body.preset==='calculated';
  const unit = body.unit ?? existing?.unit ?? 'days';
  requireValue(['days','hours'].includes(unit),'Choose days or hours.');
  requireValue(kind==='opening' || !existing || existing.unit===unit,'Use the unit of the current allowance.',409);
  requireValue(!preset || kind==='opening','Use the calculation for the opening allowance.');
  requireValue(unit!=='hours' || person.work_hours,'Set contracted hours on the staff profile first.');
  const basis = preset ? openingEstimate(year,person,unit) : null;
  requireValue(!preset || basis,'Enter the start date and working pattern. Calculated allowances also need a published bank holiday calendar for the full leave year.');
  const days = basis?.amount ?? Number(body.days);
  const step = unit==='hours'?4:2;
  requireValue((preset || typeof body.days==='number' || typeof body.days==='string' && body.days.trim()) &&
    Number.isInteger(days*step) && Math.abs(days)<=(unit==='hours'?8760:366) &&
    (kind==='opening' ? days>=0 : kind==='carry_over' ? days>0 : days!==0),
    unit==='hours'?'Enter a valid amount in quarter-hour increments.':'Enter a valid number of whole or half days.');
  const reason = field(body.reason,500,'Reason');
  const id = body.id ?? uuid();
  requireValue(typeof id==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id),'Invalid adjustment reference.');
  const result = await run(db,`INSERT INTO holiday_adjustment
      (id,person_id,year,kind,change_days,total_before,total_after,opening_days,reason,created_by,created_at,unit,prior_unit,basis)
    SELECT ?,p.id,?,?,?,a.total_days,
      CASE WHEN ?='opening' THEN ?+COALESCE(a.carry_over,0)+COALESCE(a.manual,0) ELSE a.total_days+? END,
      CASE WHEN ?='opening' THEN ? ELSE NULL END,?,?,?,?,a.unit,?
    FROM people p LEFT JOIN annual_allowance a ON a.person_id=p.id AND a.year=?
    WHERE p.id=? AND (?='opening' OR a.unit=?)
      AND (a.unit IS NULL OR a.unit=? OR (
        NOT EXISTS(SELECT 1 FROM leave_request WHERE person_id=p.id AND year=? AND request_type='annual' AND status IN ('Pending','Approved'))
        AND NOT EXISTS(SELECT 1 FROM holiday_adjustment WHERE person_id=p.id AND year=? AND kind<>'opening')
      ))
      AND (CASE WHEN ?='opening' THEN ?+COALESCE(a.carry_over,0)+COALESCE(a.manual,0) ELSE a.total_days+? END)
        + 0.00000001 >= (SELECT COALESCE(SUM(COALESCE(annual_hours,days)),0) FROM leave_request WHERE person_id=p.id AND year=? AND request_type='annual' AND status='Approved')
    ON CONFLICT(id) DO NOTHING`,
    id,year,kind,days,kind,days,days,kind,days,reason,actor.id,now(),unit,basis?JSON.stringify(basis):null,year,person.id,kind,unit,unit,year,year,kind,days,days,year);
  if (result.meta.changes) return {};
  const prior = await one(db,'SELECT person_id,year,kind,change_days,unit,reason,created_by FROM holiday_adjustment WHERE id=?',id);
  if (prior) {
    requireValue(prior.person_id===person.id && prior.year===year && prior.kind===kind && prior.unit===unit && prior.change_days===days &&
      prior.reason===reason && prior.created_by===actor.id,'This adjustment reference has already been used.',409);
    return {};
  }
  const opening = await one(db,'SELECT unit FROM allowance WHERE person_id=? AND year=?',person.id,year);
  requireValue(kind==='opening' || opening,'Set an opening allowance for this leave year first.',409);
  requireValue(!opening || opening.unit===unit,'The allowance unit cannot change while this year has active bookings or adjustments.',409);
  throw new InputError('The adjusted allowance cannot be below the annual leave already approved for this year.',409);
}
async function allowanceHistory(db,actor,params) {
  requireValue(actor.role==='admin','Only HR administrators can view adjustment history.',403);
  const person = await findPerson(db,params.get('person') || '');
  const year = allowanceYear(params.get('year'));
  return all(db,`SELECT h.kind,h.change_days,h.total_before,h.total_after,h.opening_days,h.unit,h.prior_unit,h.basis,h.reason,h.created_at,p.name
    FROM holiday_adjustment h JOIN people p ON p.id=h.created_by
    WHERE h.person_id=? AND h.year=? ORDER BY h.created_at DESC,h.rowid DESC`,person.id,year);
}
async function savePolicy(db, actor, body) {
  requireValue(actor.role==='admin','Only HR administrators can edit leave settings.',403);
  requireValue(body.firstMonth==null || Number(body.firstMonth)===LEAVE_START_MONTH,
    'The leave year runs from 1 April to 31 March.',409);
  const dates = field(body.closedDates,3500,'Closure dates',true).split(/[\s,]+/).filter(Boolean)
    .map(value=>leaveDate(value,'closure date'));
  const closed = [...new Set(dates)].sort();
  await run(db,`INSERT INTO policy(id,first_month,closed_dates) VALUES(1,?,?)
    ON CONFLICT(id) DO UPDATE SET first_month=excluded.first_month,closed_dates=excluded.closed_dates`,
    LEAVE_START_MONTH,JSON.stringify(closed));
  return {};
}
function minuteOfDay(value,label) {
  requireValue(typeof value==='string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value),'Enter a valid '+label+'.');
  const [hours,minutes]=value.split(':').map(Number);
  return hours*60+minutes;
}
async function requestLeave(db, actor, body) {
  const person = body.person_id && body.person_id!==actor.id ? await findPerson(db,body.person_id) : actor;
  requireValue(person.active && (person.id===actor.id || canManage(actor,person)),'You cannot request time off for this profile.',403);
  const type = body.request_type ?? 'annual';
  requireValue(['annual','medical','unpaid'].includes(type),'Select a time-off type.');
  const start = leaveDate(body.start_date,'start date');
  const end = leaveDate(body.end_date,'end date');
  const policy = await readPolicy(db);
  const year = yearOf(start,policy.firstMonth);
  requireValue(start<=end,'The end date must be on or after the start date.');
  requireValue(year===yearOf(end,policy.firstMonth),'Create a separate request for each leave year.');
  const portion = body.portion;
  requireValue(['full','am','pm','timed'].includes(portion),'Select a duration.');
  requireValue(portion==='full' || start===end,'A half-day or timed request must be on a single date.');
  requireValue(portion!=='timed' || type!=='annual','Select full days or a half day for annual leave.');
  const firstMinute = portion==='timed' ? minuteOfDay(body.start_time,'start time') : portion==='pm' ? 720 : 0;
  const lastMinute = portion==='timed' ? minuteOfDay(body.end_time,'end time') : portion==='am' ? 720 : 1440;
  requireValue(firstMinute<lastMinute,'The end time must be after the start time.');
  requireValue(!person.start_date || start>=person.start_date,'Choose a date on or after the employee’s start date.');
  const closed = [...policy.closedDates,...Object.keys(bankHolidaysForYear(year))];
  const portionDays = portion==='am'||portion==='pm'?0.5:1;
  const days = worktime(start,end,person.workdays,closed)*portionDays;
  requireValue(days>0,'This period has no scheduled working days.');
  const note = field(body.note,500,'Note',true);
  const allowance = type==='annual' ? await one(db,'SELECT unit FROM allowance WHERE person_id=? AND year=?',person.id,year) : null;
  requireValue(type!=='annual' || allowance,'An annual leave allowance must be set for this year.',409);
  const hours = allowance?.unit==='hours' ? schedule(person) : null;
  requireValue(allowance?.unit!=='hours' || hours,'Ask HR to set the contracted working hours on your profile.',409);
  const annualHours = hours ? worktime(start,end,person.workdays,closed,hours)*portionDays : null;
  const result = await run(db,`INSERT INTO leave_request(
      id,person_id,start_date,end_date,year,days,portion,note,status,created_at,request_type,start_minute,end_minute,annual_hours)
    SELECT ?,?,?,?,?,?,?,?,'Pending',?,?,?,?,?
    WHERE (? IS NULL OR EXISTS(SELECT 1 FROM allowance WHERE person_id=? AND year=? AND unit=?))
      AND NOT EXISTS(SELECT 1 FROM leave_request WHERE person_id=? AND status IN ('Pending','Approved')
      AND start_date<=? AND end_date>=?
      AND (portion='full' OR ?='full' OR (
        COALESCE(start_minute,CASE WHEN portion='pm' THEN 720 ELSE 0 END) < ?
        AND COALESCE(end_minute,CASE WHEN portion='am' THEN 720 ELSE 1440 END) > ?
      )))`,
    uuid(),person.id,start,end,year,days,portion,note,now(),type,portion==='timed'?firstMinute:null,portion==='timed'?lastMinute:null,
    annualHours,allowance?.unit ?? null,person.id,year,allowance?.unit ?? null,person.id,end,start,portion,lastMinute,firstMinute);
  requireValue(result.meta.changes,'This request overlaps with existing time off or the allowance has changed.',409);
  return {};
}
async function decideLeave(db, actor, body) {
  const record = await one(db,'SELECT * FROM leave_request WHERE id=?',body.id || '');
  requireValue(record,'Time-off request not found.',404);
  const person = await findPerson(db,record.person_id);
  const {status} = body;
  const cancelOwn = person.id===actor.id && record.status==='Pending' && status==='Cancelled';
  requireValue(cancelOwn || canManage(actor,person),'You cannot update this request.',403);
  requireValue((record.status==='Pending' && ['Approved','Declined','Cancelled'].includes(status)) ||
    (record.status==='Approved' && status==='Cancelled'),'This request has already been updated.',409);
  const result = await run(db,`UPDATE leave_request SET status=?,decided_by=?,decided_at=? WHERE id=? AND status=?
    AND (request_type!='annual' OR ?!='Approved' OR COALESCE(annual_hours,days) <=
      0.00000001 + COALESCE((SELECT total_days FROM annual_allowance WHERE person_id=? AND year=?),0)
      - (SELECT COALESCE(SUM(COALESCE(annual_hours,days)),0) FROM leave_request
        WHERE person_id=? AND year=? AND request_type='annual' AND status='Approved'))`,
    status,actor.id,now(),record.id,record.status,status,person.id,record.year,person.id,record.year);
  requireValue(result.meta.changes,'The request was updated elsewhere or the remaining annual leave allowance is too low.',409);
  return {};
}
async function saveSickness(db, actor, body) {
  const prior = body.id ? await one(db,'SELECT * FROM sickness WHERE id=?',body.id) : null;
  requireValue(!body.id || prior,'Sickness record not found.',404);
  const person = await findPerson(db,prior?.person_id || body.person_id);
  requireValue(canManage(actor,person),'You cannot record sickness for this profile.',403);
  const start = date(body.start_date,'start date');
  const end = date(body.end_date,'last day absent',true);
  const returned = date(body.return_date,'return date',true);
  requireValue(start<=today() && (!end || end>=start) &&
    (!returned || (end && returned>end && returned<=today())),
    'Check the absence dates. A recorded return must be after the last day absent and on or before today.');
  const notes = Object.hasOwn(body,'notes') ? field(body.notes,1000,'Sickness notes',true) : (prior?.notes || '');
  const id = prior?.id || uuid();
  const result = await run(db,`INSERT INTO sickness(id,person_id,start_date,end_date,return_date,updated_by,notes)
    SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM sickness WHERE person_id=? AND id<>? AND start_date<=COALESCE(?,'9999-12-31')
      AND COALESCE(end_date,'9999-12-31')>=?
    ) ON CONFLICT(id) DO UPDATE SET start_date=excluded.start_date,end_date=excluded.end_date,
      return_date=excluded.return_date,updated_by=excluded.updated_by,notes=excluded.notes`,
    id,person.id,start,end,returned,actor.id,notes,person.id,id,end,start);
  requireValue(result.meta.changes,'Those dates overlap an existing sickness record.',409);
  return {};
}
async function saveMeeting(db, actor, body) {
  const prior = body.id ? await one(db,'SELECT * FROM check_in WHERE id=?',body.id) : null;
  requireValue(!body.id || prior,'One-to-one not found.',404);
  const person = await findPerson(db,prior?.person_id || body.person_id);
  requireValue(canManage(actor,person),'You cannot update one-to-ones for this profile.',403);
  const meeting = date(body.meeting_date,'meeting date');
  const follow = date(body.follow_up,'follow-up date',true);
  requireValue(!follow || follow>=meeting,'The follow-up must be on or after the meeting date.');
  await run(db,`INSERT INTO check_in(id,person_id,meeting_date,subject,summary,actions,follow_up,shared,updated_by)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET meeting_date=excluded.meeting_date,
    subject=excluded.subject,summary=excluded.summary,actions=excluded.actions,follow_up=excluded.follow_up,
    shared=excluded.shared,updated_by=excluded.updated_by`,
    prior?.id||uuid(),person.id,meeting,field(body.subject,100,'Subject'),field(body.summary,8000,'Summary',true),
    field(body.actions,4000,'Agreed actions',true),follow,Number(Boolean(body.shared)),actor.id);
  return {};
}
async function removePhotoObject(bucket,key) {
  if (!key) return;
  try {
    await bucket.delete(key);
  } catch {
    console.error('Profile photo cleanup failed');
  }
}
async function profilePhoto(request,env,actor,id) {
  const person = await findPerson(env.DB,id);
  if (request.method==='GET') {
    requireValue(person.id===actor.id || actor.role!=='staff','Profile photo not found.',404);
    requireValue(person.photo_key,'Profile photo not found.',404);
    const object = await env.DOCUMENTS.get(person.photo_key);
    requireValue(object,'Profile photo not found.',404);
    return response(object.body,200,'image/jpeg',{
      'Content-Length':String(object.size),'Cross-Origin-Resource-Policy':'same-origin'
    });
  }
  requireValue(['POST','DELETE'].includes(request.method),'Method not allowed.',405);
  requireValue(person.id===actor.id || actor.role==='admin','You cannot change this profile photo.',403);
  let key = null;
  if (request.method==='POST') {
    requireValue(request.headers.get('Content-Type')==='image/jpeg','Choose a JPEG profile photo.');
    requireValue(Number(request.headers.get('Content-Length'))<=MAX_PROFILE_PHOTO,'The profile photo is too large.',413);
    requireValue(request.body,'Choose a profile photo.');
    const bytes = new Uint8Array(MAX_PROFILE_PHOTO);
    const reader = request.body.getReader();
    let length = 0;
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (length+value.length>bytes.length) {
        await reader.cancel();
        throw new InputError('The profile photo is too large.',413);
      }
      bytes.set(value,length);
      length+=value.length;
    }
    const data = bytes.subarray(0,length);
    requireValue(data.length>=5 && data[0]===255 && data[1]===216 && data[2]===255 &&
      data.at(-2)===255 && data.at(-1)===217,'The profile photo could not be read.');
    key = 'profile-photos/'+uuid();
    await env.DOCUMENTS.put(key,data);
  }
  const updated = await run(env.DB,'UPDATE people SET photo_key=? WHERE id=? AND photo_key IS ?',key,person.id,person.photo_key);
  if (!updated.meta.changes) {
    await removePhotoObject(env.DOCUMENTS,key);
    throw new InputError('This profile photo changed. Refresh the page and try again.',409);
  }
  await removePhotoObject(env.DOCUMENTS,person.photo_key);
  return response({ok:true});
}
async function uploadDocument(request, env, actor) {
  const length = Number(request.headers.get('Content-Length'));
  const maxBytes = env.maxDocumentBytes ?? MAX_FILE;
  const sizeMessage = 'Choose a file up to '+maxBytes/(1024*1024)+' MB.';
  requireValue(!length || length<=maxBytes+65536,sizeMessage,413);
  requireValue(actor.role!=='staff','Only managers and HR administrators can upload documents.',403);
  const form = await request.formData();
  const personId = form.get('person_id') || null;
  requireValue(personId ? canManage(actor,await findPerson(env.DB,personId)) : actor.role==='admin',
    'You cannot upload to this document library.',403);
  const file = form.get('file');
  const title = field(form.get('title'),100,'Document title');
  const category = form.get('category');
  requireValue(CATEGORIES.includes(category),'Select a document category.');
  requireValue(file && typeof file==='object' && file.size>0 && file.size<=maxBytes &&
    /\.(pdf|docx|xlsx|pptx|txt|csv|png|jpe?g)$/i.test(file.name),
    'Choose a PDF, modern Office file, text file or image up to '+maxBytes/(1024*1024)+' MB.');
  const filename = file.name.replace(/[\x00-\x1f\x7f]/g,'').slice(0,180);
  const id = uuid();
  await env.DOCUMENTS.put(id,await file.arrayBuffer());
  try {
    await run(env.DB,`INSERT INTO document(id,person_id,title,category,filename,bytes,shared,uploaded_at,uploaded_by)
      VALUES(?,?,?,?,?,?,?,?,?)`,id,personId,title,category,filename,file.size,
      Number(!personId || form.get('shared')==='true'),now(),actor.id);
  } catch (error) {
    await env.DOCUMENTS.delete(id);
    throw error;
  }
  return {};
}
async function fileAccess(request, env, actor, id) {
  const entry = await one(env.DB,'SELECT * FROM document WHERE id=?',id);
  requireValue(entry,'Document not found.',404);
  const person = entry.person_id ? await findPerson(env.DB,entry.person_id) : null;
  const edit = person ? canManage(actor,person) : actor.role==='admin';
  if (request.method==='DELETE') {
    requireValue(edit,'You cannot delete this document.',403);
    await env.DOCUMENTS.delete(id);
    await run(env.DB,'DELETE FROM document WHERE id=?',id);
    return response({ok:true});
  }
  requireValue(request.method==='GET','Method not allowed.',405);
  requireValue(!person || edit || (person.id===actor.id && entry.shared),'Document not found.',404);
  const object = await env.DOCUMENTS.get(id);
  requireValue(object,'File not found.',404);
  return response(object.body,200,'application/octet-stream',{
    'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(entry.filename).replace(/['()]/g,c=>'%'+c.charCodeAt(0).toString(16)),
    'Content-Length':String(object.size)
  });
}

function offsetDate(day, offset) {
  return new Date(Date.parse(day) + offset * DAYS).toISOString().slice(0,10);
}
function mondayOf(day) {
  return offsetDate(day,-((new Date(day).getUTCDay()+6)%7));
}
async function timesheet(db, actor, params) {
  const currentWeek = mondayOf(today());
  const week = params.has('week') ? date(params.get('week'),'week starting date') : currentWeek;
  requireValue(week===mondayOf(week) && week<=currentWeek,'Select a Monday on or before the current week.');
  let access = {filter:'p.id=?',args:[actor.id]};
  if (actor.role==='admin') access = {filter:'1=1',args:[]};
  if (actor.role==='manager') access = {filter:"(p.id=? OR p.role='staff')",args:[actor.id]};
  const lastDay = offsetDate(week,6);
  const weekReviews = ()=>all(db,`SELECT w.person_id,w.revision,w.approved_at,u.name AS approver FROM time_week w
    JOIN people p ON p.id=w.person_id LEFT JOIN people u ON u.id=w.approved_by
    WHERE ${access.filter} AND w.week_start=? ORDER BY w.person_id`,...access.args,week);
  const beforeReviews = await weekReviews();
  const [team,shifts,lateness,issues] = await Promise.all([
    all(db,`SELECT p.id,p.name,p.role,p.active FROM people p WHERE ${access.filter}
      ORDER BY p.active DESC,p.name`,...access.args),
    reviewedShifts(db,`${access.filter} AND (s.work_date BETWEEN ? AND ? OR s.ended_at IS NULL)`,[...access.args,week,lastDay]),
    all(db,`SELECT l.id,l.person_id,p.name,l.work_date,l.scheduled_minute,l.arrival_minute,l.shift_id,
        l.arrival_minute-l.scheduled_minute AS minutes_late,u.name AS recorded_by
      FROM staff_lateness l JOIN people p ON p.id=l.person_id JOIN people u ON u.id=l.updated_by
      WHERE ${access.filter} AND l.work_date BETWEEN ? AND ?
      ORDER BY l.work_date DESC,l.scheduled_minute DESC,p.name`,...access.args,week,lastDay),
    all(db,`SELECT i.*,p.name,u.name AS reviewer FROM time_issue i JOIN people p ON p.id=i.person_id
      LEFT JOIN people u ON u.id=i.resolved_by
      WHERE ${access.filter} AND i.work_date BETWEEN ? AND ? ORDER BY i.created_at DESC`,...access.args,week,lastDay)
  ]);
  const reviews = await weekReviews();
  requireValue(JSON.stringify(beforeReviews)===JSON.stringify(reviews),'Timesheets changed while loading. Refresh to see the latest version.',409);
  return {week,currentWeek,team,shifts,lateness,issues,reviews};
}
async function clockAction(db, actor, body) {
  const stamp = now();
  const open = 'ended_at IS NULL';
  const openShift = open+' AND correction_id IS NULL';
  const shiftId = field(body.shiftId,36,'Shift reference',true);
  let result;
  let conflict;
  switch (body.action) {
    case 'clock-in':
      result = await run(db,`INSERT INTO time_shift(id,person_id,work_date,started_at)
        SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM time_shift WHERE person_id=? AND ${openShift})`,
        uuid(),actor.id,localDate(stamp),stamp,actor.id);
      conflict = 'You already have a shift in progress.';
      break;
    case 'clock-out':
      result = await run(db,`UPDATE time_shift SET ended_at=? WHERE id=? AND person_id=? AND ${openShift}
        AND NOT EXISTS (SELECT 1 FROM time_break WHERE shift_id=? AND ${open})`,
        stamp,shiftId,actor.id,shiftId);
      conflict = 'Finish any open break or lunch before clocking out. If the shift is already closed, refresh the time clock.';
      break;
    case 'start-break':
      requireValue(['break','lunch'].includes(body.kind),'Select break or lunch.');
      result = await run(db,`INSERT INTO time_break(id,shift_id,kind,started_at)
        SELECT ?,id,?,? FROM time_shift WHERE id=? AND person_id=? AND ${openShift}
        AND NOT EXISTS (SELECT 1 FROM time_break WHERE shift_id=? AND ${open})`,
        uuid(),body.kind,stamp,shiftId,actor.id,shiftId);
      conflict = 'A shift must be open and any existing break or lunch must be finished.';
      break;
    case 'end-break':
      result = await run(db,`UPDATE time_break SET ended_at=? WHERE id=? AND shift_id=? AND ${open}
        AND EXISTS (SELECT 1 FROM time_shift WHERE id=? AND person_id=? AND ${openShift})`,
        stamp,field(body.breakId,36,'Break reference'),shiftId,shiftId,actor.id);
      conflict = 'That break or lunch has already ended or cannot be updated.';
      break;
    default:
      throw new InputError('Select a valid clock action.');
  }
  requireValue(result.meta.changes,conflict,409);
  return {};
}

function clockMinute(stamp) {
  const localTime = new Intl.DateTimeFormat('en-GB',{
    timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).format(new Date(stamp));
  return minuteOfDay(localTime,'clock-in time');
}
function canRecordLateness(actor, person) {
  return actor.role==='admin' || (actor.role==='manager' && person.role==='staff');
}
async function profileLateness(db, actor, params) {
  const id = params.get('person') || actor.id;
  const person = id===actor.id ? actor : await findPerson(db,id);
  requireValue(person.id===actor.id || canManage(actor,person) || canRecordLateness(actor,person),'You cannot view this attendance history.',403);
  const policy = await readPolicy(db);
  const year = Number(params.get('year') || yearOf(today(),policy.firstMonth));
  requireValue(Number.isInteger(year) && year>=2000 && year<=2099,'Enter a valid leave year.');
  const firstMonth = String(policy.firstMonth).padStart(2,'0');
  return all(db,`SELECT id,work_date,scheduled_minute,arrival_minute,arrival_minute-scheduled_minute AS minutes_late
    FROM staff_lateness WHERE person_id=? AND work_date>=? AND work_date<?
    ORDER BY work_date DESC,scheduled_minute DESC`,id,`${year}-${firstMonth}-01`,`${year+1}-${firstMonth}-01`);
}
async function saveLateness(db, actor, body) {
  requireValue(actor.role!=='staff','Only managers or HR can record lateness.',403);
  const prior = body.id ? await one(db,'SELECT * FROM staff_lateness WHERE id=?',body.id) : null;
  requireValue(!body.id || prior,'Lateness record not found.',404);
  const person = await findPerson(db,prior?.person_id || body.person_id || '');
  requireValue(canRecordLateness(actor,person),'You cannot record lateness for this profile.',403);

  const shiftId = prior ? prior.shift_id : field(body.shift_id,36,'Shift reference',true) || null;
  const shift = shiftId ? await one(db,'SELECT * FROM reviewed_shift WHERE id=? AND person_id=?',shiftId,person.id) : null;
  requireValue(!shiftId || shift,'Choose a shift belonging to this staff member.',400);

  const workDate = shift?.work_date || date(body.work_date,'work date');
  const scheduled = minuteOfDay(body.scheduled_start,'scheduled start');
  const arrival = shift ? clockMinute(shift.started_at) : minuteOfDay(body.actual_arrival,'actual arrival');
  const stamp = now();
  const currentDate = localDate(stamp);
  requireValue(workDate<currentDate || (workDate===currentDate && arrival<=clockMinute(stamp)),
    'Enter an arrival that has already happened.');
  requireValue(arrival>scheduled,'Actual arrival must be after the scheduled start.');

  const id = prior?.id || uuid();
  const result = await run(db,`INSERT INTO staff_lateness(
      id,person_id,work_date,scheduled_minute,arrival_minute,shift_id,updated_by,updated_at)
    SELECT ?,?,?,?,?,?,?,?
    WHERE NOT EXISTS (SELECT 1 FROM staff_lateness WHERE id<>? AND
      ((person_id=? AND work_date=? AND scheduled_minute=?) OR shift_id=?))
    ON CONFLICT(id) DO UPDATE SET work_date=excluded.work_date,scheduled_minute=excluded.scheduled_minute,
      arrival_minute=excluded.arrival_minute,updated_by=excluded.updated_by,updated_at=excluded.updated_at`,
    id,person.id,workDate,scheduled,arrival,shiftId,actor.id,stamp,
    id,person.id,workDate,scheduled,shiftId);
  requireValue(result.meta.changes,'Lateness is already recorded for this shift or scheduled start.',409);
  return {};
}

function canReviewTime(actor,person) {
  return actor.id!==person.id && (actor.role==='admin' || actor.role==='manager' && person.role==='staff');
}
function weekInput(value) {
  const week = date(value,'week starting date');
  requireValue(week===mondayOf(week) && week<=mondayOf(today()),'Select a Monday on or before the current week.');
  return week;
}
async function timeWeek(db,id,day) {
  return await one(db,'SELECT revision,approved_at FROM time_week WHERE person_id=? AND week_start=?',id,mondayOf(day)) ||
    {revision:0,approved_at:null};
}
async function editableWeek(db,id,day) {
  const week = await timeWeek(db,id,day);
  requireValue(!week.approved_at,'Reopen the approved week before making changes.',409);
  return week;
}
async function reviewedShifts(db,filter,args) {
  const punches = await all(db,`SELECT s.id,s.person_id,s.work_date,s.started_at,s.ended_at,s.correction_id,
      b.id AS break_id,b.kind AS break_kind,b.started_at AS break_start,b.ended_at AS break_end
    FROM reviewed_shift s JOIN people p ON p.id=s.person_id LEFT JOIN reviewed_break b ON b.shift_id=s.id
    WHERE ${filter} ORDER BY s.started_at DESC,s.id,b.started_at,b.id`,...args);
  const grouped = new Map();
  for (const row of punches) {
    if (!grouped.has(row.id)) grouped.set(row.id,{
      id:row.id,person_id:row.person_id,work_date:row.work_date,started_at:row.started_at,
      ended_at:row.ended_at,correction_id:row.correction_id,breaks:[]
    });
    if (row.break_id) grouped.get(row.id).breaks.push({
      id:row.break_id,kind:row.break_kind,started_at:row.break_start,ended_at:row.break_end
    });
  }
  return [...grouped.values()];
}
async function fileTimeIssue(db,actor,body) {
  const shiftId = field(body.shift_id,36,'Shift reference',true) || null;
  const shift = shiftId ? await one(db,'SELECT person_id,work_date FROM time_shift WHERE id=?',shiftId) : null;
  requireValue(!shiftId || shift?.person_id===actor.id,'Choose one of your own shifts.',403);
  const workDate = shift?.work_date || date(body.work_date,'work date');
  requireValue(workDate<=today(),'Choose a date on or before today.');
  const reason = field(body.reason,500,'Correction details');
  await editableWeek(db,actor.id,workDate);
  const result = await run(db,`INSERT INTO time_issue(id,person_id,work_date,shift_id,reason,created_at)
    SELECT ?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM time_issue WHERE person_id=? AND work_date=?
      AND shift_id IS ? AND status='Pending')`,uuid(),actor.id,workDate,shiftId,reason,now(),actor.id,workDate,shiftId);
  requireValue(result.meta.changes,'A correction is already pending for this shift or date.',409);
  return {};
}
async function declineTimeIssue(db,actor,body) {
  const issue = await one(db,'SELECT * FROM time_issue WHERE id=?',body.id || '');
  requireValue(issue,'Correction request not found.',404);
  const person = await findPerson(db,issue.person_id);
  requireValue(canReviewTime(actor,person),'You cannot review this request.',403);
  await editableWeek(db,person.id,issue.work_date);
  const result = await run(db,`UPDATE time_issue SET status='Declined',resolved_by=?,resolved_at=?,resolution=?
    WHERE id=? AND status='Pending'`,actor.id,now(),field(body.reason,500,'Reason'),issue.id);
  requireValue(result.meta.changes,'This request has already been reviewed.',409);
  return {};
}
const londonStamp = new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',
  hour:'2-digit',minute:'2-digit',hourCycle:'h23'
});
function londonInput(stamp) {
  return londonStamp.format(new Date(stamp)).replace(' ','T');
}
function correctedStamp(value,old,occurrence) {
  requireValue(typeof value==='string' && /^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value),'Enter valid dates and times.');
  if (old && londonInput(old)===value && !occurrence) return old;
  const ms = Date.parse(value+'Z');
  requireValue(Number.isFinite(ms),'Enter valid dates and times.');
  const matches = [ms-3600000,ms].map(value=>new Date(value).toISOString()).filter(stamp=>londonInput(stamp)===value);
  requireValue(matches.length,'That time does not exist in UK local time. Check the clock change.');
  requireValue(matches.length===1 || ['first','second'].includes(occurrence),
    'That UK time occurs twice during the clock change. Select its first or second occurrence.');
  return matches[occurrence==='second'&&matches.length===2?1:0];
}
async function correctTimeShift(db,actor,body) {
  const shiftId = field(body.shift_id,36,'Shift reference',true) || null;
  const issueId = field(body.issue_id,36,'Request reference',true) || null;
  const issue = issueId ? await one(db,'SELECT * FROM time_issue WHERE id=?',issueId) : null;
  requireValue(!issueId || issue?.status==='Pending','The correction request is no longer pending.',409);
  const id = shiftId || issue?.shift_id || null;
  const shift = id ? (await reviewedShifts(db,'s.id=?',[id]))[0] : null;
  requireValue(!id || shift,'Shift not found.',404);
  const person = await findPerson(db,shift?.person_id || issue?.person_id || body.person_id || '');
  requireValue(canReviewTime(actor,person),'You cannot correct this timesheet.',403);
  const workDate = shift?.work_date || issue?.work_date || date(body.work_date,'work date');
  requireValue(!issue || (issue.person_id===person.id && issue.work_date===workDate &&
    (!issue.shift_id || issue.shift_id===id)),'Choose a shift matching the request.',400);
  const week = await editableWeek(db,person.id,workDate);
  requireValue(Number.isSafeInteger(body.revision) && body.revision===week.revision,
    'This timesheet changed. Refresh and review it before saving.',409);
  const reason = field(body.reason,500,'Correction reason');
  const start = correctedStamp(body.start,shift?.started_at,body.start_occurrence);
  const end = correctedStamp(body.end,shift?.ended_at,body.end_occurrence);
  requireValue(localDate(start)===workDate && end>start && end<=now() && Date.parse(end)-Date.parse(start)<=DAYS,
    'The shift must start on the work date, end in the past and last no more than 24 hours.');
  requireValue(Array.isArray(body.breaks) && body.breaks.length<=30,'Enter up to 30 breaks.');
  const breaks = body.breaks.map(pause=>{
    requireValue(pause && ['break','lunch'].includes(pause.kind),'Choose break or lunch.');
    const old = shift?.breaks.find(row=>row.id===pause.id);
    const started_at = correctedStamp(pause.start,old?.started_at,pause.start_occurrence);
    const ended_at = correctedStamp(pause.end,old?.ended_at,pause.end_occurrence);
    requireValue(started_at>=start && ended_at>started_at && ended_at<=end,'Each break must fit within the shift.');
    return {kind:pause.kind,started_at,ended_at};
  }).sort((a,b)=>a.started_at.localeCompare(b.started_at));
  requireValue(breaks.every((row,i)=>!i || breaks[i-1].ended_at<=row.started_at),'Breaks and lunches must not overlap.');
  const before = shift && {started_at:shift.started_at,ended_at:shift.ended_at,breaks:shift.breaks};
  const after = {started_at:start,ended_at:end,breaks};
  const other = await one(db,`SELECT id FROM reviewed_shift WHERE person_id=? AND id IS NOT ?
    AND started_at<? AND (ended_at IS NULL OR ended_at>?) LIMIT 1`,person.id,id,end,start);
  requireValue(!other,'These times overlap another shift for this employee.',409);
  const result = await run(db,`INSERT INTO time_correction(id,shift_id,person_id,work_date,actor_id,created_at,reason,before_json,after_json,issue_id)
    SELECT ?,?,?,?,?,?,?,?,?,?
    WHERE COALESCE((SELECT revision FROM time_week WHERE person_id=? AND week_start=? AND approved_at IS NULL),0)=?
      AND NOT EXISTS(SELECT 1 FROM time_week WHERE person_id=? AND week_start=? AND approved_at IS NOT NULL)
      AND (? IS NULL OR EXISTS(SELECT 1 FROM time_issue WHERE id=? AND status='Pending'))
      AND NOT EXISTS(SELECT 1 FROM reviewed_shift WHERE person_id=? AND id IS NOT ?
        AND started_at<? AND (ended_at IS NULL OR ended_at>?))`,
    uuid(),id || uuid(),person.id,workDate,actor.id,now(),reason,before?JSON.stringify(before):null,JSON.stringify(after),issueId,
    person.id,mondayOf(workDate),body.revision,person.id,mondayOf(workDate),issueId,issueId,person.id,id,end,start);
  requireValue(result.meta.changes,'This timesheet changed. Refresh and review it before saving.',409);
  return {};
}
async function reviewTimeWeek(db,actor,body) {
  requireValue(actor.role!=='staff','Only managers or HR can approve timesheets.',403);
  const person = await findPerson(db,body.person_id || '');
  requireValue(canReviewTime(actor,person),'You cannot approve this timesheet.',403);
  const week = weekInput(body.week);
  const record = await timeWeek(db,person.id,week);
  requireValue(Number.isSafeInteger(body.revision) && body.revision===record.revision,
    'This timesheet changed. Refresh and review it first.',409);
  let result;
  if (body.action==='reopen') {
    requireValue(record.approved_at,'This week is already open.',409);
    result = await run(db,`UPDATE time_week SET approved_by=NULL,approved_at=NULL,snapshot=NULL,revision=revision+1
      WHERE person_id=? AND week_start=? AND revision=? AND approved_at IS NOT NULL`,person.id,week,body.revision);
  } else {
    requireValue(body.action==='approve','Choose a valid review action.');
    requireValue(week<mondayOf(today()),'Approve the timesheet after the week ends.');
    requireValue(!record.approved_at,'This week is already approved.',409);
    const rows = await reviewedShifts(db,'s.person_id=? AND s.work_date BETWEEN ? AND ?',[person.id,week,offsetDate(week,6)]);
    requireValue(rows.length && rows.every(row=>row.ended_at && row.breaks.every(pause=>pause.ended_at)),
      'Add any missing shifts and resolve open clock-ins or breaks before approval.',409);
    result = await run(db,`UPDATE time_week SET approved_by=?,approved_at=?,snapshot=?,revision=revision+1
      WHERE person_id=? AND week_start=? AND revision=? AND approved_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM time_issue WHERE person_id=? AND work_date BETWEEN ? AND ? AND status='Pending')`,
      actor.id,now(),JSON.stringify(rows),person.id,week,body.revision,person.id,week,offsetDate(week,6));
  }
  requireValue(result.meta.changes,'Resolve pending corrections or refresh the timesheet before trying again.',409);
  return {};
}
function csvValue(value) {
  let text = String(value ?? '');
  if (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
async function exportTimeWeek(db,actor,params) {
  requireValue(actor.role!=='staff','Only managers or HR can export approved timesheets.',403);
  const week = weekInput(params.get('week'));
  const id = params.get('person') || null;
  const results = await all(db,`SELECT p.name,p.email,w.snapshot,w.approved_at,a.name AS approver
    FROM time_week w JOIN people p ON p.id=w.person_id JOIN people a ON a.id=w.approved_by
    WHERE w.week_start=? AND w.approved_at IS NOT NULL AND (? IS NULL OR p.id=?)
    AND (?='admin' OR p.role='staff' OR p.id=?) ORDER BY p.name`,week,id,id,actor.role,actor.id);
  requireValue(results.length,'There are no approved timesheets to export for this selection.',404);
  const headings = ['Employee','Work email','Week starting','Work date','Clock in (UK)','Clock out (UK)',
    'Break minutes','Lunch minutes','Worked minutes','Worked hours','Approved by','Approved at (UK)'];
  const minutes = (start,end)=>(Date.parse(end)-Date.parse(start))/60000;
  const lines = results.flatMap(person=>JSON.parse(person.snapshot).map(row=>{
    const sum = kind=>row.breaks.filter(pause=>pause.kind===kind)
      .reduce((total,pause)=>total+minutes(pause.started_at,pause.ended_at),0);
    const breaks = sum('break'), lunch = sum('lunch');
    const worked = Math.max(0,minutes(row.started_at,row.ended_at)-breaks-lunch);
    return [person.name,person.email,week,row.work_date,londonInput(row.started_at),londonInput(row.ended_at),
      breaks.toFixed(2),lunch.toFixed(2),worked.toFixed(2),(worked/60).toFixed(4),person.approver,londonInput(person.approved_at)];
  }));
  return response('\uFEFF'+[headings,...lines].map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n',
    200,'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="timesheets-'+week+'.csv"'});
}
async function timeCorrectionHistory(db,actor,params) {
  const shift = await one(db,'SELECT person_id FROM time_shift WHERE id=?',params.get('shift') || '');
  requireValue(shift,'Shift not found.',404);
  const person = await findPerson(db,shift.person_id);
  requireValue(actor.id===person.id || canReviewTime(actor,person),'You cannot view this shift history.',403);
  const rows = await all(db,`SELECT c.created_at,c.reason,c.before_json,c.after_json,p.name
    FROM time_correction c JOIN people p ON p.id=c.actor_id WHERE c.shift_id=?
    ORDER BY c.created_at DESC,c.rowid DESC`,params.get('shift'));
  return rows.map(row=>({created_at:row.created_at,reason:row.reason,name:row.name,
    before:JSON.parse(row.before_json),after:JSON.parse(row.after_json)}));
}

const actions = {
  '/api/people':savePerson, '/api/people/import-details':importStaffDetails, '/api/allowance':saveAllowance, '/api/policy':savePolicy,
  '/api/leave':requestLeave, '/api/leave/status':decideLeave, '/api/sickness':saveSickness,
  '/api/meetings':saveMeeting, '/api/timesheets':clockAction, '/api/profile/contact':saveContact,
  '/api/timesheets/lateness':saveLateness, '/api/timesheets/issue':fileTimeIssue,
  '/api/timesheets/issue/decline':declineTimeIssue, '/api/timesheets/correction':correctTimeShift,
  '/api/timesheets/review':reviewTimeWeek
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method==='GET') {
      if (path==='/' || path==='/demo') return response(PAGE,200,'text/html; charset=utf-8');
      if (path==='/bank-holidays.json') return response(BANK_HOLIDAYS);
      if (path==='/style.css') return response(CSS,200,'text/css; charset=utf-8');
      if (path==='/coalesce-group-logo.webp') return response(COALESCE_LOGO,200,'image/webp');
      if (path==='/fonts/OFL-Poppins.txt') return response(POPPINS_LICENSE,200,'text/plain; charset=utf-8');
      const font = /^\/fonts\/(poppins-[4-8]00\.woff2)$/.exec(path);
      if (font) {
        const bytes = Uint8Array.from(atob(POPPINS_FONTS[font[1]]),character=>character.charCodeAt(0));
        return response(bytes,200,'font/woff2',{'Cache-Control':'public, max-age=86400'});
      }
      if (path==='/app.js') return response(CLIENT,200,'text/javascript; charset=utf-8');
    }
    if (!path.startsWith('/api/')) return response({error:'Page not found.'},404);
    try {
      if (request.method!=='GET') {
        requireValue(request.headers.get('Origin')===url.origin,'Open Team HUB directly to update records.',403);
      }
      requireValue(env.DB && env.DOCUMENTS,'Storage is unavailable. Contact your administrator.',503);
      const actor = await identity(request,env);
      if (path==='/api/state' && request.method==='GET') {
        return response(await snapshot(env.DB,actor,url.searchParams));
      }
      if (path==='/api/allowance/history' && request.method==='GET') {
        return response(await allowanceHistory(env.DB,actor,url.searchParams));
      }
      if (path==='/api/profile/lateness' && request.method==='GET') {
        return response(await profileLateness(env.DB,actor,url.searchParams));
      }
      const photo = /^\/api\/profile\/photo\/([a-z0-9-]+)$/.exec(path);
      if (photo) return await profilePhoto(request,env,actor,photo[1]);
      if (path==='/api/profile/contact' && request.method==='GET') {
        return response(await readContact(env.DB,actor,url.searchParams.get('person')));
      }
      if (path==='/api/time-clock' && request.method==='GET') {
        const [shift] = await reviewedShifts(env.DB,'s.person_id=? AND s.ended_at IS NULL',[actor.id]);
        return response({shift:shift || null});
      }
      if (path==='/api/timesheets' && request.method==='GET') {
        return response(await timesheet(env.DB,actor,url.searchParams));
      }
      if (path==='/api/timesheets/export' && request.method==='GET') {
        return await exportTimeWeek(env.DB,actor,url.searchParams);
      }
      if (path==='/api/timesheets/history' && request.method==='GET') {
        return response(await timeCorrectionHistory(env.DB,actor,url.searchParams));
      }
      const file = /^\/api\/documents\/([a-f0-9-]{36})$/.exec(path);
      if (file) return await fileAccess(request,env,actor,file[1]);
      requireValue(request.method==='POST','Method not allowed.',405);
      if (path==='/api/documents') return response(await uploadDocument(request,env,actor),201);
      requireValue(path==='/api/people/login' || Object.hasOwn(actions,path),'Page not found.',404);
      requireValue(request.headers.get('Content-Type')?.startsWith('application/json'),'Send JSON records.');
      const raw = await request.text();
      requireValue(raw.length<32000,'The record is too large.',413);
      let body;
      try { body=JSON.parse(raw); } catch { throw new InputError('This record could not be read.'); }
      requireValue(body && typeof body==='object' && !Array.isArray(body),'Send a valid record.');
      if (path==='/api/people/login') return response(await enableStaffLogin(env,actor,body));
      return response(await actions[path](env.DB,actor,body));
    } catch (error) {
      if (error instanceof InputError) return response({error:error.message},error.status);
      if (String(error.message).includes('Timesheet week is approved')) {
        return response({error:'Reopen the approved week before making changes.'},409);
      }
      console.error('Team HUB request failed',error.name, path.replace(/[a-f0-9-]{36}/g,'[id]'));
      return response({error:'Team HUB could not complete this request. Try again shortly.'},500);
    }
  }
};
