import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function PUT(request, { params }) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const tasks = await store.get(`projects/${params.id}/tasks`, { type: 'json' }) || [];
    const idx = tasks.findIndex(t => t.id === params.taskId);
    if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    tasks[idx] = { ...tasks[idx], ...body };
    await store.set(`projects/${params.id}/tasks`, JSON.stringify(tasks));
    return NextResponse.json(tasks[idx]);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
