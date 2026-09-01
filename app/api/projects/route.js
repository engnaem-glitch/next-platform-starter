import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const store = getStore('projects');
    const { blobs } = await store.list({ prefix: 'projects/' });
    const projects = [];
    for (const blob of blobs) {
      const key = blob.key;
      const parts = key.replace('projects/', '').split('/');
      if (parts.length === 1 && parts[0] !== '') {
        const project = await store.get(key, { type: 'json' });
        if (project) projects.push(project);
      }
    }
    return NextResponse.json(projects);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const id = crypto.randomUUID();
    const project = {
      id,
      name: body.name,
      description: body.description || '',
      client: body.client || '',
      startDate: body.startDate || new Date().toISOString().split('T')[0],
      status: body.status || 'active',
      createdAt: new Date().toISOString(),
    };
    await store.set(`projects/${id}`, JSON.stringify(project));
    return NextResponse.json(project, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
