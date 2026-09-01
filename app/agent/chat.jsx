'use client';

import { useEffect, useRef, useState } from 'react';
import MarkdownToJsx from 'markdown-to-jsx';

const TOOL_LABELS = {
    get_weather: 'جلب الطقس',
    get_current_time: 'الوقت الحالي',
    calculate: 'الآلة الحاسبة'
};

const SUGGESTIONS = [
    'ما حالة الطقس في الرياض الآن؟',
    'كم الساعة الآن في مكة المكرمة؟',
    'احسب 15% من 2400 ثم أضف عليها 320',
    'قارن الطقس اليوم بين القاهرة ودبي'
];

function ChatMarkdown({ content }) {
    return (
        <MarkdownToJsx
            className="markdown min-w-0"
            options={{
                overrides: {
                    pre: {
                        props: { className: 'p-3 overflow-x-auto text-sm rounded bg-neutral-900 text-neutral-100' }
                    },
                    a: { props: { target: '_blank', rel: 'noopener noreferrer' } }
                }
            }}
        >
            {content}
        </MarkdownToJsx>
    );
}

function ToolStep({ segment }) {
    const label = TOOL_LABELS[segment.name] ?? segment.name;
    return (
        <div className="px-3 py-2 text-sm border rounded-sm border-neutral-200 bg-neutral-50 text-neutral-700">
            <div className="flex items-center gap-2">
                <span aria-hidden>🛠️</span>
                <span className="font-bold">{label}</span>
                <code dir="ltr" className="truncate max-w-60 sm:max-w-96">
                    {JSON.stringify(segment.input)}
                </code>
                <span className="mr-auto">
                    {segment.pending ? (
                        <span className="animate-pulse">…</span>
                    ) : segment.isError ? (
                        <span title="فشل الاستدعاء">⚠️</span>
                    ) : (
                        <span title="تم بنجاح">✅</span>
                    )}
                </span>
            </div>
            {!segment.pending && segment.result && (
                <details className="mt-1">
                    <summary className="cursor-pointer text-neutral-500">النتيجة</summary>
                    <pre dir="ltr" className="p-2 mt-1 overflow-x-auto text-xs rounded bg-neutral-900 text-neutral-100">
                        {segment.result}
                    </pre>
                </details>
            )}
        </div>
    );
}

function AssistantTurn({ turn }) {
    const hasContent = turn.segments.length > 0;
    return (
        <div className="flex flex-col self-start w-full max-w-[95%] gap-2 sm:max-w-[85%]">
            {turn.segments.map((segment, index) =>
                segment.kind === 'tool' ? (
                    <ToolStep key={segment.id ?? index} segment={segment} />
                ) : (
                    <div key={index} dir="auto" className="px-4 py-3 rounded-sm bg-neutral-100 text-neutral-900">
                        <ChatMarkdown content={segment.text} />
                    </div>
                )
            )}
            {!hasContent && turn.streaming && (
                <div className="px-4 py-3 rounded-sm bg-neutral-100 text-neutral-500 animate-pulse">يفكّر…</div>
            )}
            {turn.notice && <p className="text-sm italic text-neutral-500">{turn.notice}</p>}
            {turn.error && (
                <p dir="auto" className="px-4 py-3 text-sm text-red-800 rounded-sm bg-red-50">
                    {turn.error}
                </p>
            )}
        </div>
    );
}

// Turns the rich conversation state back into the plain [{role, content}] text
// history the API route expects.
function toApiHistory(conversation) {
    const history = [];
    for (const turn of conversation) {
        if (turn.role === 'user') {
            history.push({ role: 'user', content: turn.content });
        } else {
            const text = turn.segments
                .filter((segment) => segment.kind === 'text')
                .map((segment) => segment.text)
                .join('\n')
                .trim();
            if (text) history.push({ role: 'assistant', content: text });
        }
    }
    return history;
}

