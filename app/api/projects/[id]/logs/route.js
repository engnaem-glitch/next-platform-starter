import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  try {
    const store = getStore('projects');
    const logs = await store.get(`projects/${params.id}/logs`, { type: 'json' }) || [];
    return NextResponse.json(logs);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const logs = await store.get(`projects/${params.id}/logs`, { type: 'json' }) || [];
    const log = {
      id: crypto.randomUUID(),
      date: body.date || new Date().toISOString().split('T')[0],
      description: body.description,
      hours: body.hours || 0,
      createdAt: new Date().toISOString(),
    };
    logs.push(log);
    await store.set(`projects/${params.id}/logs`, JSON.stringify(logs));
    return NextResponse.json(log, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
