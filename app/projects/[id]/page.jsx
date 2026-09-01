'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

const TABS = [
  { key: 'logs', label: 'السجل اليومي' },
  { key: 'tasks', label: 'المهام' },
  { key: 'payments', label: 'الدفعات المالية' },
  { key: 'report', label: 'التقرير الشهري' },
];
const TASK_STATUS = { pending: 'قيد الانتظار', 'in-progress': 'جاري التنفيذ', completed: 'مكتمل' };
const TASK_COLORS = { pending: 'bg-yellow-100 text-yellow-800', 'in-progress': 'bg-blue-100 text-blue-800', completed: 'bg-green-100 text-green-800' };
const PAY_STATUS = { pending: 'معلق', received: 'مستلم' };
const PAY_COLORS = { pending: 'bg-orange-100 text-orange-800', received: 'bg-green-100 text-green-800' };
const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

export default function ProjectDetailPage() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState('logs');
  const [logs, setLogs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logForm, setLogForm] = useState({ date: new Date().toISOString().split('T')[0], description: '', hours: '' });
  const [taskForm, setTaskForm] = useState({ name: '', description: '', dueDate: '', status: 'pending' });
  const [payForm, setPayForm] = useState({ amount: '', description: '', date: new Date().toISOString().split('T')[0], status: 'pending' });
  const [submitting, setSubmitting] = useState(false);
  const now = new Date();
  const [reportMonth, setReportMonth] = useState(now.getMonth() + 1);
  const [reportYear, setReportYear] = useState(now.getFullYear());

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/projects/${id}`).then(r => r.json()),
      fetch(`/api/projects/${id}/logs`).then(r => r.json()),
      fetch(`/api/projects/${id}/tasks`).then(r => r.json()),
      fetch(`/api/projects/${id}/payments`).then(r => r.json()),
    ]).then(([proj, l, t, p]) => {
      setProject(proj); setLogs(Array.isArray(l) ? l : []); setTasks(Array.isArray(t) ? t : []); setPayments(Array.isArray(p) ? p : []);
    }).catch(console.error).finally(() => setLoading(false));
  }, [id]);

  async function addLog(e) {
    e.preventDefault(); setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${id}/logs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(logForm) });
      if (res.ok) { const newLog = await res.json(); setLogs(prev => [newLog, ...prev]); setLogForm({ date: new Date().toISOString().split('T')[0], description: '', hours: '' }); }
    } finally { setSubmitting(false); }
  }

  async function addTask(e) {
    e.preventDefault(); setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${id}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(taskForm) });
      if (res.ok) { const t = await res.json(); setTasks(prev => [t, ...prev]); setTaskForm({ name: '', description: '', dueDate: '', status: 'pending' }); }
    } finally { setSubmitting(false); }
  }

  async function updateTaskStatus(taskId, status) {
    const res = await fetch(`/api/projects/${id}/tasks/${taskId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    if (res.ok) setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status } : t));
  }

  async function addPayment(e) {
    e.preventDefault(); setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${id}/payments`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payForm) });
      if (res.ok) { const pay = await res.json(); setPayments(prev => [pay, ...prev]); setPayForm({ amount: '', description: '', date: new Date().toISOString().split('T')[0], status: 'pending' }); }
    } finally { setSubmitting(false); }
  }

  async function updatePaymentStatus(payId, status) {
    const res = await fetch(`/api/projects/${id}/payments/${payId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    if (res.ok) setPayments(prev => prev.map(p => p.id === payId ? { ...p, status } : p));
  }

  const monthLogs = logs.filter(l => { if (!l.date) return false; const d = new Date(l.date); return d.getMonth() + 1 === Number(reportMonth) && d.getFullYear() === Number(reportYear); });
  const monthTasks = tasks.filter(t => { if (!t.dueDate) return false; const d = new Date(t.dueDate); return d.getMonth() + 1 === Number(reportMonth) && d.getFullYear() === Number(reportYear); });
  const monthPayments = payments.filter(p => { if (!p.date) return false; const d = new Date(p.date); return d.getMonth() + 1 === Number(reportMonth) && d.getFullYear() === Number(reportYear); });
  const totalHours = monthLogs.reduce((s, l) => s + Number(l.hours || 0), 0);
  const totalPaidMonth = monthPayments.filter(p => p.status === 'received').reduce((s, p) => s + Number(p.amount || 0), 0);
  const totalPaymentsMonth = monthPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

  if (loading) return <div dir="rtl" className="min-h-screen flex items-center justify-center text-gray-400">جاري التحميل...</div>;
  if (!project || project.error) return <div dir="rtl" className="min-h-screen flex items-center justify-center text-red-400">المشروع غير موجود</div>;

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <Link href="/projects" className="text-indigo-600 hover:text-indigo-800 text-sm mb-4 inline-block">← العودة للمشاريع</Link>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
              {project.client && <p className="text-indigo-600 mt-1">👤 {project.client}</p>}
              {project.description && <p className="text-gray-500 mt-2">{project.description}</p>}
              {project.startDate && <p className="text-gray-400 text-sm mt-2">📅 تاريخ البداية: {project.startDate}</p>}
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-indigo-50 rounded-lg p-3"><div className="text-2xl font-bold text-indigo-600">{logs.length}</div><div className="text-xs text-gray-500">سجل يومي</div></div>
              <div className="bg-green-50 rounded-lg p-3"><div className="text-2xl font-bold text-green-600">{tasks.filter(t => t.status === 'completed').length}/{tasks.length}</div><div className="text-xs text-gray-500">مهام مكتملة</div></div>
              <div className="bg-orange-50 rounded-lg p-3"><div className="text-xl font-bold text-orange-600">{payments.filter(p => p.status === 'received').reduce((s,p) => s+Number(p.amount||0),0).toLocaleString()}</div><div className="text-xs text-gray-500">مستلم</div></div>
            </div>
          </div>
        </div>
        <div className="flex border-b border-gray-200 mb-6 bg-white rounded-t-xl overflow-hidden shadow-sm">
          {TABS.map(t => (<button key={t.key} onClick={() => setTab(t.key)} className={`px-6 py-3 text-sm font-medium transition-colors ${tab === t.key ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>{t.label}</button>))}
        </div>

        {tab === 'logs' && (
          <div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">إضافة سجل يومي</h2>
              <form onSubmit={addLog} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">التاريخ *</label><input type="date" required value={logForm.date} onChange={e => setLogForm({...logForm, date: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">ساعات العمل</label><input type="number" min="0" step="0.5" value={logForm.hours} onChange={e => setLogForm({...logForm, hours: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="0" /></div>
                <div className="flex items-end"><button type="submit" disabled={submitting} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2 rounded-lg font-medium">{submitting ? 'جاري الحفظ...' : 'إضافة'}</button></div>
                <div className="md:col-span-3"><label className="block text-sm font-medium text-gray-700 mb-1">وصف العمل *</label><textarea required value={logForm.description} onChange={e => setLogForm({...logForm, description: e.target.value})} rows={3} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="ماذا عملت اليوم؟" /></div>
              </form>
            </div>
            <div className="space-y-3">
              {logs.length === 0 ? <div className="text-center py-12 text-gray-400">لا توجد سجلات بعد</div> : logs.map(log => (
                <div key={log.id} className="bg-white rounded-lg border border-gray-100 p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-2"><span className="font-medium text-gray-700">📅 {log.date}</span>{log.hours && <span className="bg-indigo-50 text-indigo-700 text-sm px-3 py-1 rounded-full">⏱ {log.hours} ساعة</span>}</div>
                  <p className="text-gray-600 whitespace-pre-wrap">{log.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'tasks' && (
          <div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">إضافة مهمة</h2>
              <form onSubmit={addTask} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">اسم المهمة *</label><input required value={taskForm.name} onChange={e => setTaskForm({...taskForm, name: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="اسم المهمة" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">تاريخ الاستحقاق</label><input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({...taskForm, dueDate: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label><select value={taskForm.status} onChange={e => setTaskForm({...taskForm, status: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"><option value="pending">قيد الانتظار</option><option value="in-progress">جاري التنفيذ</option><option value="completed">مكتمل</option></select></div>
                <div className="flex items-end"><button type="submit" disabled={submitting} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2 rounded-lg font-medium">{submitting ? 'جاري الحفظ...' : 'إضافة مهمة'}</button></div>
                <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label><textarea value={taskForm.description} onChange={e => setTaskForm({...taskForm, description: e.target.value})} rows={2} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="وصف المهمة" /></div>
              </form>
            </div>
            <div className="space-y-3">
              {tasks.length === 0 ? <div className="text-center py-12 text-gray-400">لا توجد مهام بعد</div> : tasks.map(task => (
                <div key={task.id} className="bg-white rounded-lg border border-gray-100 p-4 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1"><h3 className="font-medium text-gray-900">{task.name}</h3><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TASK_COLORS[task.status] || 'bg-gray-100 text-gray-700'}`}>{TASK_STATUS[task.status] || task.status}</span></div>
                      {task.description && <p className="text-gray-500 text-sm">{task.description}</p>}
                      {task.dueDate && <p className="text-gray-400 text-xs mt-1">📅 الاستحقاق: {task.dueDate}</p>}
                    </div>
                    <div className="flex gap-2 mr-4">
                      {task.status !== 'in-progress' && <button onClick={() => updateTaskStatus(task.id, 'in-progress')} className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded hover:bg-blue-100">جاري</button>}
                      {task.status !== 'completed' && <button onClick={() => updateTaskStatus(task.id, 'completed')} className="text-xs px-2 py-1 bg-green-50 text-green-700 rounded hover:bg-green-100">مكتمل ✓</button>}
                      {task.status !== 'pending' && <button onClick={() => updateTaskStatus(task.id, 'pending')} className="text-xs px-2 py-1 bg-yellow-50 text-yellow-700 rounded hover:bg-yellow-100">إعادة</button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'payments' && (
          <div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">إضافة دفعة مالية</h2>
              <form onSubmit={addPayment} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">المبلغ *</label><input required type="number" min="0" value={payForm.amount} onChange={e => setPayForm({...payForm, amount: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="0" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">التاريخ *</label><input required type="date" value={payForm.date} onChange={e => setPayForm({...payForm, date: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" /></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label><select value={payForm.status} onChange={e => setPayForm({...payForm, status: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"><option value="pending">معلق</option><option value="received">مستلم</option></select></div>
                <div className="flex items-end"><button type="submit" disabled={submitting} className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white py-2 rounded-lg font-medium">{submitting ? 'جاري الحفظ...' : 'إضافة دفعة'}</button></div>
                <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label><input value={payForm.description} onChange={e => setPayForm({...payForm, description: e.target.value})} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="وصف الدفعة" /></div>
              </form>
            </div>
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="bg-white rounded-lg border p-4 text-center"><div className="text-2xl font-bold text-gray-800">{payments.reduce((s,p)=>s+Number(p.amount||0),0).toLocaleString()}</div><div className="text-sm text-gray-500">إجمالي الدفعات</div></div>
              <div className="bg-green-50 rounded-lg border border-green-100 p-4 text-center"><div className="text-2xl font-bold text-green-600">{payments.filter(p=>p.status==='received').reduce((s,p)=>s+Number(p.amount||0),0).toLocaleString()}</div><div className="text-sm text-gray-500">تم الاستلام</div></div>
              <div className="bg-orange-50 rounded-lg border border-orange-100 p-4 text-center"><div className="text-2xl font-bold text-orange-600">{payments.filter(p=>p.status==='pending').reduce((s,p)=>s+Number(p.amount||0),0).toLocaleString()}</div><div className="text-sm text-gray-500">معلق</div></div>
            </div>
            <div className="space-y-3">
              {payments.length === 0 ? <div className="text-center py-12 text-gray-400">لا توجد دفعات بعد</div> : payments.map(pay => (
                <div key={pay.id} className="bg-white rounded-lg border border-gray-100 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-3"><span className="text-xl font-bold text-gray-800">{Number(pay.amount||0).toLocaleString()}</span><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PAY_COLORS[pay.status]||'bg-gray-100 text-gray-700'}`}>{PAY_STATUS[pay.status]||pay.status}</span></div>
                      {pay.description && <p className="text-gray-500 text-sm mt-1">{pay.description}</p>}
                      {pay.date && <p className="text-gray-400 text-xs mt-1">📅 {pay.date}</p>}
                    </div>
                    <div>{pay.status==='pending' ? <button onClick={()=>updatePaymentStatus(pay.id,'received')} className="text-sm px-3 py-1 bg-green-50 text-green-700 rounded-lg hover:bg-green-100">تأكيد الاستلام ✓</button> : <button onClick={()=>updatePaymentStatus(pay.id,'pending')} className="text-sm px-3 py-1 bg-orange-50 text-orange-700 rounded-lg hover:bg-orange-100">إعادة للانتظار</button>}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'report' && (
          <div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">اختر الشهر</h2>
              <div className="flex gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">الشهر</label><select value={reportMonth} onChange={e=>setReportMonth(Number(e.target.value))} className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500">{MONTHS.map((m,i)=><option key={i+1} value={i+1}>{m}</option>)}</select></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">السنة</label><select value={reportYear} onChange={e=>setReportYear(Number(e.target.value))} className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500">{[2023,2024,2025,2026,2027].map(y=><option key={y} value={y}>{y}</option>)}</select></div>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-indigo-50 rounded-lg p-4 text-center"><div className="text-3xl font-bold text-indigo-600">{monthLogs.length}</div><div className="text-sm text-gray-500">أيام عمل</div></div>
              <div className="bg-purple-50 rounded-lg p-4 text-center"><div className="text-3xl font-bold text-purple-600">{totalHours}</div><div className="text-sm text-gray-500">ساعات عمل</div></div>
              <div className="bg-blue-50 rounded-lg p-4 text-center"><div className="text-3xl font-bold text-blue-600">{monthTasks.filter(t=>t.status==='completed').length}/{monthTasks.length}</div><div className="text-sm text-gray-500">مهام مكتملة</div></div>
              <div className="bg-green-50 rounded-lg p-4 text-center"><div className="text-2xl font-bold text-green-600">{totalPaidMonth.toLocaleString()}</div><div className="text-sm text-gray-500">مستلم هذا الشهر</div></div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-4">
              <h3 className="font-semibold text-gray-800 mb-3">سجل الأعمال - {MONTHS[reportMonth-1]} {reportYear}</h3>
              {monthLogs.length===0 ? <p className="text-gray-400 text-sm">لا توجد سجلات لهذا الشهر</p> : <div className="space-y-2">{monthLogs.map(log=><div key={log.id} className="flex gap-4 p-3 bg-gray-50 rounded-lg"><span className="text-gray-500 text-sm w-24 shrink-0">{log.date}</span><span className="text-gray-700 text-sm flex-1">{log.description}</span>{log.hours&&<span className="text-indigo-600 text-sm shrink-0">{log.hours}h</span>}</div>)}</div>}
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
              <h3 className="font-semibold text-gray-800 mb-3">الدفعات المالية - {MONTHS[reportMonth-1]} {reportYear}</h3>
              {monthPayments.length===0 ? <p className="text-gray-400 text-sm">لا توجد دفعات لهذا الشهر</p> : <><div className="space-y-2 mb-3">{monthPayments.map(pay=><div key={pay.id} className="flex gap-4 p-3 bg-gray-50 rounded-lg items-center"><span className="text-gray-500 text-sm w-24 shrink-0">{pay.date}</span><span className="text-gray-700 text-sm flex-1">{pay.description||'-'}</span><span className={`px-2 py-0.5 rounded-full text-xs ${PAY_COLORS[pay.status]}`}>{PAY_STATUS[pay.status]}</span><span className="font-medium text-sm shrink-0">{Number(pay.amount||0).toLocaleString()}</span></div>)}</div><div className="border-t border-gray-200 pt-3 flex justify-between text-sm font-medium"><span className="text-gray-600">الإجمالي: {totalPaymentsMonth.toLocaleString()}</span><span className="text-green-600">المستلم: {totalPaidMonth.toLocaleString()}</span><span className="text-orange-600">المتبقي: {(totalPaymentsMonth-totalPaidMonth).toLocaleString()}</span></div></>
              }
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
