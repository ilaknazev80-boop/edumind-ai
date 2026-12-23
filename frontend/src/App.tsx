import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, Users, GraduationCap, CalendarDays, BrainCircuit,
  Search, Send, Activity, TrendingUp, TrendingDown, ChevronRight,
  AlertTriangle, BookOpen, LoaderCircle
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis,
  Tooltip, BarChart, Bar
} from 'recharts';

import studentsDb from './data/students.json';
import teachersDb from './data/teachers.json';
import gradesDb from './data/grades.json';
import attendanceDb from './data/attendance.json';
import behaviorDb from './data/behavior.json';
import activitiesDb from './data/activities.json';
import participationsDb from './data/participations.json';

type Overview = {
  students: number;
  teachers: number;
  groups: number;
  averageGrade: number;
  attendanceRate: number;
  activityParticipants: number;
  riskCount: number;
  monthlyTrend: { month: string; attendance: number; averageGrade: number }[];
  gradeDistribution: { grade: string; count: number }[];
};

type Student = {
  id: string;
  name: string;
  group: string;
  averageGrade: number;
  gradeDelta: number;
  attendanceRate: number;
  missedLessons: number;
  riskLevel: string;
  activitiesCount: number;
};

type ActivityItem = {
  id: string;
  name: string;
  category: string;
  date: string;
  participants: number;
};

type Teacher = {
  id: string;
  name: string;
  department: string;
  subjects: string[];
  experience_years: number;
  averageGrade: number;
  gradeCount: number;
};

const studentsData: any[] = studentsDb as any[];
const teachersData: any[] = teachersDb as any[];
const gradesData: any[] = gradesDb as any[];
const attendanceData: any[] = attendanceDb as any[];
const behaviorData: any[] = behaviorDb as any[];
const activitiesData: any[] = activitiesDb as any[];
const participationsData: any[] = participationsDb as any[];

const fmt = (value: number) =>
  new Intl.NumberFormat('ru-RU').format(value);

const average = (values: number[]) =>
  values.length
    ? +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)
    : 0;

const REQUESTY_URL = 'https://router.requesty.ai/v1/chat/completions';
const REQUESTY_API_KEY = import.meta.env.VITE_REQUESTY_API_KEY as string | undefined;

// Бесплатные модели Requesty. Перебираются по порядку, если провайдер отвечает 429/5xx.
const MODELS = [
  'nvidia/nemotron-3-super-120b-a12b',
  'nvidia/nemotron-3-nano-30b-a3b',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'google/gemma-4-31b-it'
];

const SYSTEM_PROMPT =
  'Ты аналитический помощник учебного заведения. Отвечай по-русски, кратко и по делу, ' +
  'используй только предоставленные данные, не выдумывай факты и числа. ' +
  'Если данных недостаточно — прямо скажи. Не принимай решения об отчислении: ' +
  'выявляй факторы риска и рекомендуй проверку человеком. Все данные синтетические.';

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

function studentStats(student: any): Student {
  const grades = gradesData.filter(g => g.student_id === student.id);
  const attendance = attendanceData.filter(a => a.student_id === student.id);
  const behavior = behaviorData.filter(b => b.student_id === student.id);

  const ordered = [...grades].sort((a, b) => a.date.localeCompare(b.date));
  const split = Math.floor(ordered.length / 2);

  const early = average(ordered.slice(0, split).map(x => x.grade));
  const recent = average(ordered.slice(split).map(x => x.grade));

  const total = attendance.reduce((sum, x) => sum + x.lessons_total, 0);
  const missed = attendance.reduce((sum, x) => sum + x.lessons_missed, 0);

  const attendanceRate = total
    ? +((1 - missed / total) * 100).toFixed(1)
    : 100;

  const riskPoints =
    (recent < 3.2 ? 1 : 0) +
    (attendanceRate < 80 ? 1 : 0) +
    (behavior.filter(x =>
      ['Замечание', 'Нарушение дисциплины'].includes(x.type)
    ).length >= 3 ? 1 : 0);

  return {
    ...student,
    averageGrade: average(grades.map(x => x.grade)),
    gradeDelta: +(recent - early).toFixed(2),
    attendanceRate,
    missedLessons: missed,
    activitiesCount: participationsData.filter(
      p => p.student_id === student.id
    ).length,
    riskLevel:
      riskPoints >= 2
        ? 'Повышенный'
        : riskPoints === 1
          ? 'Требует внимания'
          : 'Обычный'
  };
}

