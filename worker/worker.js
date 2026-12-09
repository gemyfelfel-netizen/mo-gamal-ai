// Mo Gamal AI - shared endpoint
// Keys stay on the server. Providers are chained. The Gemini model is
// discovered from the key itself, so no model id is hardcoded.

const ORDER = ['gemini', 'groq', 'cerebras', 'mistral', 'openrouter', 'huggingface'];
const OPENAI_BASE = {
    groq: 'https://api.groq.com/openai/v1',
    cerebras: 'https://api.cerebras.ai/v1',
    mistral: 'https://api.mistral.ai/v1',
    openrouter: 'https://openrouter.ai/api/v1',
    huggingface: 'https://router.huggingface.co/v1',
};
const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts', 'gemini-2.5-flash-tts'];

const num = (v, d) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : d;
};

const json = (obj, status, extra) => new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...(extra || {}) },
});

function cors(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    return {
        'access-control-allow-origin': allowed.length === 0 ? '*' : (allowed.includes(origin) ? origin : allowed[0]),
        'access-control-allow-methods': 'POST, GET, OPTIONS',
        'access-control-allow-headers': 'content-type, authorization, x-account',
        'access-control-max-age': '86400',
    };
}

const gemKey = (env) => String(env.GEMINI_KEY || '').trim();

function others(env) {
    const out = [];
    for (const id of ORDER) {
        if (id === 'gemini') continue;
        const key = String(env[id.toUpperCase() + '_KEY'] || '').trim();
        if (key) out.push({ id, key, model: String(env[id.toUpperCase() + '_MODEL'] || '').trim() });
    }
    return out;
}

// موديلات جوجل المتاحة على المفتاح نفسه
async function geminiModels(key) {
    const res = await fetchT('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': key } }, 12000);
    if (!res.ok) throw new Error('models http ' + res.status);
    const data = await res.json();
    const ids = (data?.models ?? []).map((m) => String(m.name || '').replace(/^models\//, '')).filter(Boolean);
    return ids;
}

// كل نداء بيتقفل في وقت محدد: مفيش طلب بيفضل مفتوح.
const ATTEMPT_MS = 11000;
const TOTAL_MS = 26000;
function timed(ms) {
    const ctl = new AbortController();
    const id = setTimeout(() => { try { ctl.abort(); } catch (e) { /* ignore */ } }, Math.max(1500, ms));
    return { signal: ctl.signal, done: () => clearTimeout(id) };
}
function timedOut() {
    const err = new Error('timeout');
    err.status = 0;
    err.timeout = true;
    return err;
}

// نفس الفكرة لباقي النداءات: استجابة أو مقاطعة، مفيش انتظار مفتوح.
async function fetchT(url, opts, ms) {
    const t = timed(ms);
    try {
        return await fetch(url, { ...(opts || {}), signal: t.signal });
    } catch (e) {
        if (e && (e.name === 'AbortError' || t.signal.aborted)) throw timedOut();
        throw e;
    } finally {
        t.done();
    }
}

function textModels(ids) {
    const bad = /embed|tts|image|vision|live|audio|computer|decision|native|banana|imagen|veo|robotics|transcribe|omni/i;
    const good = ids.filter((i) => /^gemini-/.test(i) && !bad.test(i));
    const ver = (i) => {
        const m = /^gemini-(\d+(?:\.\d+)?)/.exec(i);
        return m ? parseFloat(m[1]) : 0;
    };
    const kind = (i) => {
        if (/flash-lite$/.test(i)) return 0;
        if (/flash-lite-preview/.test(i)) return 1;
        if (/flash$/.test(i)) return 2;
        if (/flash-preview/.test(i)) return 3;
        if (/pro$/.test(i)) return 4;
        return 5;
    };
    // العائلات المعروفة الأول (flash-lite ثم flash ثم pro، والأحدث رقمًا قبل)، وبعدها أسماء بكودنيم وآخر حاجة.
    const rank = (i) => (/^gemini-\d+(?:\.\d+)?-(flash-lite|flash|pro)(-preview)?$/.test(i) ? 0 : /^gemini-(flash-lite|flash|pro)-latest$/.test(i) ? 1 : 2);
    return good.sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a) || kind(a) - kind(b) || b.length - a.length);
}

// موديلات الصوت من المفتاح نفسه، الأحدث الأول.
async function ttsModels(env, key) {
    if (env.CAPS) {
        try {
            const c = await env.CAPS.get('gtts', 'json');
            if (c && Array.isArray(c.list) && c.list.length && Date.now() - c.at < 600000) return c.list;
        } catch (e) { /* ignore cache */ }
    }
    let list = [];
    try {
        const ids = await geminiModels(key);
        list = ids.filter((i) => /tts/.test(i) && !/live/i.test(i));
    } catch (e) { list = []; }
    if (!list.length) list = TTS_MODELS.slice();
    const ver = (i) => { const m = /^gemini-(\d+(?:\.\d+)?)/.exec(i); return m ? parseFloat(m[1]) : 0; };
    const kind = (i) => (/flash-lite-tts$/.test(i) ? 1 : /flash-tts$/.test(i) ? 0 : /pro.*tts$/.test(i) ? 2 : 1);
    list.sort((a, b) => ver(b) - ver(a) || kind(a) - kind(b));
    if (env.CAPS) { try { await env.CAPS.put('gtts', JSON.stringify({ at: Date.now(), list })); } catch (e) { /* ignore */ } }
    return list;
}

