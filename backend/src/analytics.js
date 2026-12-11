import { db } from './data.js';

const average = (xs) => xs.length ? +(xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(2) : 0;

export function getOverview() {
  const gradeValues = db.grades.map(x=>x.grade);
  const totalLessons = db.attendance.reduce((s,x)=>s+x.lessons_total,0);
  const missed = db.attendance.reduce((s,x)=>s+x.lessons_missed,0);
  const students = db.students.map(s=>studentStats(s.id));
  return {
    students: db.students.length, teachers: db.teachers.length, groups: new Set(db.students.map(s=>s.group)).size,
    averageGrade: average(gradeValues),
    attendanceRate: totalLessons ? +((1-missed/totalLessons)*100).toFixed(1) : 0,
    activityParticipants: new Set(db.participations.map(p=>p.student_id)).size,
    riskCount: students.filter(s=>s.riskLevel==='Повышенный').length,
    gradeDistribution: [2,3,4,5].map(grade=>({grade:String(grade),count:gradeValues.filter(x=>x===grade).length})),
    monthlyTrend: [...new Set(db.attendance.map(x=>x.month))].sort().map(month=>{
      const rows=db.attendance.filter(x=>x.month===month);
      const lessonCount=rows.reduce((s,x)=>s+x.lessons_total,0);
      const absent=rows.reduce((s,x)=>s+x.lessons_missed,0);
      const ids=new Set(db.grades.filter(g=>g.date.startsWith(month)).map(g=>g.student_id));
      const vals=db.grades.filter(g=>g.date.startsWith(month)).map(g=>g.grade);
      return {month,attendance:lessonCount?+((1-absent/lessonCount)*100).toFixed(1):0,averageGrade:average(vals)};
    })
  };
}

export function studentStats(id) {
  const student=db.students.find(s=>s.id===id);
  if(!student) return null;
  const grades=db.grades.filter(g=>g.student_id===id);
  const att=db.attendance.filter(a=>a.student_id===id);
  const behavior=db.behavior.filter(b=>b.student_id===id);
  const parts=db.participations.filter(p=>p.student_id===id);
  const ordered=[...grades].sort((a,b)=>a.date.localeCompare(b.date));
  const split=Math.floor(ordered.length/2);
  const early=average(ordered.slice(0,split).map(x=>x.grade));
  const recent=average(ordered.slice(split).map(x=>x.grade));
  const total=att.reduce((s,x)=>s+x.lessons_total,0);
  const missed=att.reduce((s,x)=>s+x.lessons_missed,0);
  const attendanceRate=total?+((1-missed/total)*100).toFixed(1):100;
  const delta=+(recent-early).toFixed(2);
  const riskPoints=(recent<3.2?1:0)+(attendanceRate<80?1:0)+(behavior.filter(x=>['Замечание','Нарушение дисциплины'].includes(x.type)).length>=3?1:0);
  return {...student,averageGrade:average(grades.map(x=>x.grade)),earlyAverage:early,recentAverage:recent,gradeDelta:delta,attendanceRate,missedLessons:missed,behaviorEvents:behavior.length,activitiesCount:parts.length,riskLevel:riskPoints>=2?'Повышенный':riskPoints===1?'Требует внимания':'Обычный',gradesCount:grades.length};
}

export function getStudents({q='',group='',risk=''}={}) {
  return db.students.map(s=>studentStats(s.id)).filter(s=>
    (!q || `${s.name} ${s.id} ${s.group}`.toLowerCase().includes(q.toLowerCase())) &&
    (!group || s.group===group) && (!risk || s.riskLevel===risk)
  ).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
}

export function getActivityStats() {
  return db.activities.map(a=>{
    const ids=db.participations.filter(p=>p.activity_id===a.id);
    return {...a,participants:ids.length};
  }).sort((a,b)=>b.participants-a.participants);
}

export function getTeacherStats() {
  return db.teachers.map(t=>{
    const grades=db.grades.filter(g=>g.teacher_id===t.id);
    return {...t,gradeCount:grades.length,averageGrade:average(grades.map(g=>g.grade))};
  }).sort((a,b)=>b.averageGrade-a.averageGrade);
}
