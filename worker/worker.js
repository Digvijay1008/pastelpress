// PastelPress Nails — 24/7 Cloudflare Worker Auto-Poster & Live Dashboard
// Account: @PastelPressNails | KV binding: PASTELPRESS_KV
// Secrets required (set in Cloudflare Dashboard -> Settings -> Variables & Secrets):
//   COMPOSIO_API_KEY      (your Composio API key)
//   COMPOSIO_CONNECTED_ID (optional, defaults to active Pinterest account)
//   ADMIN_TOKEN           (optional token for POST /api/run-now)

const KV_KEY = "pastelpress_state_v1";

const DEFAULT_META = {
  account: "PastelPressNails",
  lifetime: {
    impressions: "7.49M",
    audience: "4.53M",
    engagements: "216.94K",
    saves: "21.2K",
    outbound_clicks: 351,
    range: "2025-07-10 to 2027-01-01",
  },
  last_90d: {
    impressions: 257218,
    saves: 482,
    pin_clicks: 6288,
    outbound_clicks: 24,
    peak_day: "2026-12-29 (4,544 imp)",
  },
  queue: [],
};

async function loadState(env) {
  if (!env.PASTELPRESS_KV) return { ...DEFAULT_META, binding_missing: true };
  const raw = await env.PASTELPRESS_KV.get(KV_KEY, { type: "text" });
  if (!raw) return { ...DEFAULT_META, empty: true };
  return JSON.parse(raw);
}

async function saveState(env, state) {
  if (!env.PASTELPRESS_KV) return;
  await env.PASTELPRESS_KV.put(KV_KEY, JSON.stringify(state));
}

async function publishNextPin(env, triggerSource) {
  const state = await loadState(env);
  if (state.binding_missing) {
    console.log(JSON.stringify({ event: "skip", reason: "PASTELPRESS_KV_NOT_BOUND", triggerSource }));
    return { ok: false, reason: "Bind KV namespace 'pastelpress-queue' as PASTELPRESS_KV in Worker settings." };
  }
  if (!env.COMPOSIO_API_KEY) {
    console.log(JSON.stringify({ event: "skip", reason: "COMPOSIO_API_KEY_MISSING", triggerSource }));
    return { ok: false, reason: "Add secret COMPOSIO_API_KEY in Worker settings to enable live posting." };
  }

  const next = state.queue.find((p) => p.status === "Ready" && !p.pin_id);
  if (!next) {
    state.last_run = { time: new Date().toISOString(), result: "Queue empty — add next monthly 100 images!" };
    await saveState(env, state);
    return { ok: true, done: true, message: "No Ready pins left." };
  }

  // Call Composio REST API v3 tool execution endpoint for PINTEREST_CREATE_PIN
  const payload = {
    connected_account_id: env.COMPOSIO_CONNECTED_ID || "pinterest_genual-suddy",
    arguments: {
      board_id: next.board_id,
      title: String(next.title || "").slice(0, 100),
      description: String(next.description || "").slice(0, 800),
      alt_text: String(next.alt_text || "").slice(0, 500),
      link: next.link || "https://linktr.ee/pastelpressnails",
      ai_disclosure_values: ["AI_MODIFIED"],
      media_source: {
        source_type: "image_url",
        url: next.image_url,
      },
    },
  };

  const resp = await fetch("https://backend.composio.dev/api/v3/tools/execute/PINTEREST_CREATE_PIN", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.COMPOSIO_API_KEY,
    },
    body: JSON.stringify(payload),
  });

  const body = await resp.json().catch(() => ({}));
  const pinId = body?.data?.id || body?.data?.data?.id || "";

  if (!resp.ok || !pinId) {
    const errMsg = JSON.stringify(body).slice(0, 300);
    state.last_run = {
      time: new Date().toISOString(),
      result: `Failed ${next.id}: HTTP ${resp.status} — ${errMsg}`,
    };
    await saveState(env, state);
    console.log(JSON.stringify({ event: "post_failed", asset: next.id, status: resp.status, body: errMsg }));
    return { ok: false, asset: next.id, status: resp.status, detail: body };
  }

  next.status = "Already Posted";
  next.pin_id = String(pinId);
  next.posted_at = new Date().toISOString();
  state.last_run = {
    time: next.posted_at,
    result: `Published ${next.id} -> Pin ${pinId}`,
  };
  await saveState(env, state);
  console.log(JSON.stringify({ event: "post_success", asset: next.id, pinId, board: next.board, triggerSource }));
  return { ok: true, asset: next.id, pin_id: pinId, url: `https://www.pinterest.com/pin/${pinId}/` };
}