// الموديلات اللي رجّعت 404 (اتقفلت على الحساب) بنحفظها ونستبعدها لحد ما تتشال.
async function deadList(env) {
    if (!env.CAPS) return [];
    try {
        const v = await env.CAPS.get('gdead', 'json');
        return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
}

// موديل رجّع "الحصة خلصت": بنستبعده دقيقتين بدل ما نضرب محاولة بايظة في كل رسالة.
async function coolList(env) {
    if (!env.CAPS) return {};
    try {
        const v = await env.CAPS.get('gcool', 'json');
        return v && typeof v === 'object' ? v : {};
    } catch (e) { return {}; }
}

async function markCool(env, model, sec = 120) {
    if (!env.CAPS || !model) return;
    try {
        const c = await coolList(env);
        c[model] = Date.now() + sec * 1000;
        await env.CAPS.put('gcool', JSON.stringify(c));
    } catch (e) { /* best effort */ }
}

async function markDead(env, model) {
    if (!env.CAPS || !model) return;
    try {
        const d = await deadList(env);
        if (!d.includes(model)) { d.push(model); await env.CAPS.put('gdead', JSON.stringify(d.slice(-20))); }
        const cached = await env.CAPS.get('gmodel');
        if (cached === model) await env.CAPS.delete('gmodel');
    } catch (e) { /* best effort */ }
}

// قايمة موديلات المفتاح، محفوظة في KV عشر دقايق عشان منضربش جوجل في كل رسالة.
async function keyModels(env, key, maxAgeMs = 600000) {
    if (env.CAPS) {
        try {
            const c = await env.CAPS.get('glist', 'json');
            if (c && Array.isArray(c.ids) && c.ids.length && Date.now() - c.at < maxAgeMs) return c.ids;
        } catch (e) { /* ignore cache */ }
    }
    const ids = await geminiModels(key);
    if (env.CAPS) { try { await env.CAPS.put('glist', JSON.stringify({ at: Date.now(), ids })); } catch (e) { /* ignore */ } }
    return ids;
}

// أصوات TTS من المفتاح نفسه، عشان الصفحة متحتاجش مفتاح.
async function geminiVoices(key, qs) {
    const res = await fetchT('https://generativelanguage.googleapis.com/v1beta/voices' + qs, { headers: { 'x-goog-api-key': key } }, 12000);
    if (!res.ok) throw new Error('voices http ' + res.status);
    const data = await res.json();
    const out = [];
    const walk = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { for (const x of node) walk(x); return; }
        const id = typeof node.id === 'string' ? node.id : (typeof node.name === 'string' ? node.name.replace(/^voices\//, '') : '');
        const lc = String(node.language_code || node.languageCode || '');
        if (id && lc) {
            out.push({ id, name: String(node.display_name || node.displayName || id), lang: lc, accent: String(node.accent || ''), gender: String(node.gender || '') });
        }
        for (const k of Object.keys(node)) if (node[k] && typeof node[k] === 'object') walk(node[k]);
    };
    walk(data);
    return out;
}

const IMG_RULES = [
    'You turn a user\'s description into ONE English prompt for a photorealistic photograph.',
    'Rules: translate faithfully. Keep every subject, age, gender, clothing, place, time of day and mood that the user described. Invent nothing, drop nothing, do not reinterpret the scene.',
    'If the subject is a person, state gender and age explicitly (for example "elderly man in his seventies") and keep the clothing they mentioned.',
    'Derive lighting, colour palette and atmosphere only from the mood of the text: horror and dread = dark, tense, cold palette, deep shadows, fog; mystery = low-key light, cool desaturated palette, long shadows; fantasy = magical ethereal light, rich saturated palette; historical = period-accurate warm dusty light; comedy = bright natural light, warm palette.',
    'End with: real photography, natural skin texture with visible pores, no airbrushing, no beauty retouching, no plastic look, sharp focus, no cartoon, no text, no letters, no watermark, no logo.',
    'Reply with the English prompt only, one paragraph, 60 to 90 words. No quotes, no explanation.',
].join(' ');

async function rewritePrompt(env, text, tone) {
    const key = gemKey(env);
    if (!key) return '';
    const ask = `${IMG_RULES}${tone ? ' Mood given by the user: ' + tone + '.' : ''}

User text:\n${String(text).slice(0, 3000)}`;
    const ids = await keyModels(env, key);
    const list = textModels(ids).slice(0, 3);
    for (const model of list) {
        try {
            const out = (await geminiText(key, model, ask, false, null, 12000)).trim();
            if (out) return out.replace(/^["']+|["']+$/g, '').slice(0, 1200);
        } catch (e) { /* جرّب اللي بعده */ }
    }
    return '';
}

async function geminiText(key, model, prompt, jsonMode, image, ms = ATTEMPT_MS) {
    const reqParts = [{ text: prompt }];
    if (image && image.data) reqParts.push({ inline_data: { mime_type: image.mime || 'image/jpeg', data: image.data } });
    const t = timed(ms);
    let res;
    try {
        res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({
                contents: [{ role: 'user', parts: reqParts }],
                generationConfig: jsonMode
                    ? { responseMimeType: 'application/json', temperature: 0.9, maxOutputTokens: 8000 }
                    : { temperature: 0.8, maxOutputTokens: 8000 },
            }),
            signal: t.signal,
        });
    } catch (e) {
        t.done();
        if (e && (e.name === 'AbortError' || t.signal.aborted)) throw timedOut();
        throw e;
    }
    let data = null;
    try {
        if (!res.ok) {
            let detail = '';
            try { detail = String((await res.json())?.error?.message || '').slice(0, 200); } catch (e) { /* ignore */ }
            const err = new Error(`http ${res.status}${detail ? ': ' + detail : ''}`);
            err.status = res.status;
            throw err;
        }
        data = await res.json();
    } catch (e) {
        if (e && (e.name === 'AbortError' || t.signal.aborted)) throw timedOut();
        throw e;
    } finally {
        t.done();
    }
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!parts?.length) throw new Error('empty');
    return parts.map((x) => x.text || '').join('');
}

async function openaiText(p, prompt, jsonMode, ms = ATTEMPT_MS) {
    const res = await fetchT(OPENAI_BASE[p.id] + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + p.key },
        body: JSON.stringify({
            model: p.model, messages: [{ role: 'user', content: prompt }], temperature: 0.8, max_tokens: 6000,
            ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
        }),
    }, ms);
    if (!res.ok) {
        let detail = '';
        try { detail = String((await res.json())?.error?.message || '').slice(0, 200); } catch (e) { /* ignore */ }
        const err = new Error(`http ${res.status}${detail ? ': ' + detail : ''}`);
        err.status = res.status;
        throw err;
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('empty');
    return String(text);
}

async function capCheck(env, ip) {
    const budget = num(env.DAILY_BUDGET, 200);
    const perIpDay = num(env.IP_DAILY, 40);
    const gapRaw = Number(env.IP_GAP_SEC);
    const gap = Number.isFinite(gapRaw) && gapRaw >= 0 ? gapRaw : 8;
    const day = new Date().toISOString().slice(0, 10);
    if (!env.CAPS) return { ok: true, left: budget };
    let st = null;
    try { st = await env.CAPS.get('state', 'json'); } catch (e) { st = null; }
    if (!st || st.day !== day) st = { day, total: 0, ips: {}, last: {} };
    if (st.total >= budget) return { ok: false, reason: 'budget', retry_after: 600 };
    const used = st.ips[ip] || 0;
    if (used >= perIpDay) return { ok: false, reason: 'ip_daily', retry_after: 600 };
    const last = st.last[ip] || 0;
    const now = Date.now();
    if (now - last < gap * 1000) return { ok: false, reason: 'gap', retry_after: Math.ceil((gap * 1000 - (now - last)) / 1000) };
    st.total += 1;
    st.ips[ip] = used + 1;
    st.last[ip] = now;
    if (Object.keys(st.ips).length > 400) {
        const keep = {};
        let n = 0;
        for (const k of Object.keys(st.ips)) { if (n++ >= 200) break; keep[k] = st.ips[k]; }
        st.ips = keep;
        st.last = {};
    }
    try { await env.CAPS.put('state', JSON.stringify(st)); } catch (e) { /* best effort */ }
    return { ok: true, left: budget - st.total };
}

