// Tools available to the AI agent. Each tool has an API definition (sent to Claude)
// and an executor (run server-side when Claude calls it).

const WMO_WEATHER_CODES = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail'
};

async function fetchJson(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) {
        throw new Error(`Upstream request failed with status ${response.status}`);
    }
    return response.json();
}

async function getWeather({ location }) {
    if (!location || typeof location !== 'string') {
        throw new Error('The "location" parameter is required and must be a string.');
    }
    const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
    geoUrl.searchParams.set('name', location);
    geoUrl.searchParams.set('count', '1');
    const geo = await fetchJson(geoUrl);
    const place = geo?.results?.[0];
    if (!place) {
        throw new Error(`Could not find a place named "${location}". Try a city name, e.g. "Cairo" or "Riyadh".`);
    }

    const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
    forecastUrl.searchParams.set('latitude', String(place.latitude));
    forecastUrl.searchParams.set('longitude', String(place.longitude));
    forecastUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m');
    forecastUrl.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,weather_code');
    forecastUrl.searchParams.set('forecast_days', '3');
    forecastUrl.searchParams.set('timezone', 'auto');
    const forecast = await fetchJson(forecastUrl);

    return JSON.stringify({
        place: {
            name: place.name,
            country: place.country,
            admin_area: place.admin1,
            timezone: forecast.timezone
        },
        current: {
            temperature_c: forecast.current?.temperature_2m,
            feels_like_c: forecast.current?.apparent_temperature,
            humidity_percent: forecast.current?.relative_humidity_2m,
            wind_speed_kmh: forecast.current?.wind_speed_10m,
            conditions: WMO_WEATHER_CODES[forecast.current?.weather_code] ?? 'Unknown'
        },
        daily_forecast: (forecast.daily?.time ?? []).map((date, i) => ({
            date,
            min_c: forecast.daily.temperature_2m_min?.[i],
            max_c: forecast.daily.temperature_2m_max?.[i],
            conditions: WMO_WEATHER_CODES[forecast.daily.weather_code?.[i]] ?? 'Unknown'
        }))
    });
}

function getCurrentTime({ timezone } = {}) {
    const timeZone = timezone || 'UTC';
    let formatter;
    try {
        formatter = new Intl.DateTimeFormat('en-GB', {
            timeZone,
            dateStyle: 'full',
            timeStyle: 'long',
            hour12: false
        });
    } catch {
        throw new Error(`Unknown timezone "${timezone}". Use an IANA name like "Africa/Cairo" or "Asia/Riyadh".`);
    }
    return JSON.stringify({
        timezone: timeZone,
        current_time: formatter.format(new Date()),
        iso_utc: new Date().toISOString()
    });
}

// Safe arithmetic evaluator - a small recursive-descent parser, no eval().
const MATH_FUNCTIONS = {
    sqrt: Math.sqrt,
    abs: Math.abs,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    log: Math.log10,
    ln: Math.log,
    exp: Math.exp,
    min: Math.min,
    max: Math.max,
    pow: Math.pow
};

const MATH_CONSTANTS = { pi: Math.PI, e: Math.E };

