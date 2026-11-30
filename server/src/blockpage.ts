import { ag, type AdGuardClient, type Schedule } from "./adguard.js";
import type { BlockPageConfig } from "./settings.js";

export const BLOCK_THEMES: Record<BlockPageConfig["theme"], { bg: string; panel: string; fg: string; dim: string; accent: string; line: string }> = {
  "midnight-obsidian": { bg: "#0b0b0c", panel: "#131316", fg: "#ededef", dim: "#8b8b94", accent: "#3b82f6", line: "#26262b" },
  matrix: { bg: "#0b0b0c", panel: "#131316", fg: "#ededef", dim: "#8b8b94", accent: "#22c55e", line: "#26262b" },
  bioluminescence: { bg: "#0b0b0c", panel: "#131316", fg: "#ededef", dim: "#8b8b94", accent: "#14b8a6", line: "#26262b" },
  "neon-tokyo": { bg: "#0b0b0c", panel: "#131316", fg: "#ededef", dim: "#8b8b94", accent: "#8b5cf6", line: "#26262b" },
  "cyber-terminal": { bg: "#0b0b0c", panel: "#131316", fg: "#ededef", dim: "#8b8b94", accent: "#f59e0b", line: "#26262b" },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDuration(ms: number | null): string {
  if (ms === null) return "unbestimmt";
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} T`);
  if (hours) parts.push(`${hours} Std`);
  parts.push(`${minutes} Min`);
  return parts.join(" ");
}

export interface BlockVars {
  domain: string;
  clientName: string;
  remainingMs: number | null;
}

function substitute(text: string, vars: BlockVars): string {
  return escapeHtml(text)
    .replace(/\{domain\}/g, `<span data-var="domain">${escapeHtml(vars.domain)}</span>`)
    .replace(/\{client_name\}/g, `<span data-var="client">${escapeHtml(vars.clientName)}</span>`)
    .replace(/\{time_remaining\}/g, `<span data-countdown>${escapeHtml(formatDuration(vars.remainingMs))}</span>`);
}

function runtimeScript(vars: BlockVars, preview: boolean): string {
  const data = JSON.stringify({ domain: vars.domain, remainingMs: vars.remainingMs, preview }).replace(/</g, "\\u003c");
  return `<script>
(function(){
  var D=${data};
  var end=D.remainingMs===null?null:Date.now()+D.remainingMs;
  function fmt(ms){if(ms===null)return"unbestimmt";var t=Math.max(0,Math.ceil(ms/1000)),d=Math.floor(t/86400),h=Math.floor(t%86400/3600),m=Math.floor(t%3600/60),s=t%60;function p(n){return(n<10?"0":"")+n}return(d?d+" T ":"")+p(h)+":"+p(m)+":"+p(s)}
  function tick(){var els=document.querySelectorAll("[data-countdown]");for(var i=0;i<els.length;i++)els[i].textContent=fmt(end===null?null:end-Date.now());}
  tick();setInterval(tick,1000);
  function status(text){var el=document.querySelector("[data-request-status]");if(el)el.textContent=text;}
  function poll(id){setTimeout(function(){fetch("/api/public/access-request/"+encodeURIComponent(id)).then(function(r){return r.json()}).then(function(r){
    if(r.status==="approved"){status("Freigegeben bis "+new Date(r.expiresAt).toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})+". Seite wird neu geladen…");setTimeout(function(){location.href="http://"+D.domain+"/"},4000);}
    else if(r.status==="denied"){status("Die Anfrage wurde abgelehnt.");}
    else poll(id);
  }).catch(function(){poll(id)})},4000);}
  window.NETWORK={requestAccess:function(message){
    if(D.preview){status("Vorschau: Anfrage würde jetzt an den Admin gesendet.");return;}
    status("Anfrage wird gesendet…");
    fetch("/api/public/access-request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({domain:D.domain,message:message||""})})
      .then(function(r){return r.json().then(function(b){if(!r.ok)throw new Error(b.error||"Fehler");return b})})
      .then(function(b){status("Anfrage gesendet. Warte auf Freigabe…");poll(b.id)})
      .catch(function(e){status(e.message)});
  }};
  document.addEventListener("click",function(e){var t=e.target.closest&&e.target.closest("[data-request-access]");if(!t)return;e.preventDefault();var input=document.querySelector("[data-request-message]");window.NETWORK.requestAccess(input?input.value:"");});
})();
</script>`;
}

export function renderBlockPage(cfg: BlockPageConfig, vars: BlockVars, options: { preview: boolean }): string {
  const theme = BLOCK_THEMES[cfg.theme] ?? BLOCK_THEMES.matrix;

  if (cfg.expertMode && cfg.customHtml.trim()) {
    // Im Experten-Modus ist HTML erlaubt: nur die Variablen werden escaped eingesetzt.
    let html = cfg.customHtml
      .replace(/\{domain\}/g, escapeHtml(vars.domain))
      .replace(/\{client_name\}/g, escapeHtml(vars.clientName))
      .replace(/\{time_remaining\}/g, `<span data-countdown>${escapeHtml(formatDuration(vars.remainingMs))}</span>`);
    const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><script src="https://cdn.tailwindcss.com/3.4.17"></script>`;
    const runtime = runtimeScript(vars, options.preview);
    if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => `${m}${head}`);
    else html = `<!doctype html><html lang="de"><head>${head}</head><body>${html}</body></html>`;
    return /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${runtime}</body>`) : `${html}${runtime}`;
  }

  const levelColor = cfg.alertLevel === "critical" ? "#ef4444" : cfg.alertLevel === "info" ? theme.accent : "#f59e0b";
  const levelText = cfg.alertLevel === "critical" ? "Kritisch" : cfg.alertLevel === "info" ? "Hinweis" : "Gesperrt";
  const rows: string[] = [];
  if (cfg.showDomain) rows.push(`<div class="row"><span>Domain</span><b>${escapeHtml(vars.domain)}</b></div>`);
  if (cfg.showClient) rows.push(`<div class="row"><span>Gerät</span><b>${escapeHtml(vars.clientName)}</b></div>`);
  if (cfg.showCountdown) rows.push(`<div class="row"><span>Sperre endet in</span><b data-countdown>${escapeHtml(formatDuration(vars.remainingMs))}</b></div>`);

  const request = cfg.showRequestButton
    ? `<div class="req"><p class="hint">${substitute(cfg.requestHint, vars)}</p>
       <textarea data-request-message maxlength="300" rows="2" placeholder="Grund (optional)"></textarea>
       <button data-request-access>Zugang anfordern</button><p class="status" data-request-status></p></div>`
    : "";

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(cfg.title)}</title>
<style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:${theme.bg};color:${theme.fg};font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
main{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px}
.card{width:100%;max-width:440px;background:${theme.panel};border:1px solid ${theme.line};border-radius:12px;padding:24px}
.badge{display:inline-block;font-size:12px;font-weight:600;color:${levelColor};background:${levelColor}1a;border-radius:6px;padding:3px 8px}
h1{font-size:22px;line-height:1.25;margin:14px 0 8px;font-weight:600}
.alert{color:${theme.dim};margin:0 0 16px}
.row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid ${theme.line};font-size:14px}
.row span{color:${theme.dim}}.row b{font-weight:500;word-break:break-all;text-align:right}
.req{margin-top:16px;padding-top:16px;border-top:1px solid ${theme.line}}.hint{font-size:14px;color:${theme.dim};margin:0 0 10px}
textarea{width:100%;background:${theme.bg};border:1px solid ${theme.line};border-radius:8px;color:${theme.fg};padding:9px 10px;font:inherit;font-size:14px;resize:none}
textarea:focus{outline:none;border-color:${theme.accent}}
button{margin-top:10px;width:100%;border:0;border-radius:8px;padding:11px;font:inherit;font-weight:600;background:${theme.accent};color:#fff;cursor:pointer}
.status{font-size:14px;color:${theme.dim};min-height:20px;margin:10px 0 0}
footer{margin-top:20px;font-size:12px;color:${theme.dim};text-align:center}
</style></head>
<body>
<main><div class="card">
<span class="badge">${levelText}</span>
<h1>${substitute(cfg.title, vars)}</h1>
<p class="alert">${substitute(cfg.alert, vars)}</p>
${rows.join("")}
${request}
<footer>${substitute(cfg.footer, vars)}</footer>
</div></main>
${runtimeScript(vars, options.preview)}
</body></html>`;
}