function renderDashboard(state, env) {
  const ready = state.queue.filter((x) => x.status === "Ready").length;
  const posted = state.queue.filter((x) => x.status !== "Ready").length;
  const hasKv = !state.binding_missing;
  const hasKey = Boolean(env.COMPOSIO_API_KEY);
  const safeJson = JSON.stringify(state).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>PastelPress Nails — Live Cloud Automation</title>
<style>
  :root{--bg:#FAF7F4;--card:#fff;--ink:#241A1F;--muted:#6E5E65;--line:#ECE4DE;--rose:#B96B78;--sage:#5E755C;--sage-bg:#ECF2EB;--warn:#8A6520;--warn-bg:#FBF4E4;}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:var(--bg);color:var(--ink);padding:24px 16px 60px;line-height:1.5}
  .wrap{max-width:1120px;margin:0 auto}
  header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:14px;padding-bottom:18px;border-bottom:1px solid var(--line);margin-bottom:20px}
  h1{font-size:1.55rem;letter-spacing:-.02em}
  .sub{color:var(--muted);font-size:.9rem;margin-top:4px}
  .badges{display:flex;flex-wrap:wrap;gap:8px}
  .b{font-size:.76rem;font-weight:600;padding:5px 11px;border-radius:999px;border:1px solid var(--line);background:var(--card)}
  .b.ok{background:var(--sage-bg);color:var(--sage);border-color:#CFE0CC}
  .b.warn{background:var(--warn-bg);color:var(--warn);border-color:#E8D6AF}
  .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:18px}
  .card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px}
  .kl{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);font-weight:600}
  .kv{font-size:1.55rem;font-weight:700;margin-top:5px}
  .ks{font-size:.78rem;color:var(--muted);margin-top:2px}
  .notice{background:var(--warn-bg);border:1px solid #E8D6AF;color:#5E4414;border-radius:12px;padding:12px 15px;font-size:.86rem;margin-bottom:18px}
  .last{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin-bottom:18px;font-size:.86rem;display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px}
  .tbl{overflow-x:auto;border:1px solid var(--line);border-radius:14px;background:var(--card)}
  table{width:100%;border-collapse:collapse;font-size:.83rem}
  th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
  th{background:#F6F1EC;font-size:.72rem;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
  .pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:.73rem;font-weight:600}
  .Ready{background:var(--warn-bg);color:var(--warn)}
  .Posted{background:var(--sage-bg);color:var(--sage)}
  .muted{color:var(--muted);font-size:.77rem}
  a{color:var(--rose);text-decoration:none}
  a:hover{text-decoration:underline}
  .controls{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
  input{flex:1;min-width:200px;padding:8px 12px;border:1px solid var(--line);border-radius:10px;font-size:.86rem}
  button{padding:7px 12px;border:1px solid var(--line);border-radius:999px;background:var(--card);font-size:.8rem;font-weight:600;cursor:pointer}
  button.active{background:#4B2E3E;color:#fff;border-color:#4B2E3E}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>PastelPress Nails — Live Cloud Automation</h1>
      <div class="sub">24/7 Cloudflare Worker Cron &middot; <strong>@PastelPressNails</strong> &middot; AI_MODIFIED disclosure ON</div>
    </div>
    <div class="badges">
      <span class="b ${hasKv ? "ok" : "warn"}">${hasKv ? "&#9679; KV Connected" : "&#9675; Bind KV: PASTELPRESS_KV"}</span>
      <span class="b ${hasKey ? "ok" : "warn"}">${hasKey ? "&#9679; Composio Key Set" : "&#9675; Add Secret: COMPOSIO_API_KEY"}</span>
      <span class="b ok">Cron: ~8:47 AM / 2:17 PM / 7:13 PM IST</span>
    </div>
  </header>

  ${(!hasKv || !hasKey) ? `<div class="notice"><strong>One-time setup to go 100% live 24/7:</strong> In Cloudflare Dashboard &rarr; Workers &amp; Pages &rarr; <code>pastelpress-autoposter</code> &rarr; <strong>Settings</strong>:
    ${!hasKv ? " (1) Under <strong>Bindings</strong>, bind KV namespace <code>pastelpress-queue</code> with variable name <code>PASTELPRESS_KV</code>." : ""}
    ${!hasKey ? " (2) Under <strong>Variables &amp; Secrets</strong>, add encrypted secret <code>COMPOSIO_API_KEY</code>." : ""}
  </div>` : ""}

  <div class="kpis">
    <div class="card"><div class="kl">Lifetime Impressions</div><div class="kv">${state.lifetime.impressions}</div><div class="ks">${state.lifetime.range}</div></div>
    <div class="card"><div class="kl">Lifetime Audience</div><div class="kv">${state.lifetime.audience}</div><div class="ks">${state.lifetime.saves} saves</div></div>
    <div class="card"><div class="kl">Lifetime Outbound</div><div class="kv">${state.lifetime.outbound_clicks}</div><div class="ks">Huge upside w/ landing page</div></div>
    <div class="card"><div class="kl">90-Day Impressions</div><div class="kv">${state.last_90d.impressions.toLocaleString()}</div><div class="ks">Peak: ${state.last_90d.peak_day}</div></div>
    <div class="card"><div class="kl">Queue Status</div><div class="kv">${posted} / ${state.queue.length || 100}</div><div class="ks">${ready} Ready to post</div></div>
  </div>

  <div class="last">
    <div><strong>Last Run:</strong> ${state.last_run ? `${state.last_run.result} <span class="muted">(${state.last_run.time})</span>` : "Waiting for first scheduled tick"}</div>
    <div class="muted">Auto-refreshes from Cloudflare KV</div>
  </div>

  <div class="controls">
    <input id="q" type="search" placeholder="Search ID, title, theme, board..." />
    <button class="active" data-f="all">All (${state.queue.length})</button>
    <button data-f="Ready">Ready (${ready})</button>
    <button data-f="Posted">Posted (${posted})</button>
  </div>

  <div class="tbl">
    <table>
      <thead><tr><th>ID</th><th>Schedule (IST)</th><th>Title &amp; Image</th><th>Board</th><th>Status / Pin</th></tr></thead>
      <tbody id="tb"></tbody>
    </table>
  </div>
</div>
<script>
const S = ${safeJson};
let filt = "all";
const tb = document.getElementById("tb");
function draw(){
  const q = document.getElementById("q").value.toLowerCase();
  const rows = (S.queue||[]).filter(r => {
    const isP = r.status !== "Ready";
    if (filt === "Ready" && isP) return false;
    if (filt === "Posted" && !isP) return false;
    if (q && !(r.id+" "+r.title+" "+r.board+" "+r.cluster+" "+r.file).toLowerCase().includes(q)) return false;
    return true;
  });
  tb.innerHTML = rows.map(r => {
    const isP = r.status !== "Ready";
    const link = r.pin_id ? '<div><a target="_blank" href="https://www.pinterest.com/pin/'+r.pin_id+'/">Pin '+r.pin_id+' &#8599;</a></div>' : "";
    return '<tr><td><strong>'+r.id+'</strong></td><td>'+r.scheduled_date+'<div class="muted">'+(r.slot_ist||"")+'</div></td><td><strong>'+r.title+'</strong><div class="muted">'+r.cluster+' &middot; <a target="_blank" href="'+r.image_url+'">preview &#8599;</a></div></td><td>'+r.board+'</td><td><span class="pill '+(isP?"Posted":"Ready")+'">'+r.status+'</span>'+link+'</td></tr>';
  }).join("") || '<tr><td colspan="5" class="muted">No items yet (bind PASTELPRESS_KV to load the 100-pin queue).</td></tr>';
}
document.getElementById("q").oninput = draw;
document.querySelectorAll("button[data-f]").forEach(b=>b.onclick=()=>{document.querySelectorAll("button[data-f]").forEach(x=>x.classList.remove("active"));b.classList.add("active");filt=b.dataset.f;draw();});
draw();
</script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/state") {
      const state = await loadState(env);
      return new Response(JSON.stringify(state, null, 2), {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    if (url.pathname === "/api/run-now" && request.method === "POST") {
      const tok = request.headers.get("x-admin-token") || "";
      if (!env.ADMIN_TOKEN || tok !== env.ADMIN_TOKEN) {
        return new Response(JSON.stringify({ ok: false, error: "Unauthorized" }), { status: 401 });
      }
      const res = await publishNextPin(env, "manual_http");
      return new Response(JSON.stringify(res, null, 2), {
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const state = await loadState(env);
    return new Response(renderDashboard(state, env), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        const res = await publishNextPin(env, event.cron);
        console.log(JSON.stringify({ event: "cron_done", cron: event.cron, res }));
      })()
    );
  },
};
