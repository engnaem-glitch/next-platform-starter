import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  try {
    const store = getStore('projects');
    const project = await store.get(`projects/${params.id}`, { type: 'json' });
    if (!project) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(project);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const store = getStore('projects');
    const existing = await store.get(`projects/${params.id}`, { type: 'json' });
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const body = await request.json();
    const updated = { ...existing, ...body, id: params.id };
    await store.set(`projects/${params.id}`, JSON.stringify(updated));
    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const store = getStore('projects');
    await store.delete(`projects/${params.id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