export function AgentChat({ hasApiKey }) {
    const [conversation, setConversation] = useState([]);
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [conversation]);

    const updateLastTurn = (updater) => {
        setConversation((prev) => {
            const next = prev.slice();
            next[next.length - 1] = updater(structuredClone(next[next.length - 1]));
            return next;
        });
    };

    const handleEvent = (event) => {
        if (event.type === 'text') {
            updateLastTurn((turn) => {
                const last = turn.segments[turn.segments.length - 1];
                if (last?.kind === 'text') {
                    last.text += event.text;
                } else {
                    turn.segments.push({ kind: 'text', text: event.text });
                }
                return turn;
            });
        } else if (event.type === 'tool_call') {
            updateLastTurn((turn) => {
                turn.segments.push({ kind: 'tool', id: event.id, name: event.name, input: event.input, pending: true });
                return turn;
            });
        } else if (event.type === 'tool_result') {
            updateLastTurn((turn) => {
                const step = turn.segments.find((segment) => segment.kind === 'tool' && segment.id === event.id);
                if (step) {
                    step.pending = false;
                    step.result = event.result;
                    step.isError = event.is_error;
                }
                return turn;
            });
        } else if (event.type === 'notice') {
            updateLastTurn((turn) => ({ ...turn, notice: event.message }));
        } else if (event.type === 'error') {
            updateLastTurn((turn) => ({ ...turn, error: event.message }));
        }
    };

    const sendMessage = async (text) => {
        const content = text.trim();
        if (!content || busy) return;
        setBusy(true);
        setInput('');

        const history = [...toApiHistory(conversation), { role: 'user', content }];
        setConversation((prev) => [
            ...prev,
            { role: 'user', content },
            { role: 'assistant', segments: [], streaming: true }
        ]);

        try {
            const response = await fetch('/api/agent', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: history })
            });

            if (!response.ok || !response.body) {
                let message = `Request failed (${response.status}).`;
                try {
                    message = (await response.json()).error ?? message;
                } catch {}
                throw new Error(message);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const chunks = buffer.split('\n\n');
                buffer = chunks.pop() ?? '';
                for (const chunk of chunks) {
                    for (const line of chunk.split('\n')) {
                        if (!line.startsWith('data: ')) continue;
                        try {
                            handleEvent(JSON.parse(line.slice(6)));
                        } catch {}
                    }
                }
            }
        } catch (error) {
            updateLastTurn((turn) => ({ ...turn, error: error?.message ?? 'حدث خطأ غير متوقع.' }));
        } finally {
            updateLastTurn((turn) => ({ ...turn, streaming: false }));
            setBusy(false);
        }
    };

    const onSubmit = (event) => {
        event.preventDefault();
        sendMessage(input);
    };

    return (
        <section className="flex flex-col bg-white rounded-sm text-neutral-600">
            {!hasApiKey && (
                <p className="px-6 py-3 text-sm text-amber-900 border-b bg-amber-50 border-amber-200 rounded-t-sm">
                    لم يتم ضبط متغيّر البيئة <code dir="ltr">ANTHROPIC_API_KEY</code> بعد، لذا لن يستطيع الوكيل الرد.
                    أضِفه في إعدادات الموقع على Netlify أو في ملف <code dir="ltr">.env.local</code> محلياً.
                </p>
            )}

            <div ref={scrollRef} className="flex flex-col gap-4 px-4 py-6 overflow-y-auto sm:px-6 h-[30rem]">
                {conversation.length === 0 && (
                    <div className="flex flex-col gap-3 m-auto text-center">
                        <p className="text-neutral-500">جرّب أحد هذه الأسئلة، أو اسأل ما تشاء:</p>
                        <div className="flex flex-wrap justify-center gap-2">
                            {SUGGESTIONS.map((suggestion) => (
                                <button
                                    key={suggestion}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => sendMessage(suggestion)}
                                    className="px-3 py-2 text-sm transition border rounded-full cursor-pointer border-neutral-300 text-neutral-700 hover:border-primary hover:text-neutral-900"
                                >
                                    {suggestion}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
                {conversation.map((turn, index) =>
                    turn.role === 'user' ? (
                        <div
                            key={index}
                            dir="auto"
                            className="self-end max-w-[85%] px-4 py-3 rounded-sm bg-primary text-primary-content whitespace-pre-wrap"
                        >
                            {turn.content}
                        </div>
                    ) : (
                        <AssistantTurn key={index} turn={turn} />
                    )
                )}
            </div>

            <form onSubmit={onSubmit} className="flex gap-3 px-4 py-4 border-t sm:px-6 border-neutral-200">
                <input
                    className="input grow"
                    dir="auto"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="اكتب رسالتك هنا…"
                    aria-label="رسالتك"
                    disabled={busy}
                />
                <button type="submit" className="btn" disabled={busy || !input.trim()}>
                    {busy ? '…' : 'إرسال'}
                </button>
                {conversation.length > 0 && (
                    <button
                        type="button"
                        className="text-sm underline transition cursor-pointer text-neutral-500 hover:opacity-80 disabled:cursor-default"
                        onClick={() => setConversation([])}
                        disabled={busy}
                    >
                        محادثة جديدة
                    </button>
                )}
            </form>
        </section>
    );
}