const studentsAll = studentsData.map(studentStats);

const gradeValues = gradesData.map(x => x.grade);

const totalLessons = attendanceData.reduce(
  (sum, x) => sum + x.lessons_total, 0
);

const missedLessons = attendanceData.reduce(
  (sum, x) => sum + x.lessons_missed, 0
);

const months = [...new Set(attendanceData.map(x => x.month))].sort();

const overviewData: Overview = {
  students: studentsData.length,
  teachers: teachersData.length,
  groups: new Set(studentsData.map(s => s.group)).size,
  averageGrade: average(gradeValues),
  attendanceRate: totalLessons
    ? +((1 - missedLessons / totalLessons) * 100).toFixed(1)
    : 0,
  activityParticipants: new Set(
    participationsData.map(p => p.student_id)
  ).size,
  riskCount: studentsAll.filter(
    s => s.riskLevel === 'Повышенный'
  ).length,
  gradeDistribution: [2, 3, 4, 5].map(grade => ({
    grade: String(grade),
    count: gradeValues.filter(x => x === grade).length
  })),
  monthlyTrend: months.map(month => {
    const rows = attendanceData.filter(x => x.month === month);
    const total = rows.reduce((sum, x) => sum + x.lessons_total, 0);
    const missed = rows.reduce((sum, x) => sum + x.lessons_missed, 0);

    return {
      month,
      attendance: total
        ? +((1 - missed / total) * 100).toFixed(1)
        : 0,
      averageGrade: average(
        gradesData
          .filter(g => g.date.startsWith(month))
          .map(g => g.grade)
      )
    };
  })
};

const activitiesAll: ActivityItem[] = activitiesData
  .map(a => ({
    ...a,
    participants: participationsData.filter(
      p => p.activity_id === a.id
    ).length
  }))
  .sort((a, b) => b.participants - a.participants);

const teachersAll: Teacher[] = teachersData.map(t => {
  const grades = gradesData.filter(g => g.teacher_id === t.id);

  return {
    ...t,
    gradeCount: grades.length,
    averageGrade: average(grades.map(g => g.grade))
  };
});

// Компактный контекст для ИИ: строки через «|» вместо JSON — в 3–4 раза меньше токенов.
const AI_CONTEXT = [
  `ОБЗОР: студентов ${overviewData.students}, преподавателей ${overviewData.teachers}, групп ${overviewData.groups}, ` +
    `средний балл ${overviewData.averageGrade}, посещаемость ${overviewData.attendanceRate}%, ` +
    `участников мероприятий ${overviewData.activityParticipants}, в зоне риска ${overviewData.riskCount}.`,
  `ОЦЕНКИ (балл: количество): ${overviewData.gradeDistribution.map(g => `${g.grade}: ${g.count}`).join(', ')}`,
  `ПО МЕСЯЦАМ (месяц|посещаемость %|средний балл):\n` +
    overviewData.monthlyTrend.map(m => `${m.month}|${m.attendance}|${m.averageGrade}`).join('\n'),
  `СТУДЕНТЫ (id|имя|группа|средний балл|динамика оценок|посещаемость %|пропусков|уровень риска|мероприятий):\n` +
    studentsAll
      .map(s => `${s.id}|${s.name}|${s.group}|${s.averageGrade}|${s.gradeDelta}|${s.attendanceRate}|${s.missedLessons}|${s.riskLevel}|${s.activitiesCount}`)
      .join('\n'),
  `МЕРОПРИЯТИЯ (id|название|категория|дата|участников):\n` +
    activitiesAll.map(a => `${a.id}|${a.name}|${a.category}|${a.date}|${a.participants}`).join('\n'),
  `ПРЕПОДАВАТЕЛИ (id|имя|кафедра|дисциплины|стаж лет|средний балл|оценок выставлено):\n` +
    teachersAll
      .map(t => `${t.id}|${t.name}|${t.department}|${t.subjects.join(', ')}|${t.experience_years}|${t.averageGrade}|${t.gradeCount}`)
      .join('\n')
].join('\n\n');