function pcmToWav(b64pcm, rate) {
    const bin = atob(b64pcm);
    const len = bin.length;
    const buf = new ArrayBuffer(44 + len);
    const dv = new DataView(buf);
    const put = (off, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(off + i, str.charCodeAt(i)); };
    put(0, 'RIFF'); dv.setUint32(4, 36 + len, true); put(8, 'WAVE');
    put(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    put(36, 'data'); dv.setUint32(40, len, true);
    const out = new Uint8Array(buf);
    for (let i = 0; i < len; i++) out[44 + i] = bin.charCodeAt(i);
    let s = '';
    for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
    return btoa(s);
}

function ttsStyle(style, lang, dialect, strict) {
    // إرشادات الأداء بتتبعت في speech_metadata.style، والكلام اللي بيتقال هو جملة المستخدم بس.
    const bits = [];
    const st = String(style || '').trim();
    if (st) bits.push(st);
    const dia = String(dialect || '').trim();
    if (dia && st.toLowerCase().indexOf(dia.toLowerCase()) < 0) bits.push(dia);
    if (strict) bits.push('no English or foreign words at all');
    return bits.join('; ').slice(0, 260);
}

async function geminiTts(key, model, text, voice, style, lang, dialect, strict) {
    const st = ttsStyle(style, lang, dialect, strict);
    const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const ttsHd = { 'content-type': 'application/json', 'x-goog-api-key': key };
    const ttsBody = (withStyle) => JSON.stringify({
        contents: [{ parts: [withStyle && st ? { text, speechMetadata: { style: st } } : { text }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    });
    let res = await fetchT(ttsUrl, { method: 'POST', headers: ttsHd, body: ttsBody(true) }, 20000);
    if (res.status === 400 && st) {
        // لو الموديل ما بيعرفش speech_metadata: بنبعت النص لوحده. الأهم إن الإرشادات ما تتقالش.
        const alt = await fetchT(ttsUrl, { method: 'POST', headers: ttsHd, body: ttsBody(false) }, 20000);
        if (alt.status !== 400) res = alt;
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('http ' + res.status);
    const data = await res.json();
    for (const part of (data?.candidates?.[0]?.content?.parts ?? [])) {
        const inline = part.inlineData || part.inline_data;
        if (inline?.data) {
            const mime = String(inline.mimeType || inline.mime_type || '');
            const rate = Number((/rate=(\d+)/.exec(mime) || [])[1] || 24000);
            if (/wav|mpeg|mp3|ogg/i.test(mime)) return { audio: inline.data, mime };
            return { audio: pcmToWav(inline.data, rate), mime: 'audio/wav' };
        }
    }
    return null;
}

// بندقق إن الصوت ما نطقش إنجليزي وسط العربي: نسمّعه ونشوف فيه حروف لاتينية.
async function latinLeak(env, key, audio, mime) {
    let models = [];
    try { models = textModels(await geminiModels(key)).slice(0, 2); } catch (e) { models = ['gemini-3.5-flash-lite']; }
    for (const model of models) {
        try {
            const t = await geminiTranscribe(key, model, audio, mime, 'ar');
            if (t) return /[A-Za-z]/.test(t);
        } catch (e) { /* جرّب اللي بعده */ }
    }
    return false;
}

async function geminiTranscribe(key, model, audio, mime, hint) {
    const prompt = [
        'You are a caption engine. Listen to the audio and transcribe every spoken word in the language actually spoken. Do not translate.',
        'Break the speech into short caption lines: at most 7 words each, splitting at natural pauses and sentence ends.',
        hint ? `The expected language is ${hint}.` : '',
        'Return ONLY a JSON array of objects with keys start (number, seconds from the start of the audio), end (number, seconds) and text (string, exactly the spoken words).',
        'No commentary, no markdown, no extra keys.',
    ].filter(Boolean).join(' ');
    const res = await fetchT(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime || 'audio/wav', data: audio } }] }],
            generationConfig: { temperature: 0.15, responseMimeType: 'application/json' },
        }),
    }, 25000);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('http ' + res.status);
    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts ?? []).map((x) => x.text || '').join('');
    return text || null;
}

// ===== حسابات =====
// الباسورد مابيتخزنش ولا بيتبعت للسيرفر خالص.
// المتصفح بيعمل PBKDF2 بعدّادات عالية وبيبعت verifier، والسيرفر بيخزّن SHA-256(pepper + verifier).
const _enc = new TextEncoder();
const _b64d = (str) => Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
const _b64e = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));

