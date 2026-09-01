import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  try {
    const store = getStore('projects');
    const tasks = await store.get(`projects/${params.id}/tasks`, { type: 'json' }) || [];
    return NextResponse.json(tasks);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const tasks = await store.get(`projects/${params.id}/tasks`, { type: 'json' }) || [];
    const task = {
      id: crypto.randomUUID(),
      name: body.name,
      description: body.description || '',
      dueDate: body.dueDate || '',
      status: body.status || 'pending',
      createdAt: new Date().toISOString(),
    };
    tasks.push(task);
    await store.set(`projects/${params.id}/tasks`, JSON.stringify(tasks));
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
