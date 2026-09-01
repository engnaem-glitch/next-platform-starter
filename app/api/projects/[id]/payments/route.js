import { getStore } from '@netlify/blobs';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  try {
    const store = getStore('projects');
    const payments = await store.get(`projects/${params.id}/payments`, { type: 'json' }) || [];
    return NextResponse.json(payments);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const store = getStore('projects');
    const body = await request.json();
    const payments = await store.get(`projects/${params.id}/payments`, { type: 'json' }) || [];
    const payment = {
      id: crypto.randomUUID(),
      amount: body.amount,
      description: body.description || '',
      date: body.date || new Date().toISOString().split('T')[0],
      status: body.status || 'pending',
      createdAt: new Date().toISOString(),
    };
    payments.push(payment);
    await store.set(`projects/${params.id}/payments`, JSON.stringify(payments));
    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
