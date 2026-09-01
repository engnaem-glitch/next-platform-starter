import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function PUT(request, { params }) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const payments = await store.get(`projects/${params.id}/payments`, { type: 'json' }) || [];
    const idx = payments.findIndex(p => p.id === params.paymentId);
    if (idx === -1) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    payments[idx] = { ...payments[idx], ...body };
    await store.set(`projects/${params.id}/payments`, JSON.stringify(payments));
    return NextResponse.json(payments[idx]);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
