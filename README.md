# Team HUB

Private HR workspace for The Coalesce Group. It includes annual leave requests and approvals, holiday allowances, sickness dates and returns, one-to-one records and a document library.
The Netlify pilot build is documented in [Team HUB Staging on Netlify](NETLIFY-STAGING.md). The instructions below also describe the existing Sites deployment.

## Deployment and access

Sites supplies authenticated identity on the Worker request. Never deploy this Worker directly on an origin that allows clients to set the platform identity headers.

The first HR administrator is Darren Bishop, using his Coalesce work email. The bootstrap email can be configured before first use with the `PEOPLE_HUB_ADMIN_EMAIL` Sites runtime setting. Each staff profile links to its authenticated Sites account on its first successful sign-in.

HR administrators set up staff profiles and the matching work email, job title, start date, brand, role, line manager and working days. Staff must also have viewer access to the Site. Every employee has a My Profile page with their employment details, leave allowance, and their own HR records. Managers can view the staff directory, individual profiles and leave balances across the group. Individual leave bookings, sickness, one-to-ones and staff files are scoped to direct reports for line managers. Staff can access their own leave and sickness dates, notes and documents shared with them, and the group library.

Set the leave year start and closure dates in Settings before creating allowances. Add each employee's allowance for the applicable year under Annual leave or People. Staff can request annual leave, a medical appointment or unpaid leave. Medical appointments and unpaid leave can include a same-day time range and never affect holiday balances. Only approved annual leave deducts days, and cancellations release them again. The monthly calendar displays approved time off across the team for managers. It also shows colour-coded types and pending requests when the viewer can access the underlying request. Calendar-only bookings use a generic label, and all request notes stay in the request detail view.

The sample workspace at `/demo` uses fictional records and blocks saves. Files are stored in a private R2 binding, with access checked on every download. Staff records are stored in the D1 binding. The schema lives in `drizzle/`.

## Build

Run `npm run build` to generate the Worker and `npm run validate` to verify the deployment artifact.

## Timesheets

Employees clock in and out on their own account, and start and finish breaks or lunch separately. Each entry uses server time and displays in UK local time. Complete an open break before clocking out. Shifts are attributed to the date they started, including overnight shifts. Weekly totals include completed shifts and deduct breaks and lunches. Line managers can review agent timesheets across the group, and HR administrators can review all staff timesheets. Employees can only write clock events for their own account.

Employees can update their own personal phone, email, address and emergency contact. HR administrators can view and update these details. Line managers have view access for their direct reports. Private contact data is served separately from the staff directory.

Managers can log lateness for agents directly from their staff profile or from Timesheets. HR administrators can log it for any staff member. Enter the scheduled start and either use a recorded shift clock-in or enter the actual arrival. Timesheets calculate minutes late from those two times, and employees can see their own entries. Managers can also see remaining annual leave in the People directory for the selected leave year.

Employees can flag a shift or request a missing shift from Timesheets. Managers can review agents' timesheets across the group, and HR can review other employees. Reviewers can correct shifts, including breaks and lunch, or decline a request with a reason. Corrections retain original punches and record the before and after times, reviewer, date and reason. Reviewers can approve a completed week after it ends and all corrections are resolved, then export approved shifts as CSV. Reopening unlocks the week and removes it from export until reapproval. Reviewers cannot approve or amend their own timesheets.

HR can set the opening annual leave entitlement, credit carry-over from the previous leave year and add or deduct whole or half days. Each change requires a reason and records the editor and totals before and after. Existing allowances stay as the opening amount for their year. Managers and staff can view their authorised balance breakdowns, including pending and approved bookings. Carry-over is entered manually in the receiving year.

The holiday year is 1 April to 31 March. Time-off forms use DD/MM/YYYY. England and Wales bank holidays are bundled from https://www.gov.uk/bank-holidays.json, shown separately on the calendar and excluded from bookable days. Refresh ui/bank-holidays.json as future dates are published, maintaining its firstYear and lastYear coverage. The optional full-time opening preset allows at least 20 bookable days and tops up to 28 days total if the leave year has fewer than eight bank holidays. Apply the preset only for confirmed full-time employees.

For starters part-way through a leave year, HR can use the calculated opening allowance after entering a start date. It uses the fraction of calendar days employed in the leave year and bank holidays on scheduled workdays after the start date. The calculation uses the larger of four bookable weeks or 5.6 weeks less those bank holidays, prorated for the time employed and rounded up to a half-day or quarter-hour. For regular part-time schedules, enter contracted hours per working day and set the allowance unit to Hours. Approved or pending annual leave uses the scheduled hours captured when requested. Existing leave remains in days unless HR changes the unit on a year without active leave or adjustments.