async function callRequesty(question: string): Promise<string> {
  let lastError = 'неизвестная ошибка';

  for (const model of MODELS) {
    // две попытки на модель: при 429 ждём и пробуем ещё раз, потом идём к следующей модели
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(REQUESTY_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${REQUESTY_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model,
            temperature: 0.2,
            max_tokens: 1200,
            messages: [
              { role: 'system', content: `${SYSTEM_PROMPT}\n\nДАННЫЕ:\n${AI_CONTEXT}` },
              { role: 'user', content: question }
            ]
          })
        });

        const data = await response.json().catch(() => ({}));

        if (response.ok) {
          const text = data.choices?.[0]?.message?.content;
          if (text && String(text).trim()) return String(text).trim();
          lastError = `${model}: пустой ответ`;
          break; // пустой ответ — сразу следующая модель
        }

        lastError = `${model}: ${data.error?.message || data.message || `HTTP ${response.status}`}`;

        // 401/403 — проблема с ключом, перебирать модели бессмысленно
        if (response.status === 401 || response.status === 403) {
          throw new Error(lastError);
        }
        // 429 и 5xx — подождать и повторить / перейти к следующей модели
        if (attempt === 0) await sleep(1500);
      } catch (err: any) {
        if (err?.message === lastError) throw err;
        lastError = `${model}: ${err?.message || 'сетевая ошибка'}`;
        break;
      }
    }
  }

  throw new Error(`Все бесплатные модели сейчас недоступны. Последняя ошибка: ${lastError}`);
}

