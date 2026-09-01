'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

const STATUS_LABELS = { active: 'نشط', completed: 'مكتمل', paused: 'متوقف', cancelled: 'ملغى' };
const STATUS_COLORS = { active: 'bg-green-100 text-green-800', completed: 'bg-blue-100 text-blue-800', paused: 'bg-yellow-100 text-yellow-800', cancelled: 'bg-red-100 text-red-800' };

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', client: '', description: '', startDate: '', status: 'active' });
  const [submitting, setSubmitting] = useState(false);
  const [projectStats, setProjectStats] = useState({});

  useEffect(() => { fetchProjects(); }, []);

  async function fetchProjects() {
    setLoading(true);
    try {
      const data = await fetch('/api/projects').then(r => r.json());
      setProjects(Array.isArray(data) ? data : []);
      for (const p of (Array.isArray(data) ? data : [])) fetchStats(p.id);
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }

  async function fetchStats(id) {
    try {
      const [tasks, payments] = await Promise.all([
        fetch(`/api/projects/${id}/tasks`).then(r => r.json()),
        fetch(`/api/projects/${id}/payments`).then(r => r.json()),
      ]);
      const totalPaid = (Array.isArray(payments) ? payments : []).filter(p => p.status === 'received').reduce((s, p) => s + Number(p.amount), 0);
      setProjectStats(prev => ({ ...prev, [id]: { taskCount: Array.isArray(tasks) ? tasks.length : 0, completedTasks: Array.isArray(tasks) ? tasks.filter(t => t.status === 'completed').length : 0, totalPaid } }));
    } catch (e) {}
  }

  async function handleCreate(e) {
    e.preventDefault(); setSubmitting(true);
    try {
      const res = await fetch('/api/projects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      if (res.ok) { setForm({ name: '', client: '', description: '', startDate: '', status: 'active' }); setShowForm(false); fetchProjects(); }
    } finally { setSubmitting(false); }
  }

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">نظام إدارة المشاريع</h1>
            <p className="text-gray-500 mt-1">إدارة مشاريعك ومهامك ومدفوعاتك</p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-lg font-medium transition-colors">+ مشروع جديد</button>
        </div>
        {showForm && (
          <div className="bg-white rounded-xl shadow-md p-6 mb-8 border border-indigo-100">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">إنشاء مشروع جديد</h2>
            <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">اسم المشروع *</label><input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="اسم المشروع" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">العميل</label><input value={form.client} onChange={e => setForm({ ...form, client: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="اسم العميل" /></div>
              <div className="md:col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">الوصف</label><textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" rows={2} placeholder="وصف المشروع" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">تاريخ البداية</label><input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">الحالة</label><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"><option value="active">نشط</option><option value="completed">مكتمل</option><option value="paused">متوقف</option><option value="cancelled">ملغى</option></select></div>
              <div className="md:col-span-2 flex gap-3 justify-end">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">إلغاء</button>
                <button type="submit" disabled={submitting} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-6 py-2 rounded-lg font-medium">{submitting ? 'جاري الحفظ...' : 'حفظ المشروع'}</button>
              </div>
            </form>
          </div>
        )}
        {loading ? (
          <div className="text-center py-16 text-gray-400">جاري التحميل...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-16"><div className="text-6xl mb-4">📋</div><p className="text-gray-500 text-lg">لا توجد مشاريع بعد</p><p className="text-gray-400">اضغط على "مشروع جديد" لإنشاء أول مشروع</p></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map(project => {
              const stats = projectStats[project.id] || {};
              return (
                <Link key={project.id} href={`/projects/${project.id}`}>
                  <div className="bg-white rounded-xl shadow-sm hover:shadow-md border border-gray-100 p-6 cursor-pointer transition-all hover:border-indigo-200">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="font-semibold text-gray-900 text-lg">{project.name}</h3>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[project.status] || 'bg-gray-100 text-gray-700'}`}>{STATUS_LABELS[project.status] || project.status}</span>
                    </div>
                    {project.client && <p className="text-indigo-600 text-sm mb-2">👤 {project.client}</p>}
                    {project.description && <p className="text-gray-500 text-sm mb-3 line-clamp-2">{project.description}</p>}
                    {project.startDate && <p className="text-gray-400 text-xs mb-3">📅 {project.startDate}</p>}
                    <div className="border-t border-gray-100 pt-3 mt-3 grid grid-cols-2 gap-3 text-center">
                      <div><div className="text-lg font-bold text-gray-800">{stats.taskCount || 0}</div><div className="text-xs text-gray-500">المهام</div></div>
                      <div><div className="text-lg font-bold text-green-600">{(stats.totalPaid || 0).toLocaleString()}</div><div className="text-xs text-gray-500">المدفوع</div></div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