/* ---------- Zuordnung anfragender Geräte und Restzeit aus dem AdGuard-Zeitplan ---------- */

let clientCache: { at: number; clients: AdGuardClient[]; auto: { ip: string; name: string }[]; global?: Schedule } | null = null;

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) return null;
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function idMatchesIp(id: string, ip: string): boolean {
  if (id === ip) return true;
  const [net, bitsText] = id.split("/");
  const bits = Number(bitsText);
  const a = ipv4ToInt(net);
  const b = ipv4ToInt(ip);
  if (a === null || b === null || !Number.isInteger(bits) || bits < 0 || bits > 32) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (a & mask) === (b & mask);
}

export async function identifyClient(ip: string): Promise<{ name: string; client: AdGuardClient | null; schedule?: Schedule }> {
  try {
    if (!clientCache || clientCache.at < Date.now() - 60_000) {
      const [list, services] = await Promise.all([ag.clients(), ag.servicesGet()]);
      clientCache = { at: Date.now(), clients: list.clients ?? [], auto: list.auto_clients ?? [], global: services.schedule };
    }
    const client = clientCache.clients.find((entry) => entry.ids.some((id) => idMatchesIp(id, ip))) ?? null;
    if (client) {
      return { name: client.name, client, schedule: client.use_global_blocked_services ? clientCache.global : client.blocked_services_schedule };
    }
    const auto = clientCache.auto.find((entry) => entry.ip === ip);
    return { name: auto?.name || ip, client: null, schedule: clientCache.global };
  } catch {
    return { name: ip, client: null };
  }
}

const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function zonedNow(timeZone: string): { day: number; msOfDay: number } {
  const zone = !timeZone || timeZone === "Local" ? undefined : timeZone;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const msOfDay = ((Number(get("hour")) * 60 + Number(get("minute"))) * 60 + Number(get("second"))) * 1000;
  return { day: day < 0 ? 0 : day, msOfDay };
}

/**
 * AdGuard-Zeitpläne beschreiben Pausen der Dienst-Sperre. Die Restzeit ist daher die Zeit
 * bis zum Beginn des nächsten Pausenfensters. Ohne Zeitplan: null (unbestimmt).
 */
export function remainingFromSchedule(schedule?: Schedule): number | null {
  if (!schedule) return null;
  const spans = DAYS.map((day) => schedule[day]);
  if (!spans.some(Boolean)) return null;
  const now = zonedNow(schedule.time_zone ?? "Local");
  for (let offset = 0; offset < 8; offset += 1) {
    const span = spans[(now.day + offset) % 7];
    if (!span) continue;
    const startFromNow = offset * 86_400_000 + span.start - now.msOfDay;
    if (offset === 0 && span.start <= now.msOfDay && now.msOfDay < span.end) return 0;
    if (startFromNow > 0) return startFromNow;
  }
  return null;
}
