# Next.js on Netlify Platform Starter

[Live Demo](https://nextjs-platform-starter.netlify.app/)

A modern starter based on Next.js 14 (App Router), Tailwind, and [Netlify Core Primitives](https://docs.netlify.com/core/overview/#develop) (Edge Functions, Image CDN, Blob Store).

In this site, Netlify Core Primitives are used both implictly for running Next.js features (e.g. Route Handlers, image optimization via `next/image`, and more) and also explicitly by the user code.

Implicit usage means you're using any Next.js functionality and everything "just works" when deployed - all the plumbing is done for you. Explicit usage is framework-agnostic and typically provides more features than what Next.js exposes.

## AI Agent

The site includes an AI agent at [`/agent`](https://nextjs-platform-starter.netlify.app/agent), built with the [Claude API](https://docs.claude.com/en/api/messages). It runs an agentic tool-use loop inside a Next.js Route Handler (`app/api/agent/route.js`) and streams its progress — text and tool calls — to the browser over server-sent events.

Built-in tools (see `lib/agent-tools.js`):

- **`get_weather`** — live weather + 3-day forecast for any place, via the free [Open-Meteo](https://open-meteo.com/) API (no key needed)
- **`get_current_time`** — current date/time in any IANA timezone
- **`calculate`** — exact math via a safe expression parser (no `eval`)

### Setup

1. Get an API key from the [Anthropic Console](https://console.anthropic.com/).
2. Set the `ANTHROPIC_API_KEY` environment variable:
   - **Locally**: copy `.env.example` to `.env.local` and fill in the key.
   - **On Netlify**: add it under **Site configuration → Environment variables**.
3. Optionally set `AGENT_MODEL` to use a different Claude model (defaults to `claude-opus-5`).

## Deploying to Netlify

This site requires [Netlify Next Runtime v5](https://docs.netlify.com/frameworks/next-js/overview/) for full functionality. That version is now being gradually rolled out to all Netlify accounts.

After deploying via the button below, please visit the **Site Overview** page for your new site to check whether it is already using the v5 runtime. If not, you'll be prompted to opt-in to to v5.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/netlify-templates/next-platform-starter)

## Developing Locally

1. Clone this repository, then run `npm install` in its root directory.

2. For the starter to have full functionality locally (e.g. edge functions, blob store), please ensure you have an up-to-date version of Netlify CLI. Run:

```
npm install netlify-cli@latest -g
```

3. Link your local repository to the deployed Netlify site. This will ensure you're using the same runtime version for both local development and your deployed site.

```
netlify link
```

4. Then, run the Next.js development server via Netlify CLI:

```
netlify dev
```

If your browser doesn't navigate to the site automatically, visit [localhost:8888](http://localhost:8888).