function renderInline(text: string): React.ReactNode[] {
  const pattern = /(\\*\\*[^*]+\\*\\*|\\*[^*]+\\*|`[^`]+`)/g;
  return text.split(pattern).filter(Boolean).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>;
    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
}

function MessageContent({ text }: { text: string }) {
  const lines = text.replace(/\\r/g, '').split('\\n');
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length) {
      blocks.push(<ul key={'list-' + blocks.length}>{list.map((item, i) => <li key={i}>{renderInline(item)}</li>)}</ul>);
      list = [];
    }
  };
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (!line) { flushList(); return; }
    const bullet = line.match(/^(?:[-*•]|\\d+[.)])\\s+(.+)$/);
    if (bullet) { list.push(bullet[1]); return; }
    flushList();
    const heading = line.match(/^#{1,3}\\s+(.+)$/);
    if (heading) blocks.push(<h4 key={index}>{renderInline(heading[1])}</h4>);
    else blocks.push(<p key={index}>{renderInline(line.replace(/^[-*]+\\s*/, ''))}</p>);
  });
  flushList();
  return <div className='message-content'>{blocks}</div>;
}

export default function App() {
  const [page, setPage] = useState('overview');
  const [overview, setOverview] = useState<Overview | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [risk, setRisk] = useState('');
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);

  const [messages, setMessages] = useState<{ role: string; text: string }[]>([
    {
      role: 'assistant',
      text: 'Здравствуйте! Я «Вектор успеваемости». Могу анализировать успеваемость, посещаемость, поведение, активность студентов и преподавательские показатели. Задайте вопрос по демонстрационной базе.'
    }
  ]);

  const reload = () => {
    setLoading(true);
    setOverview(overviewData);
    setStudents(studentsAll);
    setActivities(activitiesAll);
    setTeachers(teachersAll);
    setError('');
    setLoading(false);
  };

  useEffect(() => {
    reload();
  }, []);

  const filtered = useMemo(
    () => students.filter(s =>
      (!query || `${s.name} ${s.id}`.toLowerCase().includes(query.toLowerCase())) &&
      (!group || s.group === group) &&
      (!risk || s.riskLevel === risk)
    ),
    [students, query, group, risk]
  );

  async function ask(e: React.FormEvent) {
    e.preventDefault();

    if (!question.trim() || sending) return;

    const q = question.trim();
    setQuestion('');
    setMessages(m => [...m, { role: 'user', text: q }]);
    setSending(true);

    if (!REQUESTY_API_KEY?.trim()) {
      setMessages(m => [
        ...m,
        {
          role: 'assistant',
          text: 'AI-помощник пока не настроен. Администратору необходимо добавить VITE_REQUESTY_API_KEY в настройках Render.'
        }
      ]);
      setSending(false);
      return;
    }

    try {
      const answer = await callRequesty(q);
      setMessages(m => [...m, { role: 'assistant', text: answer }]);
    } catch (err: any) {
      setMessages(m => [
        ...m,
        {
          role: 'assistant',
          text: `Ошибка ИИ: ${err.message}. Попробуйте ещё раз через минуту.`
        }
      ]);
    } finally {
      setSending(false);
    }
  }

  const nav = [
    ['overview', 'Обзор', LayoutDashboard],
    ['students', 'Студенты', Users],
    ['teachers', 'Преподаватели', GraduationCap],
    ['activities', 'Мероприятия', CalendarDays],
    ['assistant', 'AI-ассистент', BrainCircuit]
  ] as const;

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><BrainCircuit size={22} /></div>
          <div><b>Вектор</b><span>УСПЕВАЕМОСТИ</span></div>
        </div>

        <div className="nav-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>

        {nav.map(([id, label, Icon]) => (
          <button
            key={id}
            className={'nav-item ' + (page === id ? 'active' : '')}
            onClick={() => setPage(id)}
          >
            <Icon size={18} />
            {label}
            {page === id && <ChevronRight size={15} className="nav-arrow" />}
          </button>
        ))}

        <div className="sidebar-bottom">
          <div className="status-dot" />
          Демонстрационная база
          <span className="version">v1.0.0</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">ОБРАЗОВАТЕЛЬНАЯ АНАЛИТИКА</div>
            <h1>{nav.find(n => n[0] === page)?.[1]}</h1>
          </div>

          <div className="top-right">
            <span className="live"><i />Система активна</span>
            <div className="avatar">AD</div>
          </div>
        </header>

        {error && <div className="error">{error}</div>}

        {loading ? (
          <div className="loading">
            <LoaderCircle className="spin" />
            Загружаем аналитику…
          </div>
        ) : (
          <>
            {page === 'overview' && overview && (
              <>
                <section className="welcome">
                  <div>
                    <div className="eyebrow light">ПАНЕЛЬ УПРАВЛЕНИЯ</div>
                    <h2>Добро пожаловать в «Вектор успеваемости»</h2>
                    <p>Сводная картина учебного процесса на основе демонстрационных данных.</p>
                  </div>
                  <div className="welcome-mark"><BrainCircuit size={54} /></div>
                </section>

                <section className="metrics">
                  <Metric icon={<Users />} label="Студенты" value={fmt(overview.students)} sub={`${overview.groups} учебных групп`} color="blue" />
                  <Metric icon={<BookOpen />} label="Средний балл" value={overview.averageGrade.toFixed(2)} sub="По всем выставленным оценкам" color="purple" />
                  <Metric icon={<Activity />} label="Посещаемость" value={`${overview.attendanceRate}%`} sub="Доля посещённых занятий" color="green" />
                  <Metric icon={<AlertTriangle />} label="Зона внимания" value={fmt(overview.riskCount)} sub="Требуют дополнительного анализа" color="orange" />
                </section>

                <section className="charts-grid">
                  <div className="panel chart-panel">
                    <div className="panel-head">
                      <div>
                        <h3>Динамика учебного процесса</h3>
                        <p>Посещаемость и средний балл по месяцам</p>
                      </div>
                      <span className="tag">9 месяцев</span>
                    </div>

                    <div className="chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={overview.monthlyTrend}>
                          <defs>
                            <linearGradient id="areaBlue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#6487ff" stopOpacity={.25} />
                              <stop offset="100%" stopColor="#6487ff" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid stroke="#253047" vertical={false} />
                          <XAxis dataKey="month" tick={{ fill: '#8995aa', fontSize: 11 }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fill: '#8995aa', fontSize: 11 }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={{ background: '#151e31', border: '1px solid #293650', borderRadius: 12, color: '#fff' }} />
                          <Area type="monotone" dataKey="attendance" name="Посещаемость %" stroke="#6487ff" fill="url(#areaBlue)" strokeWidth={2.5} />
                          <Area type="monotone" dataKey="averageGrade" name="Средний балл" stroke="#38c9a5" fill="transparent" strokeWidth={2.5} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="panel chart-panel">
                    <div className="panel-head">
                      <div>
                        <h3>Распределение оценок</h3>
                        <p>Количество выставленных оценок</p>
                      </div>
                    </div>

                    <div className="chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={overview.gradeDistribution}>
                          <CartesianGrid stroke="#253047" vertical={false} />
                          <XAxis dataKey="grade" tick={{ fill: '#8995aa' }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fill: '#8995aa' }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={{ background: '#151e31', border: '1px solid #293650', borderRadius: 12, color: '#fff' }} />
                          <Bar dataKey="count" name="Оценок" fill="#718cff" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </section>

                <section className="bottom-grid">
                  <div className="panel">
                    <div className="panel-head">
                      <div>
                        <h3>Студенты, требующие внимания</h3>
                        <p>Сигналы для дополнительной проверки</p>
                      </div>
                      <button className="text-button" onClick={() => setPage('students')}>
                        Все студенты <ChevronRight size={15} />
                      </button>
                    </div>
                    <StudentTable rows={students.filter(s => s.riskLevel === 'Повышенный').slice(0, 5)} />
                  </div>

                  <div className="panel activity-panel">
                    <div className="panel-head">
                      <div>
                        <h3>Внеучебная активность</h3>
                        <p>Участие в мероприятиях</p>
                      </div>
                    </div>

                    {activities.slice(0, 4).map(a => (
                      <div className="activity-row" key={a.id}>
                        <div className="activity-icon"><CalendarDays size={17} /></div>
                        <div className="activity-info">
                          <b>{a.name}</b>
                          <span>{a.category}</span>
                        </div>
                        <strong>{a.participants}</strong>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}

            {page === 'students' && (
              <section className="panel page-panel">
                <div className="panel-head">
                  <div>
                    <h3>Студенческий состав</h3>
                    <p>{filtered.length} записей в базе данных</p>
                  </div>
                </div>

                <div className="filters">
                  <div className="searchbox">
                    <Search size={16} />
                    <input
                      placeholder="Поиск по имени или ID…"
                      value={query}
                      onChange={e => setQuery(e.target.value)}
                    />
                  </div>

                  <select value={group} onChange={e => setGroup(e.target.value)}>
                    <option value="">Все группы</option>
                    {[...new Set(students.map(s => s.group))].sort().map(g => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>

                  <select value={risk} onChange={e => setRisk(e.target.value)}>
                    <option value="">Все статусы</option>
                    <option>Повышенный</option>
                    <option>Требует внимания</option>
                    <option>Обычный</option>
                  </select>
                </div>

                <StudentTable rows={filtered.slice(0, 100)} />
              </section>
            )}

            {page === 'teachers' && (
              <section className="panel page-panel">
                <div className="panel-head">
                  <div>
                    <h3>Преподавательский состав</h3>
                    <p>{teachers.length} преподавателей · показатели по оценкам в базе</p>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>ПРЕПОДАВАТЕЛЬ</th>
                        <th>КАФЕДРА</th>
                        <th>ДИСЦИПЛИНЫ</th>
                        <th>ОПЫТ</th>
                        <th>СРЕДНИЙ БАЛЛ</th>
                        <th>ОЦЕНОК</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teachers.map(t => (
                        <tr key={t.id}>
                          <td><b>{t.name}</b><small>{t.id}</small></td>
                          <td>{t.department}</td>
                          <td>{t.subjects.join(', ')}</td>
                          <td>{t.experience_years} лет</td>
                          <td><span className="grade-pill">{t.averageGrade.toFixed(2)}</span></td>
                          <td>{t.gradeCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {page === 'activities' && (
              <section className="panel page-panel">
                <div className="panel-head">
                  <div>
                    <h3>Мероприятия и вовлечённость</h3>
                    <p>Участие студентов во внеучебной деятельности</p>
                  </div>
                </div>

                <div className="activity-cards">
                  {activities.map(a => (
                    <div className="activity-card" key={a.id}>
                      <div className="activity-icon big"><CalendarDays /></div>
                      <span className="tag">{a.category}</span>
                      <h3>{a.name}</h3>
                      <p>{new Date(a.date).toLocaleDateString('ru-RU')}</p>
                      <div className="participant-count">
                        <Users size={16} />
                        <b>{a.participants}</b>
                        <span>участников</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {page === 'assistant' && (
              <section className="assistant-layout">
                <div className="assistant-intro">
                  <div className="ai-orb"><BrainCircuit size={28} /></div>
                  <div>
                    <h2>Спросите данные</h2>
                    <p>AI-помощник анализирует показатели учебного заведения и помогает находить закономерности.</p>
                  </div>
                </div>

                <div className="chat-panel">
                  <div className="chat-head">
                    <div className="online-dot" />
                    <div>
                      <b>Вектор успеваемости · ИИ-помощник</b>
                      <span>Анализ синтетической базы данных</span>
                    </div>
                    <span className="tag">Requesty AI</span>
                  </div>

                  <div className="messages">
                    {messages.map((m, i) => (
                      <div className={'message ' + m.role} key={i}>
                        <div className="message-avatar">
                          {m.role === 'assistant' ? <BrainCircuit size={16} /> : 'Вы'}
                        </div>
                        <div className="bubble">{m.role === "assistant" ? <MessageContent text={m.text} /> : m.text}</div>
                      </div>
                    ))}

                    {sending && (
                      <div className="message assistant">
                        <div className="message-avatar"><BrainCircuit size={16} /></div>
                        <div className="bubble typing">Анализирую данные…</div>
                      </div>
                    )}
                  </div>

                  <div className="suggestions">
                    {[
                      'Какие студенты имеют повышенный риск?',
                      'Есть ли связь между посещаемостью и оценками?',
                      'Какие мероприятия самые популярные?'
                    ].map(s => (
                      <button key={s} onClick={() => setQuestion(s)}>
                        {s}
                      </button>
                    ))}
                  </div>

                  <form className="chat-form" onSubmit={ask}>
                    <input
                      value={question}
                      onChange={e => setQuestion(e.target.value)}
                      placeholder="Задайте вопрос по данным учебного заведения…"
                      disabled={sending}
                    />
                    <button disabled={sending || !question.trim()}>
                      {sending ? <LoaderCircle size={18} className="spin" /> : <Send size={18} />}
                    </button>
                  </form>
                </div>

                <p className="disclaimer">
                  Ответы ИИ носят аналитический характер. Выводы о студентах требуют проверки ответственным сотрудником.
                </p>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  sub,
  color
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div className="metric panel">
      <div className={'metric-icon ' + color}>{icon}</div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="metric-sub">{sub}</div>
    </div>
  );
}

function StudentTable({ rows }: { rows: Student[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>СТУДЕНТ</th>
            <th>ГРУППА</th>
            <th>СРЕДНИЙ БАЛЛ</th>
            <th>ДИНАМИКА</th>
            <th>ПОСЕЩАЕМОСТЬ</th>
            <th>СТАТУС</th>
          </tr>
        </thead>

        <tbody>
          {rows.map(s => (
            <tr key={s.id}>
              <td><b>{s.name}</b><small>{s.id}</small></td>
              <td>{s.group}</td>
              <td><span className="grade-pill">{s.averageGrade.toFixed(2)}</span></td>
              <td>
                <span className={s.gradeDelta >= 0 ? 'positive' : 'negative'}>
                  {s.gradeDelta >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {' '}
                  {s.gradeDelta > 0 ? '+' : ''}
                  {s.gradeDelta.toFixed(2)}
                </span>
              </td>
              <td>
                <div className="attendance-cell">
                  <div className="progress">
                    <i style={{ width: `${s.attendanceRate}%` }} />
                  </div>
                  {s.attendanceRate}%
                </div>
              </td>
              <td>
                <span className={
                  'risk ' +
                  (s.riskLevel === 'Повышенный'
                    ? 'high'
                    : s.riskLevel === 'Требует внимания'
                      ? 'medium'
                      : 'low')
                }>
                  {s.riskLevel}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {rows.length === 0 && <div className="empty">Ничего не найдено</div>}
    </div>
  );
}
