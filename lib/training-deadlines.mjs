// Pure deadline rules. Inputs are calendar dates (YYYY-MM-DD), not local timestamps.
const DAY = 86400000;
function day(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Invalid calendar date');
  const ms = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value) throw new RangeError('Invalid calendar date');
  return ms / DAY;
}
export function trainingDeadline({courseDueDate=null, enrollmentDueDate=null, completedDate=null, active=true}, today, warningDays=7) {
  const now=day(today);
  if (!Number.isSafeInteger(warningDays) || warningDays<0 || warningDays>365) throw new RangeError('Invalid warning window');
  const course=courseDueDate===null?null:day(courseDueDate);
  const individual=enrollmentDueDate===null?null:day(enrollmentDueDate);
  const completed=completedDate===null?null:day(completedDate);
  if (completed!==null && completed>now) throw new RangeError('Future completion');
  const due=individual??course;
  const dueDate=enrollmentDueDate??courseDueDate;
  if (!active) return {status:'inactive',dueDate,daysRemaining:null};
  if (due===null) return {status:'no_deadline',dueDate:null,daysRemaining:null};
  if (completed!==null) return {status:completed<=due?'completed_on_time':'completed_late',dueDate,daysRemaining:null};
  const daysRemaining=due-now;
  return {status:daysRemaining<0?'overdue':daysRemaining<=warningDays?'due_soon':'on_track',dueDate,daysRemaining};
}
export function summarizeTrainingDeadlines(rows,today,warningDays=7) {
  const counts={inactive:0,no_deadline:0,completed_on_time:0,completed_late:0,overdue:0,due_soon:0,on_track:0};
  for (const row of rows) counts[trainingDeadline(row,today,warningDays).status]++;
  const completed=counts.completed_on_time+counts.completed_late;
  return {...counts,completionOnTimeRate:completed?Math.round(100*counts.completed_on_time/completed):null};
}
