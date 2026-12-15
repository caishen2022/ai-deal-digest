// AI 优惠帖速读 — zero-dependency Node.js server (Node >= 18, uses global fetch)
// API key is read ONLY from the server environment variable NEBIUS_API_KEY.
// Without a key (or with MOCK=1) it runs in mock mode with a rule-based extractor.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.NEBIUS_API_KEY || "";
const BASE_URL = (process.env.NEBIUS_BASE_URL || "https://api.tokenfactory.us-north1.nebius.com/v1/").replace(/\/?$/, "/");
const MODEL = process.env.NEBIUS_MODEL || "Qwen/Qwen3-30B-A3B-Instruct-2507";
const MOCK = process.env.MOCK === "1" || !API_KEY;

export const FIELDS = ["benefit", "requirements", "steps", "deadline", "card_renewal"];
const MISSING = "未说明";

function emptyResult() {
  return Object.fromEntries(FIELDS.map((f) => [f, { value: MISSING, evidence: "" }]));
}

// ---------- Mock mode: rule-based extraction (for local testing without a key) ----------
function clauses(text) {
  return text
    .split(/[。；;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
function findClause(list, re) {
  return list.find((c) => re.test(c)) || "";
}

export function mockAnalyze(text) {
  const list = clauses(text);
  const r = emptyResult();

  // Benefit: clause mentioning a gain (额度/立减/首月/专享/福利/得/送)
  const benefit = findClause(list, /(额度|立减|首月|专享|福利|注册即得|赠送|免费|优惠)/) || list[0] || "";
  if (benefit) {
    const value = benefit
      .replace(/^[^：:]{0,12}[：:]/, "")
      .split(/，(?=领取步骤|须|满\s*\d|\d{1,2}\s*月)/)[0]
      .trim();
    r.benefit = { value: value || benefit, evidence: benefit };
  }

  // Requirements: eligibility / thresholds (新用户/满X/须/提交作品/首单)
  const reqParts = list.filter((c) => /(新用户|满\s*\d|首单|提交作品|参与评选)/.test(c));
  if (reqParts.length) {
    const ev = reqParts.join("；");
    const bits = [];
    if (/新用户/.test(text)) bits.push("新用户");
    const full = text.match(/满\s*\d+\s*元可用/);
    if (full) bits.push(full[0]);
    if (/首单/.test(text)) bits.push("首单");
    if (/提交作品/.test(text)) bits.push("提交作品可参与评选");
    r.requirements = { value: bits.length ? bits.join("；") : ev, evidence: ev };
  }

  // Steps: explicit 领取步骤 clause, else a 点击领取 / 注册 clause
  const stepClause = findClause(list, /(领取步骤|步骤[：:])/) || findClause(list, /(点击领取|在活动页|在控制台领取)/);
  if (stepClause) {
    const value = stepClause.replace(/^.*?步骤[：:]\s*/, "").split(/，(?=满\s*\d)/)[0].trim();
    r.steps = { value, evidence: stepClause };
  }

  // Deadline: a concrete date/time; never invent one
  const dateRe = /(\d{4}\s*年\s*)?\d{1,2}\s*月\s*\d{1,2}\s*日(\s*\d{1,2}[:：]\d{2})?/;
  const dateMatch = text.match(dateRe);
  if (dateMatch) {
    const ev = findClause(list, dateRe) || dateMatch[0];
    r.deadline = { value: dateMatch[0].replace(/\s+/g, " ").trim(), evidence: ev };
  }

  // Card / auto-renewal terms
  const cardParts = list.filter((c) => /(绑卡|绑定信用卡|自动续费|无需绑卡|不自动续费|取消)/.test(c));
  if (cardParts.length) {
    const ev = cardParts.join("；");
    const start = ev.search(/(须绑定|无需绑卡|绑定信用卡|自动续费)/);
    r.card_renewal = { value: start > 0 ? ev.slice(start) : ev, evidence: ev };
  }
  return r;
}

// ---------- Real mode: one Nebius Token Factory (OpenAI-compatible) call ----------
const SYSTEM_PROMPT = `你是优惠帖速读助手。用户粘贴一段优惠/活动原文，你只根据原文提取信息，绝不猜测或补充原文没有的内容。
输出严格 JSON（不要 markdown 代码块），结构如下，每个字段含 value（简洁结论）和 evidence（原文中支撑该结论的原句摘录）：
{"benefit":{"value":"","evidence":""},"requirements":{"value":"","evidence":""},"steps":{"value":"","evidence":""},"deadline":{"value":"","evidence":""},"card_renewal":{"value":"","evidence":""}}
字段含义：benefit=活动福利；requirements=参加门槛；steps=领取步骤；deadline=截止时间；card_renewal=绑卡/自动续费条件。
原文未提及的字段，value 填「未说明」，evidence 填空字符串。evidence 必须是原文的逐字摘录。`;

function normalize(obj) {
  const r = emptyResult();
  if (!obj || typeof obj !== "object") return r;
  for (const f of FIELDS) {
    const v = obj[f];
    if (v && typeof v === "object") {
      const value = typeof v.value === "string" && v.value.trim() ? v.value.trim() : MISSING;
      r[f] = { value, evidence: value === MISSING ? "" : String(v.evidence || "").trim() };
    } else if (typeof v === "string" && v.trim()) {
      r[f] = { value: v.trim(), evidence: "" };
    }
  }
  return r;
}

export async function modelAnalyze(text) {
  const resp = await fetch(BASE_URL + "chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: text },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!resp.ok) { await resp.text().catch(()=>""); throw new Error(`Nebius API 返回 ${resp.status}，请稍后重试或检查模型名/额度`); }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content || "";
  const jsonText = content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = jsonText.indexOf("{");
  const end = jsonText.lastIndexOf("}");
  if (start < 0 || end < 0) throw new Error("模型未返回 JSON");
  return normalize(JSON.parse(jsonText.slice(start, end + 1)));
}

// ---------- HTTP server ----------
function sendJson(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(obj));
}

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
        const html = await readFile(path.join(__dirname, "public", "index.html"));
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff" });
        return res.end(html);
      }
      if (req.method === "GET" && url.pathname === "/api/health") {
        return sendJson(res, 200, { ok: true, mock: MOCK, model: MOCK ? null : MODEL });
      }
      if (req.method === "POST" && url.pathname === "/api/analyze") {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 65536) return sendJson(res, 413, { error: "请求过大" });
        }
        let text = "";
        try { text = String(JSON.parse(body || "{}").text || "").trim(); }
        catch { return sendJson(res, 400, { error: "请求不是合法 JSON" }); }
        if (!text) return sendJson(res, 400, { error: "请先粘贴优惠帖原文" });
        if (text.length > 8000) return sendJson(res, 400, { error: "原文太长（上限 8000 字）" });
        const result = MOCK ? mockAnalyze(text) : await modelAnalyze(text);
        return sendJson(res, 200, { mock: MOCK, model: MOCK ? null : MODEL, result });
      }
      return sendJson(res, 404, { error: "not found" });
    } catch (err) {
      console.error(err);
      return sendJson(res, 502, { error: "分析失败：" + err.message });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer().listen(PORT, () => {
    console.log(`AI 优惠帖速读 http://localhost:${PORT}  mode=${MOCK ? "mock（无 API Key，规则提取）" : "nebius:" + MODEL}`);
  });
}