async function _sha256hex(str) {
    const h = await crypto.subtle.digest('SHA-256', _enc.encode(str));
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function _same(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
}

const STUDIOS = ['video', 'chat', 'motion', 'montage', 'image', 'voice', 'thumb', 'audiofilm'];

function defaultStudios() {
    const o = {};
    for (const k of STUDIOS) o[k] = 'free';
    return o;
}

// ===== الدخول بجوجل =====
// بنتحقق من توكن جوجل بنفسنا: مفتاحهم العام من جوجل، وتوقيع RS256، وبعدها الشروط.
const _b64u = (str) => Uint8Array.from(atob(String(str).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function googleKeys(env) {
    try {
        const cached = env.CAPS ? await env.CAPS.get('gkeys:jwks', 'json') : null;
        if (cached && Array.isArray(cached.keys) && cached.keys.length && cached.exp > Date.now()) return cached.keys;
    } catch (e) { /* الكاش مش متاح */ }
    const r = await fetchT('https://www.googleapis.com/oauth2/v3/certs', {}, 8000);
    if (!r.ok) return [];
    const j = await r.json();
    const keys = Array.isArray(j.keys) ? j.keys : [];
    try { if (env.CAPS && keys.length) await env.CAPS.put('gkeys:jwks', JSON.stringify({ exp: Date.now() + 3600000, keys }), { expirationTtl: 3600 }); } catch (e) { /* الكاش اختياري */ }
    return keys;
}
export async function googleVerify(env, cred) {
    const parts = String(cred || '').split('.');
    if (parts.length !== 3) return null;
    let head = null;
    let body = null;
    try {
        head = JSON.parse(new TextDecoder().decode(_b64u(parts[0])));
        body = JSON.parse(new TextDecoder().decode(_b64u(parts[1])));
    } catch (e) { return null; }
    const keys = await googleKeys(env);
    const jwk = keys.find((k) => k.kid === head.kid) || keys[0];
    if (!jwk || !jwk.n || !jwk.e) return null;
    let ok = false;
    try {
        const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty || 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
        ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, _b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    } catch (e) { return null; }
    if (!ok) return null;
    const now = Math.floor(Date.now() / 1000);
    if (!(Number(body.exp) > now)) return null;
    if (body.iss !== 'accounts.google.com' && body.iss !== 'https://accounts.google.com') return null;
    const want = String(env.GOOGLE_CLIENT_ID || '').trim();
    if (!want || body.aud !== want) return null;
    if (body.email_verified === false || body.email_verified === 'false') return null;
    const email = String(body.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return null;
    return { email, sub: String(body.sub || ''), name: String(body.name || '') };
}

export async function accountIdFor(email) {
    return 'acc:' + (await _sha256hex(String(email || '').trim().toLowerCase())).slice(0, 24);
}

/** بتبني سجل الحساب. الدور بييجي من OWNER_EMAIL بس، ومفيش أي طريقة تانية. */
export async function buildAccount(env, email, verifier, salt, iter) {
    const mail = String(email || '').trim().toLowerCase();
    const id = await accountIdFor(mail);
    const pepper = String(env.ACCOUNT_PEPPER || '');
    if (!pepper) throw new Error('no_pepper');
    const owner = String(env.OWNER_EMAIL || '').trim().toLowerCase();
    return {
        id,
        email: mail,
        salt: String(salt || ''),
        iter: Number(iter) || 0,
        ver: await _sha256hex(pepper + ':' + String(verifier || '')),
        role: owner && mail === owner ? 'owner' : 'user',
        studios: defaultStudios(),
        createdAt: Date.now(),
    };
}

/** مقارنة ثابتة الوقت للـ verifier. */
export async function checkVerifier(env, acc, verifier) {
    const pepper = String(env.ACCOUNT_PEPPER || '');
    if (!pepper || !acc || !acc.ver) return false;
    const h = await _sha256hex(pepper + ':' + String(verifier || ''));
    return _same(h, acc.ver);
}

export function studioAllowed(acc, studio) {
    if (!acc) return false;
    if (acc.role === 'owner') return true;
    const v = (acc.studios || {})[studio];
    return v === 'free';
}

// ===== العدّادات والحدود (D1) =====
// الحدّ الافتراضي لكل حساب في اليوم. 0 = بلا حدّ.
export const USAGE_CAPS = {
    image: { cap: 60, unit: 'calls' },
    voice: { cap: 30, unit: 'calls' },
    captions: { cap: 30, unit: 'calls' },
    text: { cap: 60, unit: 'calls' },
};
export const FEATURE_AR = { image: 'توليد الصور', voice: 'الصوت', captions: 'الكابشن', text: 'النصوص' };
let _schemaOk = false;

export function dayKey(d) { return (d || new Date()).toISOString().slice(0, 10); }
export function resetAt() { const n = new Date(); n.setUTCHours(24, 0, 0, 0); return n.toISOString(); }

/** بيعمل الجداول أول مرة. لو مفيش D1 بيرجّع false من غير ما يقع. */
export async function ensureSchema(env) {
    if (!env || !env.DB) return false;
    if (_schemaOk) return true;
    try {
        await env.DB.batch([
            env.DB.prepare('CREATE TABLE IF NOT EXISTS usage(day TEXT NOT NULL, acc TEXT NOT NULL, feature TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, secs INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, acc, feature))'),
            env.DB.prepare('CREATE TABLE IF NOT EXISTS limits(acc TEXT NOT NULL, feature TEXT NOT NULL, cap INTEGER NOT NULL, unit TEXT NOT NULL, PRIMARY KEY(acc, feature))'),
            env.DB.prepare('CREATE TABLE IF NOT EXISTS projects(acc TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(acc, id))'),
        ]);
        _schemaOk = true;
        return true;
    } catch (e) { return false; }
}

/** بيسجّل استخدام. الوحدة إما نداءات أو ثواني. */
export async function noteUsage(env, acc, feature, unit, amount) {
    if (!acc || !acc.id) return false;
    if (!(await ensureSchema(env))) return false;
    const n = Math.max(0, Math.round(Number(amount) || 0));
    if (!n) return false;
    const calls = unit === 'seconds' ? 0 : n;
    const secs = unit === 'seconds' ? n : 0;
    try {
        await env.DB.prepare('INSERT INTO usage(day,acc,feature,calls,secs) VALUES(?,?,?,?,?) ON CONFLICT(day,acc,feature) DO UPDATE SET calls=calls+excluded.calls, secs=secs+excluded.secs')
            .bind(dayKey(), acc.id, feature, calls, secs).run();
        return true;
    } catch (e) { return false; }
}

export async function capFor(env, accId, feature) {
    const base = USAGE_CAPS[feature] || { cap: 0, unit: 'calls' };
    if (!(await ensureSchema(env))) return { cap: base.cap, unit: base.unit, source: 'default' };
    try {
        const row = await env.DB.prepare('SELECT cap, unit FROM limits WHERE acc=? AND feature=?').bind(accId, feature).first();
        if (row && Number(row.cap) >= 0) return { cap: Number(row.cap), unit: String(row.unit || base.unit), source: 'account' };
    } catch (e) { /* الحدّ الافتراضي */ }
    return { cap: base.cap, unit: base.unit, source: 'default' };
}

export async function usageToday(env, accId, feature) {
    if (!(await ensureSchema(env))) return { calls: 0, secs: 0 };
    try {
        const row = await env.DB.prepare('SELECT calls, secs FROM usage WHERE day=? AND acc=? AND feature=?').bind(dayKey(), accId, feature).first();
        return { calls: Number((row && row.calls) || 0), secs: Number((row && row.secs) || 0) };
    } catch (e) { return { calls: 0, secs: 0 }; }
}

/** لو الحساب عدّى الحدّ بيرجّع بيانات الرد، وإلا null. */
export async function quotaBlock(env, acc, feature) {
    if (!acc || !acc.id || !env.DB) return null;
    const lim = await capFor(env, acc.id, feature);
    if (!lim.cap) return null;
    const used = await usageToday(env, acc.id, feature);
    const n = lim.unit === 'seconds' ? used.secs : used.calls;
    if (n < lim.cap) return null;
    return { error: 'cap', feature, unit: lim.unit, cap: lim.cap, used: n, reset: resetAt() };
}

/** مين موجود دلوقتي: شوفناه في آخر ٥ دقايق. تقريبي بطبيعته. */
export async function presence(env) {
    if (!env || !env.CAPS) return { count: 0, configured: false };
    try {
        const list = await env.CAPS.list({ prefix: 'seen:', limit: 1000 });
        const now = Date.now();
        let n = 0;
        for (const k of list.keys) {
            const v = Number(await env.CAPS.get(k.name));
            if (v && now - v < 5 * 60 * 1000) n++;
        }
        return { count: n, configured: true };
    } catch (e) { return { count: 0, configured: false }; }
}

export default {
    async fetch(req, env) {
        const h = cors(req, env);
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
        const url = new URL(req.url);
        // ===== مسارات الحسابات =====
        const r0 = url.pathname.replace(/\/+$/, '') || '/';
        if (r0 === '/api/account/signup' || r0 === '/api/account/login' || r0 === '/api/account/me' || r0 === '/api/account/salt' || r0 === '/api/account/google') {
            if (!env.CAPS) return json({ error: 'no_store' }, 503, h);
            const sessionFor = async (acc) => {
                const raw = crypto.getRandomValues(new Uint8Array(24));
                const tok = btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
                await env.CAPS.put('accsess:' + tok, JSON.stringify({ id: acc.id, exp: Date.now() + 12 * 3600 * 1000 }), { expirationTtl: 43200 });
                return tok;
            };
            const publicAcc = (a) => ({ id: a.id, email: a.email, role: a.role, studios: a.studios });
            // توكن بوابة الموقع: نفس اللي /api/login بيديه، عشان اللي داخل بجوجل يدخل من غير كلمة السر.
            const gateSession = async () => {
                const tok = Array.from(crypto.getRandomValues(new Uint8Array(24))).map((x) => x.toString(16).padStart(2, '0')).join('');
                await env.CAPS.put('sess:' + tok, JSON.stringify({ at: Date.now() }), { expirationTtl: 2592000 });
                return tok;
            };
            if (r0 === '/api/account/google') {
                if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
                let gb = null;
                try { gb = await req.json(); } catch (e) { gb = null; }
                const g = await googleVerify(env, gb && gb.credential);
                if (!g) return json({ error: 'google' }, 401, h);
                const gid = await accountIdFor(g.email);
                let acc = await env.CAPS.get('acct:' + gid, 'json');
                if (!acc) {
                    const owner = String(env.OWNER_EMAIL || '').trim().toLowerCase();
                    acc = { id: gid, email: g.email, salt: '', iter: 0, ver: '', role: owner && g.email === owner ? 'owner' : 'user', studios: defaultStudios(), createdAt: Date.now(), google: true, provider: 'google' };
                } else {
                    acc = { ...acc, google: true, provider: acc.provider || 'google' };
                }
                acc.lastSeen = Date.now();
                await env.CAPS.put('acct:' + gid, JSON.stringify(acc));
                const tok = await sessionFor(acc);
                const gate = await gateSession();
                return json({ ok: true, token: tok, gate, account: publicAcc(acc) }, 200, h);
            }
            if (r0 === '/api/account/salt') {
                if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
                let sb = null;
                try { sb = await req.json(); } catch (e) { sb = null; }
                const em = String((sb && sb.email) || '').trim().toLowerCase();
                const id0 = await accountIdFor(em);
                const a0 = await env.CAPS.get('acct:' + id0, 'json');
                // لو الإيميل مش موجود بنرجّع ملح عشوائي بنفس الشكل، عشان محدش يعرف مين مسجّل.
                const salt = a0 ? a0.salt : btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
                return json({ ok: true, salt, iter: a0 ? a0.iter : 210000 }, 200, h);
            }
            if (r0 === '/api/account/me') {
                const auth = req.headers.get('authorization') || '';
                const tok = auth.replace(/^Bearer\s+/i, '');
                if (!tok) return json({ error: 'auth' }, 401, h);
                const sess = await env.CAPS.get('accsess:' + tok, 'json');
                if (!sess || !sess.exp || sess.exp < Date.now()) return json({ error: 'expired' }, 401, h);
                const acc = await env.CAPS.get('acct:' + sess.id, 'json');
                if (!acc) return json({ error: 'gone' }, 401, h);
                return json({ ok: true, account: publicAcc(acc) }, 200, h);
            }
            if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
            let bd = null;
            try { bd = await req.json(); } catch (e) { bd = null; }
            const email = String((bd && bd.email) || '').trim().toLowerCase();
            const verifier = String((bd && bd.verifier) || '');
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return json({ error: 'email' }, 400, h);
            if (verifier.length < 20) return json({ error: 'verifier' }, 400, h);
            if (r0 === '/api/account/signup') {
                const salt = String((bd && bd.salt) || '');
                const iter = Number((bd && bd.iter) || 0);
                if (!salt || !iter) return json({ error: 'salt' }, 400, h);
                let acc;
                try { acc = await buildAccount(env, email, verifier, salt, iter); } catch (e) { return json({ error: String((e && e.message) || e) }, 503, h); }
                const exists = await env.CAPS.get('acct:' + acc.id, 'json');
                if (exists) return json({ error: 'taken' }, 409, h);
                await env.CAPS.put('acct:' + acc.id, JSON.stringify(acc));
                const tok = await sessionFor(acc);
                return json({ ok: true, token: tok, account: publicAcc(acc) }, 200, h);
            }
            const id = await accountIdFor(email);
            const acc = await env.CAPS.get('acct:' + id, 'json');
            if (!acc || !(await checkVerifier(env, acc, verifier))) return json({ error: 'bad' }, 401, h);
            const tok = await sessionFor(acc);
            return json({ ok: true, token: tok, account: publicAcc(acc) }, 200, h);
        }
        const route = url.pathname; if(route==='/api/account/setpass'){if(req.method!=='POST')return json({error:'method'},405,h);const G=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'').trim();if(!G||!(await env.CAPS.get('sess:'+G)))return json({error:'gate'},401,h);let B=null;try{B=await req.json()}catch(e){B=null}const E=String((B&&B.email)||'').trim().toLowerCase(),O=String(env.OWNER_EMAIL||'').trim().toLowerCase();if(!O||E!==O)return json({error:'forbidden'},403,h);const S=String((B&&B.salt)||''),I=Number((B&&B.iter)||0),V=String((B&&B.verifier)||'');if(!S||!I||V.length<20)return json({error:'input'},400,h);const A=await env.CAPS.get('acct:'+await accountIdFor(E),'json');if(!A)return json({error:'no_account'},404,h);if(A.ver)return json({error:'has_password'},409,h);const P=String(env.ACCOUNT_PEPPER||'');if(!P)return json({error:'no_pepper'},503,h);A.salt=S;A.iter=I;A.ver=await _sha256hex(P+':'+V);A.role='owner';await env.CAPS.put('acct:'+A.id,JSON.stringify(A));const K=Array.from(crypto.getRandomValues(new Uint8Array(24))).map(x=>x.toString(16).padStart(2,'0')).join('');await env.CAPS.put('accsess:'+K,JSON.stringify({id:A.id,exp:Date.now()+43200000}),{expirationTtl:43200});return json({ok:true,token:K,account:{id:A.id,email:A.email,role:A.role,studios:A.studios}},200,h)}

// [redacted before publishing this backup] This line holds a SHA-256 hash of the site password.
// It is not a binding and it is fast to crack offline, so it stays out of a public repo.

        // الصحة بس، من غير أي أسرار ولا موديلات
        if (route === '/health') return json({ ok: true, time: new Date().toISOString() }, 200, h);
        // إعدادات عامة: الـclient id بتاع جوجل مش سر، والصفحة بتعرض الزرار بس لو موجود.
        if (route === '/api/google-config') return json({ ok: true, clientId: String(env.GOOGLE_CLIENT_ID || '').trim() }, 200, h);

        if (route === '/api/login') {
            if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
            if (!env.CAPS) return json({ error: 'no_store' }, 503, h);
            const ipL = req.headers.get('CF-Connecting-IP') || '';
            const hour = new Date().toISOString().slice(0, 13);
            const lk = 'login:' + ipL + ':' + hour;
            let tries = 0;
            try { tries = Number((await env.CAPS.get(lk)) || 0); } catch (e) { tries = 0; }
            if (tries >= 10) return json({ error: 'rate', retry_after: 3600 }, 429, h);
            try { await env.CAPS.put(lk, String(tries + 1), { expirationTtl: 3600 }); } catch (e) { /* ignore */ }
            let bd = null;
            try { bd = await req.json(); } catch (e) { bd = null; }
            const pw = String((bd && bd.password) || '');
            const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('aistudio-v1:' + pw));
            const hex = Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
            if (hex !== LOGIN_HASH) {
                await new Promise((r) => setTimeout(r, 700));
                return json({ error: 'bad_password' }, 401, h);
            }
            const tok = Array.from(crypto.getRandomValues(new Uint8Array(24))).map((x) => x.toString(16).padStart(2, '0')).join('');
            try { await env.CAPS.put('sess:' + tok, JSON.stringify({ at: Date.now() }), { expirationTtl: 2592000 }); } catch (e) { return json({ error: 'no_store' }, 503, h); }
            return json({ ok: true, token: tok }, 200, h);
        }

        // حساب صاحب الطلب (توكن الحساب بييجي في هيدر x-account، ولو مش موجود بنكمل كزائر)
        let acct = null;
        // كل /api محتاج توكن جلسة صالح
        if (route.indexOf('/api') === 0) {
            const auth = req.headers.get('Authorization') || '';
            const m = /^Bearer\s+(.+)$/i.exec(auth);
            let tok = m ? m[1].trim() : '';
            if (!tok) tok = String(url.searchParams.get('t') || '');
            if (!tok || !env.CAPS) return json({ error: 'auth' }, 401, h);
            let sess = null;
            try { sess = await env.CAPS.get('sess:' + tok); } catch (e) { sess = null; }
            if (!sess) return json({ error: 'auth' }, 401, h);if(!acct){const O=String(env.OWNER_EMAIL||'').trim().toLowerCase();if(O){const A0=await env.CAPS.get('acct:'+await accountIdFor(O),'json');if(A0)acct=A0}}
            const accTok = String(req.headers.get('x-account') || '').trim();
            if (accTok) {
                try {
                    const as = await env.CAPS.get('accsess:' + accTok, 'json');
                    if (as && as.exp && as.exp > Date.now()) acct = await env.CAPS.get('acct:' + as.id, 'json');
                } catch (e) { acct = null; }
                // حضور: بنكتب مرة كل دقيقة على الأكثر عشان ما ناكلش حصة الكتابة.
                if (acct) {
                    try {
                        const k = 'seen:' + acct.id;
                        const last = Number((await env.CAPS.get(k)) || 0);
                        if (!last || Date.now() - last > 60000) await env.CAPS.put(k, String(Date.now()), { expirationTtl: 600 });
                    } catch (e) { /* الحضور تقريبي */ }
                }
            }
            if (route === '/api/session') return json({ ok: true }, 200, h);
        }

        // ===== لوحة المالك =====
        if (route === '/api/admin/stats' || route === '/api/admin/limit') {
            if (!acct || acct.role !== 'owner') return json({ error: 'forbidden' }, 403, h);
            const day = dayKey();
            if (route === '/api/admin/limit') {
                if (req.method !== 'POST') return json({ error: 'method' }, 405, h);
                if (!env.DB) return json({ ok: false, error: 'no_db', configured: false }, 200, h);
                if (!(await ensureSchema(env))) return json({ ok: false, error: 'no_db', configured: false }, 200, h);
                let lb = null;
                try { lb = await req.json(); } catch (e) { lb = null; }
                let target = String((lb && lb.acc) || '').trim();
                if (target.indexOf('@') > 0) target = await accountIdFor(target);
                const feature = String((lb && lb.feature) || '').trim();
                const cap = Number((lb && lb.cap));
                const unit = String((lb && lb.unit) || (USAGE_CAPS[feature] || {}).unit || 'calls');
                if (!target || !USAGE_CAPS[feature] || !Number.isFinite(cap) || cap < 0) return json({ error: 'input' }, 400, h);
                try {
                    await env.DB.prepare('INSERT INTO limits(acc,feature,cap,unit) VALUES(?,?,?,?) ON CONFLICT(acc,feature) DO UPDATE SET cap=excluded.cap, unit=excluded.unit')
                        .bind(target, feature, Math.round(cap), unit === 'seconds' ? 'seconds' : 'calls').run();
                } catch (e) { return json({ error: 'db', why: String((e && e.message) || e) }, 503, h); }
                return json({ ok: true, acc: target, feature, cap: Math.round(cap), unit, note: 'الحدّ الجديد بيسري على الطلب اللي بعده فورًا' }, 200, h);
            }
            if (!env.DB) return json({ ok: true, configured: false, day, features: [], top: [], presence: { count: 0 }, message: 'تتبّع الاستخدام لسه مش متظبّط: محتاج قاعدة D1 مربوطة باسم DB.' }, 200, h);
            if (!(await ensureSchema(env))) return json({ ok: true, configured: false, day, features: [], top: [], presence: { count: 0 }, message: 'تتبّع الاستخدام لسه مش متظبّط: قاعدة D1 مش بتفتح.' }, 200, h);
            let feats = [];
            let top = [];
            let lims = [];
            try {
                const f = await env.DB.prepare('SELECT feature, SUM(calls) AS c, SUM(secs) AS s FROM usage WHERE day=? GROUP BY feature').bind(day).all();
                feats = (f && f.results) || [];
                const t = await env.DB.prepare('SELECT acc, SUM(calls) AS c, SUM(secs) AS s FROM usage WHERE day=? GROUP BY acc ORDER BY c DESC LIMIT 10').bind(day).all();
                top = (t && t.results) || [];
                const l = await env.DB.prepare('SELECT acc, feature, cap, unit FROM limits').all();
                lims = (l && l.results) || [];
            } catch (e) { return json({ ok: false, error: 'db', why: String((e && e.message) || e) }, 503, h); }
            const withEmail = [];
            for (const row of top) {
                let email = '';
                try { const a = await env.CAPS.get('acct:' + row.acc, 'json'); email = (a && a.email) || ''; } catch (e) { email = ''; }
                withEmail.push({ acc: row.acc, email, calls: Number(row.c || 0), secs: Number(row.s || 0) });
            }
            const pres = await presence(env);
            return json({
                ok: true, configured: true, day, reset: resetAt(),
                features: feats.map((x) => ({ feature: x.feature, ar: FEATURE_AR[x.feature] || x.feature, calls: Number(x.c || 0), secs: Number(x.s || 0), unit: (USAGE_CAPS[x.feature] || {}).unit || 'calls' })),
                top: withEmail, limits: lims, presence: pres,
            }, 200, h);
        }

        // ===== مشاريع الحساب على السيرفر =====
        if (route.indexOf('/api/projects/') === 0) {
            if (!acct || !acct.id) return json({ error: 'no_account' }, 401, h);
            if (!(await ensureSchema(env))) return json({ error: 'no_db', configured: false }, 503, h);
            const sub = route.slice('/api/projects/'.length);
            if (sub === 'list') {
                try {
                    const r = await env.DB.prepare('SELECT id, name, updated, length(body) AS size FROM projects WHERE acc=? ORDER BY updated DESC LIMIT 50').bind(acct.id).all();
                    return json({ ok: true, projects: (r && r.results) || [] }, 200, h);
                } catch (e) { return json({ error: 'db', why: String((e && e.message) || e) }, 503, h); }
            }
            let pb = null;
            try { pb = await req.json(); } catch (e) { pb = null; }
            const pid = String((pb && pb.id) || '').trim().slice(0, 120);
            if (sub === 'save') {
                if (!pid) return json({ error: 'id' }, 400, h);
                const name = String((pb && pb.name) || 'مشروع').slice(0, 120);
                const body = typeof (pb && pb.body) === 'string' ? pb.body : JSON.stringify(pb && pb.body);
                if (!body || body.length > 512 * 1024) return json({ error: 'too_large' }, 413, h);
                const now = Date.now();
                try {
                    await env.DB.prepare('INSERT INTO projects(acc,id,name,body,updated) VALUES(?,?,?,?,?) ON CONFLICT(acc,id) DO UPDATE SET name=excluded.name, body=excluded.body, updated=excluded.updated')
                        .bind(acct.id, pid, name, body, now).run();
                } catch (e) { return json({ error: 'db', why: String((e && e.message) || e) }, 503, h); }
                return json({ ok: true, id: pid, updated: now }, 200, h);
            }
            if (sub === 'load') {
                if (!pid) return json({ error: 'id' }, 400, h);
                try {
                    const row = await env.DB.prepare('SELECT id, name, body, updated FROM projects WHERE acc=? AND id=?').bind(acct.id, pid).first();
                    if (!row) return json({ error: 'gone' }, 404, h);
                    return json({ ok: true, project: row }, 200, h);
                } catch (e) { return json({ error: 'db', why: String((e && e.message) || e) }, 503, h); }
            }
            if (sub === 'delete') {
                if (!pid) return json({ error: 'id' }, 400, h);
                try { await env.DB.prepare('DELETE FROM projects WHERE acc=? AND id=?').bind(acct.id, pid).run(); }
                catch (e) { return json({ error: 'db', why: String((e && e.message) || e) }, 503, h); }
                return json({ ok: true, id: pid }, 200, h);
            }
            return json({ error: 'route' }, 404, h);
        }

        if (route === '/health' || route === '/api/diag') {
            // تفاصيل الموديلات لصاحب الاستوديو بس. أي حد تاني بياخد رد صحة بسيط من غير أي أسماء موديلات.
            if (route === '/api/diag' && (!acct || acct.role !== 'owner')) return json({ ok: true, caps: !!env.CAPS }, 200, h);
            const out = { ok: true, providers: [], caps: !!env.CAPS };
            const key = gemKey(env);
            if (key) {
                out.providers.push('gemini');
                try {
                    const ids = await geminiModels(key);
                    const dead = await deadList(env);
                    const list = textModels(ids);
                    out.gemini_model = list.filter((i) => !dead.includes(i))[0] || '';
                    out.gemini_models = list.slice(0, 15);
                    out.gemini_dead = dead;
                    out.gemini_total = ids.length;
                } catch (e) {
                    out.gemini_error = String((e && e.message) || e);
                }
            }
            for (const p of others(env)) out.providers.push(p.id);
            return json(out, 200, h);
        }

        if (route === '/api/models') {
            // مالك الاستوديو بس: الدور بيتحدد من OWNER_EMAIL جوه السيرفر، مش من أي حاجة جاية من المتصفح.
            if (!acct || acct.role !== 'owner') return json({ error: 'forbidden' }, 403, h);
            const key0 = gemKey(env);
            if (!key0) return json({ error: 'no_keys' }, 503, h);
            try {
                const ids = await keyModels(env, key0);
                const dead = await deadList(env);
                const text = textModels(ids).filter((i) => !dead.includes(i));
                const tts = ids.filter((i) => /tts/.test(i) && !/live/i.test(i));
                const def = text[0] || '';
                return json({ ok: true, text: text.slice(0, 40), tts: tts.slice(0, 10), default: def, dead: dead.slice(-20) }, 200, h);
            } catch (e) {
                return json({ error: 'models_failed', why: String((e && e.message) || e) }, 503, h);
            }
        }

        if (route === '/api/voices') {
            const key0 = gemKey(env);
            if (!key0) return json({ error: 'no_keys' }, 503, h);
            const asked = String(url.searchParams.get('langs') || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 6);
            const wantAll = url.searchParams.get('all') === '1';
            const use = asked.length ? asked : ['ar-EG', 'ar-XA', 'ar-SA', 'ar-MA', 'ar-AE', 'en-US'];
            const ck = 'gvoices:' + (wantAll ? 'all' : use.join(','));
            if (env.CAPS) {
                try {
                    const c = await env.CAPS.get(ck, 'json');
                    if (c && Array.isArray(c.list) && c.list.length && Date.now() - c.at < 86400000) return json({ ok: true, voices: c.list, cached: true }, 200, h);
                } catch (e) { /* ignore cache */ }
            }
            let voices = [];
            const q = wantAll ? '?page_size=1000' : ('?' + use.map((l) => 'language_code=' + encodeURIComponent(l)).join('&') + '&page_size=200');
            try { voices = await geminiVoices(key0, '?' + q); } catch (e) { voices = []; }
            if (!voices.length) { try { voices = await geminiVoices(key0, '?page_size=1000'); } catch (e) { voices = []; } }
            const uniq = [];
            for (const v of voices) if (!uniq.some((x) => x.id === v.id)) uniq.push(v);
            if (env.CAPS && uniq.length) { try { await env.CAPS.put(ck, JSON.stringify({ at: Date.now(), list: uniq })); } catch (e) { /* ignore */ } }
            return json({ ok: true, voices: uniq }, 200, h);
        }

        if (route === '/api/img') {
            const isGet = req.method === 'GET';
            const q = url.searchParams;
            let bd = null;
            if (!isGet) { try { bd = await req.json(); } catch (e) { bd = null; } }
            const raw = (isGet ? String(q.get('p') || '') : String((bd && bd.prompt) || '')).slice(0, 4000);
            if (!raw.trim()) return json({ error: 'prompt' }, 400, h);
            const qbImg = await quotaBlock(env, acct, 'image');
            if (qbImg) return json(qbImg, 429, h);
            await noteUsage(env, acct, 'image', 'calls', 1);
            const ipImg = req.headers.get('CF-Connecting-IP') || '';
            const capImg = await capCheck(env, ipImg);
            const steps = Math.max(1, Math.min(8, Number((isGet ? q.get('steps') : bd && bd.steps) || 4)));
            const bg = String((isGet ? q.get('bg') : bd && bd.bg) || '').slice(0, 10);
            const seedRaw = Number((isGet ? q.get('seed') : bd && bd.seed));
            const seed = Number.isFinite(seedRaw) && seedRaw > 0 ? Math.floor(seedRaw) : Math.floor(Math.random() * 1e9);
            const tone = String((isGet ? q.get('tone') : bd && bd.tone) || '').slice(0, 160);
            const asIs = String((isGet ? q.get('en') : bd && bd.en) || '') === 'true' || (bd && bd.en === true);
            const poll = (t) => `https://image.pollinations.ai/prompt/${encodeURIComponent(t)}?width=1536&height=864&seed=${Math.floor(Math.random() * 1e6)}&model=flux&nologo=true&referrer=mojamal-ai`;
            let promptEn = raw.trim();
            const arabic = /[\u0600-\u06FF]/.test(promptEn);
            if (arabic && !asIs) {
                const rewritten = await rewritePrompt(env, promptEn, tone);
                if (rewritten) promptEn = rewritten;
            }
            // الخلفية: واضحة افتراضيًا، ومعمّاة بس لو طلبها.
            const dof = bg === 'blur' ? 'shallow depth of field, softly blurred background' : 'sharp focus throughout, deep depth of field, clear background';
            if (!/depth of field|blurred background/i.test(promptEn)) promptEn = promptEn.replace(/[,\s]+$/, '') + ', ' + dof;
            if (!capImg.ok && !isGet) return json({ error: capImg.reason, retry_after: capImg.retry_after }, 429, h);
            if (!env.AI || typeof env.AI.run !== 'function' || !capImg.ok) {
                if (isGet) return Response.redirect(poll(promptEn), 302);
                return json({ ok: true, url: poll(promptEn), en: promptEn, watermark: true, model: 'pollinations-flux', why: 'no_ai_binding' }, 200, h);
            }
            try {
                let out;
                try {
                    out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: promptEn, steps });
                } catch (e1) {
                    // بعض إصدارات الموديل بترفض steps كمان — جرّب البرومبت لوحده.
                    out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: promptEn });
                }
                const b64 = typeof out === 'string' ? out : (out && (out.image || (out.result && out.result.image))) || '';
                if (!b64) throw new Error('empty');
                if (isGet) {
                    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
                    return new Response(bin, { status: 200, headers: { ...h, 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400' } });
                }
                return json({ ok: true, image: b64, url: 'data:image/jpeg;base64,' + b64, mime: 'image/jpeg', en: promptEn, model: 'flux-1-schnell', watermark: false, steps, bg: bg === 'blur' ? 'blur' : 'sharp' }, 200, h);
            } catch (e) {
                if (isGet) return Response.redirect(poll(promptEn), 302);
                return json({ ok: true, url: poll(promptEn), en: promptEn, watermark: true, fallback: String((e && e.message) || e) }, 200, h);
            }
        }

        if (route !== '/api' && route !== '/api/tts' && route !== '/api/transcribe') return json({ error: 'not_found' }, 404, h);
        if (req.method !== 'POST') return json({ error: 'method' }, 405, h);

        const origin = req.headers.get('Origin') || '';
        const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
        if (allowed.length && !allowed.includes(origin)) return json({ error: 'origin' }, 403, h);

        const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
        const cap = await capCheck(env, ip);
        if (!cap.ok) return json({ error: cap.reason, retry_after: cap.retry_after || 30 }, 429, h);

        let body = null;
        try { body = await req.json(); } catch (e) { body = null; }
        const key = gemKey(env);

        if (route === '/api/tts') {
            const qbTts = await quotaBlock(env, acct, 'voice');
            if (qbTts) return json(qbTts, 429, h);
            await noteUsage(env, acct, 'voice', 'calls', 1);
            const text = String(body?.text || '').slice(0, 4000);
            const voice = String(body?.voice || 'Kore').slice(0, 60);
            const style = String(body?.style || '').slice(0, 200);
            const lang = String(body?.lang || 'ar-EG').slice(0, 12);
            const dialect = String(body?.dialect || '').slice(0, 60);
            const wantCheck = body?.latinCheck !== false && String(lang).toLowerCase().indexOf('ar') === 0 && !/[A-Za-z]/.test(text);
            if (!text) return json({ error: 'text' }, 400, h);
            if (!key) return json({ error: 'no_keys' }, 503, h);
            const tried = [];
            const order = [];
            const wantTts = String(body?.model || '').trim();
            if (wantTts) order.push(wantTts);
            const fixedTts = String(env.TTS_MODEL || '').trim();
            if (fixedTts) order.push(fixedTts);
            for (const m of await ttsModels(env, key)) if (!order.includes(m)) order.push(m);
            for (const m of TTS_MODELS) if (!order.includes(m)) order.push(m);
            let busy = true;
            let badVoice = false;
            const tts0 = Date.now();
            const ttsLeft = () => 24000 - (Date.now() - tts0);
            for (const model of order.slice(0, 6)) {
                if (ttsLeft() < 4000) break;
                try {
                    const got = await geminiTts(key, model, text, voice, style, lang, dialect, false);
                    if (got) {
                        let latin = false;
                        if (wantCheck) {
                            try { latin = await latinLeak(env, key, got.audio, got.mime); } catch (e) { latin = false; }
                        }
                        if (latin) {
                            try {
                                const again = await geminiTts(key, model, text, voice, style, lang, dialect, true);
                                if (again) return json({ ok: true, model, voice, audio: again.audio, mime: again.mime, left: cap.left, latinRetry: true }, 200, h);
                            } catch (e) { /* نرجع الأولى */ }
                        }
                        return json({ ok: true, model, voice, audio: got.audio, mime: got.mime, left: cap.left, latin: latin || undefined }, 200, h);
                    }
                    tried.push({ model, why: 'not on key' });
                    busy = false;
                } catch (e) {
                    const why = String((e && e.message) || e);
                    tried.push({ model, why });
                    if (/429/.test(why)) continue;
                    busy = false;
                    if (/400/.test(why)) badVoice = true;
                }
            }
            // لو المشكلة في اسم الصوت نفسه: بنقرا بصوت Kore المعروف بدل ما نقف.
            if (badVoice) {
                for (const model of order.slice(0, 3)) {
                    if (ttsLeft() < 4000) break;
                    try {
                        const got = await geminiTts(key, model, text, 'Kore', style, lang, dialect, false);
                        if (got) return json({ ok: true, model, voice: 'Kore', voiceFixed: true, audio: got.audio, mime: got.mime, left: cap.left }, 200, h);
                    } catch (e) { /* حاول اللي بعده */ }
                }
            }
            if (busy) return json({ error: 'busy', retry_after: 30, tried }, 429, h);
            return json({ error: 'tts_exhausted', tried }, 503, h);
        }

        if (route === '/api/transcribe') {
            const qbTr = await quotaBlock(env, acct, 'captions');
            if (qbTr) return json(qbTr, 429, h);
            await noteUsage(env, acct, 'captions', 'calls', 1);
            const audio = String(body?.audio || '');
            const mime = String(body?.mime || 'audio/wav').slice(0, 60);
            const hint = String(body?.hint || '').slice(0, 20);
            if (!audio) return json({ error: 'audio' }, 400, h);
            if (audio.length > 26 * 1024 * 1024) return json({ error: 'too_large' }, 413, h);
            if (!key) return json({ error: 'no_keys' }, 503, h);
            const tried = [];
            let models = [];
            try { models = textModels(await geminiModels(key)).slice(0, 4); } catch (e) { models = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash']; }
            for (const model of [String(env.TRANSCRIBE_MODEL || '').trim(), ...models].filter(Boolean)) {
                try {
                    const text = await geminiTranscribe(key, model, audio, mime, hint);
                    if (text) return json({ ok: true, model, text, left: cap.left }, 200, h);
                    tried.push({ model, why: 'empty' });
                } catch (e) { tried.push({ model, why: String((e && e.message) || e) }); }
            }
            const allBusy = tried.length > 0 && tried.every((x) => /429|503|timeout/.test(String(x.why)));
            if (allBusy) return json({ error: 'busy', retry_after: 20, tried }, 503, h);
            return json({ error: 'transcribe_exhausted', tried }, 503, h);
        }

        const prompt = String(body?.prompt || '').slice(0, 24000);
        if (!prompt) return json({ error: 'prompt' }, 400, h);
        const qbTxt = await quotaBlock(env, acct, 'text');
        if (qbTxt) return json(qbTxt, 429, h);
        await noteUsage(env, acct, 'text', 'calls', 1);
        const img = body?.image && typeof body.image === 'object' && body.image.data
            ? { mime: String(body.image.mime || 'image/jpeg').slice(0, 40), data: String(body.image.data) }
            : null;
        if (img && img.data.length > 9 * 1024 * 1024) return json({ error: 'too_large' }, 413, h);
        const jsonMode = body?.json !== false;
        const tried = [];
        const want = String(body?.model || '').trim();
        const t0 = Date.now();
        const budgetLeft = () => TOTAL_MS - (Date.now() - t0);

        if (key) {
            const dead = await deadList(env);
            const cool = await coolList(env);
            const now0 = Date.now();
            const skip = (m) => dead.includes(m) || (Number(cool[m] || 0) > now0);
            const fixed = String(env.GEMINI_MODEL || '').trim();
            const cands = [];
            if (want) cands.push(want);
            if (fixed) cands.push(fixed);
            let expanded = false;
            const expand = async () => {
                if (expanded) return;
                expanded = true;
                try {
                    const ids = await keyModels(env, key);
                    for (const m of textModels(ids)) if (!skip(m) && !cands.includes(m)) cands.push(m);
                } catch (e) {
                    tried.push({ provider: 'gemini', why: 'discovery ' + String((e && e.message) || e) });
                }
            };
            // تلقائي: الترتيب هو اللي بيحدد، مفيش موديل قديم محفوظ بيتجرب الأول.
            if (!want) await expand();
            if (!cands.length) await expand();
            let idx = 0;
            while (idx < cands.length && idx < 6) {
                const model = cands[idx++];
                if (!model) continue;
                // كل محاولة ليها سقف وقت، والطلب كله ليه سقف كمان. مفيش انتظار مفتوح.
                const ms = Math.min(ATTEMPT_MS, budgetLeft() - 2000);
                if (ms < 2500) { tried.push({ provider: 'gemini', model, why: 'budget' }); break; }
                try {
                    const text = await geminiText(key, model, prompt, jsonMode, img, ms);
                    if (text.trim()) return json({ ok: true, provider: 'gemini', model, text, tried, left: cap.left, ms: Date.now() - t0 }, 200, h);
                    tried.push({ provider: 'gemini', model, why: 'empty' });
                    await expand();
                } catch (e) {
                    tried.push({ provider: 'gemini', model, why: String((e && e.message) || e) });
                    const st = e && e.status;
                    if (st === 401 || st === 403) break;
                    if (st === 404) await markDead(env, model);
                    else if (st === 0) await markCool(env, model, 90);
                    else if (st === 429 || st === 503) await markCool(env, model, 120);
                    await expand();
                }
            }
        }

        for (const p of others(env)) {
            const ms = Math.min(ATTEMPT_MS, budgetLeft() - 1000);
            if (ms < 2500) { tried.push({ provider: p.id, why: 'budget' }); continue; }
            try {
                const text = await openaiText(p, prompt, jsonMode, ms);
                if (text.trim()) return json({ ok: true, provider: p.id, model: p.model, text, tried, left: cap.left, ms: Date.now() - t0 }, 200, h);
                tried.push({ provider: p.id, why: 'empty' });
            } catch (e) { tried.push({ provider: p.id, why: String((e && e.message) || e) }); }
        }

        if (!key && !others(env).length) return json({ error: 'no_keys' }, 503, h);
        // ردّ سريع وصريح بدل ما الطلب يفضل مفتوح.
        const slow = tried.some((x) => x.why === 'timeout' || x.why === 'budget');
        return json({ error: slow ? 'busy' : 'exhausted', retry_after: 15, tried, ms: Date.now() - t0 }, 503, h);
    },
};