function evaluateExpression(expression) {
    let pos = 0;
    const input = expression;

    const peek = () => {
        while (pos < input.length && /\s/.test(input[pos])) pos++;
        return input[pos];
    };
    const fail = (message) => {
        throw new Error(`${message} (at position ${pos} in "${input}")`);
    };

    function parseExpression() {
        let value = parseTerm();
        for (;;) {
            const ch = peek();
            if (ch === '+') {
                pos++;
                value += parseTerm();
            } else if (ch === '-') {
                pos++;
                value -= parseTerm();
            } else {
                return value;
            }
        }
    }

    function parseTerm() {
        let value = parseFactor();
        for (;;) {
            const ch = peek();
            if (ch === '*') {
                pos++;
                value *= parseFactor();
            } else if (ch === '/') {
                pos++;
                value /= parseFactor();
            } else if (ch === '%') {
                pos++;
                value %= parseFactor();
            } else {
                return value;
            }
        }
    }

    function parseFactor() {
        const base = parseUnary();
        if (peek() === '^') {
            pos++;
            return Math.pow(base, parseFactor()); // right-associative
        }
        return base;
    }

    function parseUnary() {
        const ch = peek();
        if (ch === '-') {
            pos++;
            return -parseUnary();
        }
        if (ch === '+') {
            pos++;
            return parseUnary();
        }
        return parsePrimary();
    }

    function parsePrimary() {
        const ch = peek();
        if (ch === '(') {
            pos++;
            const value = parseExpression();
            if (peek() !== ')') fail('Expected closing parenthesis');
            pos++;
            return value;
        }
        if (/[0-9.]/.test(ch ?? '')) {
            const match = /^\d*\.?\d+(?:[eE][+-]?\d+)?/.exec(input.slice(pos));
            if (!match) fail('Invalid number');
            pos += match[0].length;
            return parseFloat(match[0]);
        }
        if (/[a-zA-Z]/.test(ch ?? '')) {
            const match = /^[a-zA-Z]+/.exec(input.slice(pos));
            const name = match[0].toLowerCase();
            pos += match[0].length;
            if (name in MATH_CONSTANTS) return MATH_CONSTANTS[name];
            if (name in MATH_FUNCTIONS) {
                if (peek() !== '(') fail(`Expected "(" after function "${name}"`);
                pos++;
                const args = [parseExpression()];
                while (peek() === ',') {
                    pos++;
                    args.push(parseExpression());
                }
                if (peek() !== ')') fail('Expected closing parenthesis');
                pos++;
                return MATH_FUNCTIONS[name](...args);
            }
            fail(`Unknown identifier "${name}"`);
        }
        fail(ch === undefined ? 'Unexpected end of expression' : `Unexpected character "${ch}"`);
    }

    const result = parseExpression();
    if (peek() !== undefined) fail(`Unexpected character "${peek()}"`);
    if (!Number.isFinite(result)) throw new Error('The expression did not evaluate to a finite number.');
    return result;
}

function calculate({ expression }) {
    if (!expression || typeof expression !== 'string') {
        throw new Error('The "expression" parameter is required and must be a string.');
    }
    const result = evaluateExpression(expression);
    return JSON.stringify({ expression, result });
}

// Tool definitions sent to the Claude API.
export const AGENT_TOOLS = [
    {
        name: 'get_weather',
        description:
            'Get the current weather and a 3-day forecast for a location anywhere in the world. ' +
            'Uses the free Open-Meteo service. Temperatures are in Celsius.',
        input_schema: {
            type: 'object',
            properties: {
                location: {
                    type: 'string',
                    description: 'City or place name, in any language, e.g. "Cairo", "الرياض", "Berlin".'
                }
            },
            required: ['location']
        }
    },
    {
        name: 'get_current_time',
        description: 'Get the current date and time, optionally in a specific timezone.',
        input_schema: {
            type: 'object',
            properties: {
                timezone: {
                    type: 'string',
                    description: 'IANA timezone name, e.g. "Africa/Cairo", "Asia/Riyadh", "Europe/London". Defaults to UTC.'
                }
            },
            required: []
        }
    },
    {
        name: 'calculate',
        description:
            'Evaluate a mathematical expression exactly. Supports + - * / % ^, parentheses, ' +
            'constants (pi, e) and functions: sqrt, abs, round, floor, ceil, sin, cos, tan, log (base 10), ln, exp, min, max, pow. ' +
            'Use this for any non-trivial arithmetic instead of computing mentally.',
        input_schema: {
            type: 'object',
            properties: {
                expression: {
                    type: 'string',
                    description: 'The expression to evaluate, e.g. "(1250 * 0.85) + sqrt(144)".'
                }
            },
            required: ['expression']
        }
    }
];

const TOOL_EXECUTORS = {
    get_weather: getWeather,
    get_current_time: getCurrentTime,
    calculate: calculate
};

// Runs a tool call from Claude. Never throws: errors are returned as tool results
// with isError=true so the model can see what went wrong and recover.
export async function executeTool(name, input) {
    const executor = TOOL_EXECUTORS[name];
    if (!executor) {
        return { content: `Unknown tool: ${name}`, isError: true };
    }
    try {
        return { content: await executor(input ?? {}), isError: false };
    } catch (error) {
        return { content: `Tool error: ${error?.message ?? String(error)}`, isError: true };
    }
}
