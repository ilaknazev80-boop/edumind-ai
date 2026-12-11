import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { db } from './data.js';
import { getOverview, getStudents, studentStats, getActivityStats, getTeacherStats } from './analytics.js';

const app=express();
app.use(cors({origin: process.env.FRONTEND_ORIGIN || true}));
app.use(express.json({limit:'1mb'}));

app.get('/api/health',(_req,res)=>res.json({ok:true,service:'EduMind API'}));
app.get('/api/overview',(_req,res)=>res.json(getOverview()));
app.get('/api/students', (req,res)=>res.json(getStudents({q:req.query.q||'',group:req.query.group||'',risk:req.query.risk||''})));
app.get('/api/students/:id',(req,res)=>{
  const student=studentStats(req.params.id);
  if(!student) return res.status(404).json({error:'Студент не найден'});
  const grades=db.grades.filter(g=>g.student_id===req.params.id);
  const behavior=db.behavior.filter(b=>b.student_id===req.params.id);
  const participation=db.participations.filter(p=>p.student_id===req.params.id).map(p=>({...p,activity:db.activities.find(a=>a.id===p.activity_id)?.name}));
  res.json({...student,grades,behavior,participation});
});
app.get('/api/activities',(_req,res)=>res.json(getActivityStats()));
app.get('/api/teachers',(_req,res)=>res.json(getTeacherStats()));

app.post('/api/chat',async(req,res)=>{
  const question=String(req.body.question||'').trim();
  if(!question) return res.status(400).json({error:'Введите вопрос'});
  if(!process.env.REQUESTY_API_KEY) return res.status(503).json({error:'AI не настроен: добавьте REQUESTY_API_KEY в переменные окружения backend.'});
  // Send compact, precomputed data rather than the entire raw database.
  const overview=getOverview();
  const students=getStudents().map(({id,name,group,averageGrade,earlyAverage,recentAverage,gradeDelta,attendanceRate,missedLessons,riskLevel,activitiesCount})=>({id,name,group,averageGrade,earlyAverage,recentAverage,gradeDelta,attendanceRate,missedLessons,riskLevel,activitiesCount}));
  const context={overview,students,activities:getActivityStats(),teachers:getTeacherStats()};
  try {
    const base=(process.env.REQUESTY_BASE_URL||'https://router.requesty.ai/v1').replace(/\/$/,'');
    const response=await fetch(`${base}/chat/completions`,{
      method:'POST',
      headers:{'Authorization':`Bearer ${process.env.REQUESTY_API_KEY}`,'Content-Type':'application/json'},
      body:JSON.stringify({
        model:process.env.REQUESTY_MODEL||'openai/gpt-4o-mini',
        temperature:0.2,
        messages:[
          {role:'system',content:'Ты аналитический помощник учебного заведения. Отвечай по-русски, используй только предоставленный контекст, не выдумывай факты и числа. Если данных недостаточно — прямо скажи. Показывай методику и ограничения. Не принимай решения об отчислении: выявляй факторы риска и рекомендуй проверку человеком. Все данные синтетические.'},
          {role:'user',content:`Данные для анализа (JSON):\n${JSON.stringify(context)}\n\nВопрос: ${question}`}
        ]
      })
    });
    const payload=await response.json();
    if(!response.ok) return res.status(response.status).json({error:payload.error?.message||payload.message||'Ошибка Requesty',details:payload});
    res.json({answer:payload.choices?.[0]?.message?.content||'Модель вернула пустой ответ.'});
  } catch(e) {
    res.status(502).json({error:`Не удалось связаться с Requesty: ${e.message}`});
  }
});

const port=process.env.PORT||4000;
app.listen(port,()=>console.log(`EduMind API listening on ${port}`));
