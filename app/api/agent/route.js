import Anthropic from '@anthropic-ai/sdk';
import { AGENT_TOOLS, executeTool } from 'lib/agent-tools';

export const dynamic = 'force-dynamic';

const MODEL = process.env.AGENT_MODEL || 'claude-opus-5';
// Safety valve so a single request can't loop on tool calls forever.
const MAX_AGENT_TURNS = 8;
const MAX_HISTORY_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 8000;

const SYSTEM_PROMPT = `You are a helpful AI agent embedded in a Next.js demo site. You have tools for weather, current time, and exact math - use them whenever they make your answer more accurate, and feel free to chain several tool calls.

Always respond in the same language the user writes in (Arabic, English, or any other). Format answers with Markdown when it helps readability.

Keep responses focused, brief, and concise to avoid overwhelming the person. Disclaimers and caveats are brief, with most of the response on the main answer; when asked to explain something, give a high-level summary unless an in-depth one is specifically requested.`;

// Accepts the chat history from the client as [{role, content}] text pairs and
// returns a validated, size-capped Messages API array (must start with "user").
function sanitizeHistory(rawMessages) {
    if (!Array.isArray(rawMessages)) return null;
    const messages = rawMessages
        .filter(
            (m) =>
                m &&
                (m.role === 'user' || m.role === 'assistant') &&
                typeof m.content === 'string' &&
                m.content.trim().length > 0
        )
        .slice(-MAX_HISTORY_MESSAGES)
        .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) }));
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages[messages.length - 1].role !== 'user') return null;
    return messages;
}

function friendlyApiError(error) {
    if (error instanceof Anthropic.AuthenticationError) {
        return 'The Anthropic API key is invalid. Check the ANTHROPIC_API_KEY environment variable.';
    }
    if (error instanceof Anthropic.RateLimitError) {
        return 'The API rate limit was hit. Please try again in a moment.';
    }
    if (error instanceof Anthropic.APIConnectionError) {
        return 'Could not reach the Anthropic API. Please try again.';
    }
    if (error instanceof Anthropic.APIError) {
        return `Anthropic API error (${error.status}): ${error.message}`;
    }
    return 'Something went wrong while running the agent. Please try again.';
}

export async function POST(request) {
    if (!process.env.ANTHROPIC_API_KEY) {
        return Response.json(
            { error: 'ANTHROPIC_API_KEY is not configured. Add it to your environment variables to enable the agent.' },
            { status: 503 }
        );
    }

    let body;
    try {
        body = await request.json();
    } catch {
        return Response.json({ error: 'Invalid JSON body.' }, { status: 400 });
    }

    const messages = sanitizeHistory(body?.messages);
    if (!messages) {
        return Response.json(
            { error: 'Body must be {"messages": [{"role": "user"|"assistant", "content": "..."}]} ending with a user message.' },
            { status: 400 }
        );
    }

    const client = new Anthropic();
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
        async start(controller) {
            const send = (event) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
            try {
                let turnsUsed = 0;
                for (; turnsUsed < MAX_AGENT_TURNS; turnsUsed++) {
                    const messageStream = client.beta.messages.stream({
                        model: MODEL,
                        max_tokens: 16000,
                        // On a safety decline, the API transparently retries on
                        // Anthropic's recommended fallback model.
                        betas: ['server-side-fallback-2026-07-01'],
                        fallbacks: 'default',
                        system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
                        tools: AGENT_TOOLS,
                        messages
                    });
                    messageStream.on('text', (delta) => send({ type: 'text', text: delta }));
                    const message = await messageStream.finalMessage();

                    // A server-side pause: append the partial assistant turn and re-send.
                    if (message.stop_reason === 'pause_turn') {
                        messages.push({ role: 'assistant', content: message.content });
                        continue;
                    }

                    if (message.stop_reason === 'refusal') {
                        send({ type: 'error', message: 'The model declined to answer this request.' });
                        break;
                    }

                    const toolUses = message.content.filter((block) => block.type === 'tool_use');
                    if (message.stop_reason !== 'tool_use' || toolUses.length === 0) {
                        if (message.stop_reason === 'max_tokens') {
                            send({ type: 'notice', message: 'Response was cut off at the length limit.' });
                        }
                        break;
                    }

                    messages.push({ role: 'assistant', content: message.content });

                    const toolResults = [];
                    for (const toolUse of toolUses) {
                        send({ type: 'tool_call', id: toolUse.id, name: toolUse.name, input: toolUse.input });
                        const { content, isError } = await executeTool(toolUse.name, toolUse.input);
                        send({
                            type: 'tool_result',
                            id: toolUse.id,
                            name: toolUse.name,
                            result: content.slice(0, 2000),
                            is_error: isError
                        });
                        toolResults.push({
                            type: 'tool_result',
                            tool_use_id: toolUse.id,
                            content,
                            ...(isError ? { is_error: true } : {})
                        });
                    }
                    // All tool results for one assistant turn go back in a single user message.
                    messages.push({ role: 'user', content: toolResults });
                }
                if (turnsUsed === MAX_AGENT_TURNS) {
                    send({ type: 'notice', message: 'The agent reached its tool-call limit for a single request.' });
                }
                send({ type: 'done' });
            } catch (error) {
                console.error('Agent request failed:', error);
                send({ type: 'error', message: friendlyApiError(error) });
            } finally {
                controller.close();
            }
        }
    });

    return new Response(stream, {
        headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive'
        }
    });
}
