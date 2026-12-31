import { handleCheckin, runHomework } from "./_checkin.mjs";
import {readStudentContact,saveStudentContact,normalizeEmail,validStudentEmail} from "./_student-contacts.mjs";
import { recoverEnrollment } from "./_enrollment-recovery.mjs";
import { handleEmailTest } from "./_email-test.mjs";
import { thanksgivingTest } from "./_thanksgiving-test.mjs";
import {thanksgivingMailing} from "./_thanksgiving-mailing.mjs";
import { handleHomeworkTest } from "./_homework-test.mjs";
import { handleMailingList, saveMailingContact } from "./_mailing-list.mjs";
import { handleParentGuideCampaign } from "./_parent-guide-campaign.mjs";
import { handleJournalCampaign20261104 } from "./_journal-campaign-2026-11-04.mjs";
import { handleJournalCampaign20261111 } from "./_journal-campaign-2026-11-11.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// _worker.js
var PDF_REGISTRY = {
  // slug -> { secure_path, public_name, display_name }
  "shsat-2024-25-official": {
    secure_path: "/_secure/10b7c1cb154563d7caf17c7155427861/SHSAT-2024_25-Official.pdf",
    public_name: "SHSAT-2024-25-Official.pdf",
    display_name: "SHSAT 2024\u201325 Official Test (PDF)"
  },
  "ny-1st-grade-math-parent-guide": {
    secure_path: "/_secure/48862e0f2a1f5bba04a2bd1000956930/NY-1st-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-1st-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 1st Grade Math Parent Guide (PDF)"
  },
  "ny-2nd-grade-math-parent-guide": {
    secure_path: "/_secure/616ff524ccac2e203acfe18ee2c4d6ac/NY-2nd-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-2nd-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 2nd Grade Math Parent Guide (PDF)"
  },
  "ny-3rd-grade-math-parent-guide": {
    secure_path: "/_secure/5c1be44202d88d4e41742cec01dd860c/NY-3rd-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-3rd-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 3rd Grade Math Parent Guide (PDF)"
  },
  "ny-4th-grade-math-parent-guide": {
    secure_path: "/_secure/67db29d6085b41334fd179e32e6ed0dc/NY-4th-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-4th-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 4th Grade Math Parent Guide (PDF)"
  },
  "ny-5th-grade-math-parent-guide": {
    secure_path: "/_secure/2205a6bb0550234a3a790f501e7fc969/NY-5th-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-5th-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 5th Grade Math Parent Guide (PDF)"
  },
  "ny-6th-grade-math-parent-guide": {
    secure_path: "/_secure/9713895e1593577d6282349d01420f2b/NY-6th-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-6th-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 6th Grade Math Parent Guide (PDF)"
  },
  "ny-7th-grade-math-parent-guide": {
    secure_path: "/_secure/7ef3e705aec047f6dc0decfc0beab4a2/NY-7th-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-7th-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 7th Grade Math Parent Guide (PDF)"
  },
  "ny-8th-grade-math-parent-guide": {
    secure_path: "/_secure/ce41c1f5fe79d6306f417e040198f18f/NY-8th-Grade-Math-Parent-Guide.pdf",
    public_name: "NY-8th-Grade-Math-Parent-Guide.pdf",
    display_name: "New York 8th Grade Math Parent Guide (PDF)"
  }
};
var enc = new TextEncoder();
var dec = new TextDecoder();
function base64urlEncode(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(base64urlEncode, "base64urlEncode");
function base64urlDecode(str) {
  str = str.replace(/-/g, "+").replace(/_/g, "/");
  while (str.length % 4) str += "=";
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}
__name(base64urlDecode, "base64urlDecode");
async function hmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
__name(hmacKey, "hmacKey");
async function signToken(payload, secret) {
  const body = base64urlEncode(enc.encode(JSON.stringify(payload)));
  const key = await hmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return body + "." + base64urlEncode(sig);
}
__name(signToken, "signToken");
async function verifyToken(token, secret) {
  try {
    const [body, sig] = token.split(".");
    if (!body || !sig) return null;
    const key = await hmacKey(secret);
    const ok = await crypto.subtle.verify(
      "HMAC",
      key,
      base64urlDecode(sig),
      enc.encode(body)
    );
    if (!ok) return null;
    const payload = JSON.parse(dec.decode(base64urlDecode(body)));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1e3)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}
__name(verifyToken, "verifyToken");
async function sendResendEmail(env, { to, subject, html, replyTo, idempotencyKey }) {
  if (!env.RESEND_API_KEY) {
    console.error("RESEND_API_KEY not set");
    return { ok: false, error: "email_not_configured" };
  }
  const from = env.RESEND_FROM || "SOMATH <hello@schoolofmath.us>";
  const body = { from, to: Array.isArray(to) ? to : [to], subject, html };
  if (replyTo) body.reply_to = replyTo;
  const resp = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.RESEND_API_KEY,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {})
    },
    body: JSON.stringify(body)
  });
  if (!resp.ok) {
    const text = await resp.text();
    console.error("Resend failed", resp.status, text);
    return { ok: false, error: "resend_failed", status: resp.status, detail: text };
  }
  return { ok: true, data: await resp.json() };
}
__name(sendResendEmail, "sendResendEmail");
function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
__name(jsonResponse, "jsonResponse");
function isValidEmail(s) {
  return typeof s === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length < 200;
}
__name(isValidEmail, "isValidEmail");
function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
__name(escapeHtml, "escapeHtml");
async function handleRequestPdf(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return jsonResponse({ error: "invalid_body" }, 400);
  }
  const name = String(body.name || "").trim().slice(0, 100);
  const email = String(body.email || "").trim().toLowerCase();
  const pdfSlug = String(body.pdf || "").trim();
  const sourceSlug = String(body.slug || "").trim().slice(0, 200);
  if (!name) return jsonResponse({ error: "missing_name" }, 400);
  if (!isValidEmail(email)) return jsonResponse({ error: "invalid_email" }, 400);
  if (!PDF_REGISTRY[pdfSlug]) return jsonResponse({ error: "unknown_pdf" }, 400);
  if (body.website) return jsonResponse({ ok: true, downloadUrl: "/" });
  const secret = env.PDF_SIGNING_SECRET;
  if (!secret) {
    console.error("PDF_SIGNING_SECRET not set");
    return jsonResponse({ error: "server_misconfigured" }, 500);
  }
  const now = Math.floor(Date.now() / 1e3);
  const token = await signToken(
    {
      n: name,
      e: email,
      p: pdfSlug,
      s: sourceSlug,
      iat: now,
      exp: now + 60 * 60 * 24 * 7
      // 7 days
    },
    secret
  );
  if (env.RESEND_API_KEY) {
    const pdfInfo = PDF_REGISTRY[pdfSlug];
    const notifyTo = env.NOTIFY_EMAIL || "hello@schoolofmath.us";
    const emailResult = await sendResendEmail(env, {
      to: notifyTo,
      subject: `New PDF lead: ${pdfInfo.display_name} \u2014 ${name}`,
      replyTo: email,
      html: `<p>New lead downloaded <strong>${escapeHtml(pdfInfo.display_name)}</strong>.</p>
<ul>
<li><strong>Name:</strong> ${escapeHtml(name)}</li>
<li><strong>Email:</strong> ${escapeHtml(email)}</li>
<li><strong>Source page:</strong> ${escapeHtml(sourceSlug || "(unknown)")}</li>
<li><strong>Time:</strong> ${(/* @__PURE__ */ new Date()).toISOString()}</li>
</ul>`
    }).catch((e) => ({ ok: false, error: "exception", detail: String(e) }));
    console.log("Email send result:", JSON.stringify(emailResult));
  } else {
    console.log(JSON.stringify({
      event: "pdf_lead",
      name,
      email,
      pdf: pdfSlug,
      source: sourceSlug,
      ts: (/* @__PURE__ */ new Date()).toISOString()
    }));
  }
  const downloadUrl = `/api/download-pdf?token=${encodeURIComponent(token)}`;
  return jsonResponse({ ok: true, downloadUrl });
}
__name(handleRequestPdf, "handleRequestPdf");
async function handleVerifyPdf(request, env) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token) return new Response("Missing token", { status: 400 });
  return Response.redirect(
    `${url.origin}/api/download-pdf?token=${encodeURIComponent(token)}`,
    302
  );
}
__name(handleVerifyPdf, "handleVerifyPdf");
async function handleDownloadPdf(request, env) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token) return new Response("Missing token", { status: 400 });
  const secret = env.PDF_SIGNING_SECRET;
  if (!secret) return new Response("Server misconfigured", { status: 500 });
  const payload = await verifyToken(token, secret);
  if (!payload) return new Response("Invalid or expired token", { status: 403 });
  const pdfInfo = PDF_REGISTRY[payload.p];
  if (!pdfInfo) return new Response("Unknown PDF", { status: 404 });
  const assetUrl = new URL(pdfInfo.secure_path, url.origin);
  const assetResp = await env.ASSETS.fetch(new Request(assetUrl.toString()));
  if (!assetResp.ok) return new Response("PDF not found", { status: 404 });
  const headers = new Headers(assetResp.headers);
  headers.set("Content-Type", "application/pdf");
  headers.set(
    "Content-Disposition",
    `attachment; filename="${pdfInfo.public_name}"`
  );
  headers.set("Cache-Control", "private, no-store");
  return new Response(assetResp.body, { status: 200, headers });
}
__name(handleDownloadPdf, "handleDownloadPdf");
async function handleStudentEvaluation(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch (e) { return jsonResponse({ error: "invalid_body" }, 400); }
  const grade = String(body.grade || "").trim().slice(0, 40);
  const studentName = String(body.studentName || "").trim().slice(0, 80);
  const parentName = String(body.parentName || "").trim().slice(0, 100);
  const parentEmail = String(body.parentEmail || "").trim().toLowerCase();
  const parentPhone = String(body.parentPhone || "").trim();
  const totalCorrect = Number(body.totalCorrect);
  const totalQuestions = Number(body.totalQuestions);
  const overallPercent = Number(body.overallPercent);
  const performanceBand = String(body.performanceBand || "").slice(0, 120);
  const performanceSummary = String(body.performanceSummary || "").slice(0, 2000);
  const strands = Array.isArray(body.strands) ? body.strands.slice(0, 12) : [];
  const strengths = Array.isArray(body.strengths) ? body.strengths.slice(0, 12) : [];
  const developing = Array.isArray(body.developing) ? body.developing.slice(0, 12) : [];
  const weaknesses = Array.isArray(body.weaknesses) ? body.weaknesses.slice(0, 12) : [];
  const answers = Array.isArray(body.answers) ? body.answers.slice(0, 40) : [];
  const missed = Array.isArray(body.missed) ? body.missed.slice(0, 30) : [];
  const timing = body.timing && typeof body.timing === "object" ? body.timing : {};
  const timingTotalSec = Number(timing.totalSec);
  const timingAvgSec = Number(timing.avgSec);
  const timingSuggestedSec = Number(timing.suggestedSec);
  const timingBand = String(timing.band || "").slice(0, 80);
  const timingNote = String(timing.note || "").slice(0, 400);
  if (!studentName) return jsonResponse({ error: "missing_name" }, 400);
  if (!parentName) return jsonResponse({ error: "missing_parent_name", message: "Please enter the parent or guardian's full name." }, 400);
  if (!isValidEmail(parentEmail)) return jsonResponse({ error: "invalid_email" }, 400);
  const phoneDigits = parentPhone.replace(/\D/g, "");
  if (parentPhone.length > 40 || !/^\+?[\d\s().-]+$/.test(parentPhone) || phoneDigits.length < 10 || phoneDigits.length > 15) {
    return jsonResponse({ error: "invalid_phone", message: "Please enter a valid parent or guardian phone number, including the area code (10–15 digits)." }, 400);
  }
  if (!Number.isFinite(totalCorrect) || !Number.isFinite(totalQuestions)) return jsonResponse({ error: "invalid_score" }, 400);

  // ---- Evaluation gate: one submission per email+grade per 90 days ----
  // Key: eval:<lower(email)>:<lower(grade)>  Value: { submittedAt, studentName, percent }  TTL: 90 days
  const gateKey = `eval:${parentEmail}:${gradeKeyNormalize(grade)}`;
  if (env.ENROLLMENTS) {
    const priorRaw = await env.ENROLLMENTS.get(gateKey);
    if (priorRaw) {
      let prior;
      try { prior = JSON.parse(priorRaw); } catch (_) { prior = { submittedAt: priorRaw }; }
      const priorDate = prior.submittedAt ? new Date(prior.submittedAt) : null;
      const dateStr = priorDate && !isNaN(priorDate.getTime())
        ? priorDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })
        : "a previous date";
      // Fire-and-forget alert to Vivianne. Send even for pre-check bypass attempts.
      notifyEvaluationBlocked(env, {
        parentEmail, studentName, grade, source: "submit",
        priorSubmittedAt: prior.submittedAt || null,
        priorStudentName: prior.studentName || null
      }).catch(function(e){ console.log("block alert failed:", String(e)); });
      return jsonResponse({
        ok: false,
        error: "already_taken",
        message: `We already have an evaluation on file for ${parentEmail} at ${grade || "this grade level"} from ${dateStr}. Please reply to hello@schoolofmath.us if you need us to reset it or evaluate a different child.`,
        priorSubmittedAt: prior.submittedAt || null
      }, 409);
    }
  }

  // Save completed-evaluation contact independently of report delivery.
  // This neither sends a newsletter nor treats an evaluation as marketing consent.
  try {
    await saveMailingContact(env, {email:parentEmail, name:parentName});
  } catch {
    return jsonResponse({error:"contact_save_failed", message:"We could not save your contact information. Please try again."},503);
  }

  const strandRows = strands.map(function(s) {
    const commentary = s.commentary ? `<div style="color:#555;font-size:13px;margin-top:4px;">${escapeHtml(String(s.commentary))}</div>` : "";
    return `<tr><td style="padding:8px 10px;border-bottom:1px solid #eee;vertical-align:top;"><strong>${escapeHtml(s.name)}</strong>${commentary}</td><td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right;vertical-align:top;">${escapeHtml(String(s.correct))}/${escapeHtml(String(s.total))}</td><td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right;vertical-align:top;">${escapeHtml(String(s.percent))}%</td></tr>`;
  }).join("");

  const missedRows = missed.map(function(m) {
    return `<li style="margin-bottom:8px;"><strong>${escapeHtml(m.strand || "")}</strong> &mdash; ${escapeHtml(m.question || "")}<br/><span style="color:#a23;">Chose:</span> <em>${escapeHtml(m.chosen || "(no answer)")}</em> &middot; <span style="color:#1f3d2e;">Correct:</span> <strong>${escapeHtml(m.correct || "")}</strong></li>`;
  }).join("");

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "&mdash;";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }
  const pacingBlock = (timingBand || Number.isFinite(timingTotalSec)) ? `<h3 style="color:#c89a3a;">Pacing</h3>
<div style="background:#fff;border:1px solid #e5e0d4;padding:14px 18px;border-radius:6px;">
<p style="margin:0 0 6px;font-weight:600;">${escapeHtml(timingBand || "")}</p>
${timingNote ? `<p style="margin:0 0 10px;">${escapeHtml(timingNote)}</p>` : ""}
<p style="margin:0;color:#555;font-size:14px;">Total time: <strong>${fmtTime(timingTotalSec)}</strong>${Number.isFinite(timingAvgSec) ? ` &middot; Avg per question: <strong>${timingAvgSec}s</strong>` : ""}${Number.isFinite(timingSuggestedSec) ? ` &middot; Suggested: <strong>${fmtTime(timingSuggestedSec)}</strong>` : ""}</p>
</div>` : "";

  const answerRows = answers.map(function(a, i) {
    const icon = a.isCorrect ? "\u2705" : "\u274C";
    return `<tr><td style="padding:6px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${i+1}. <strong>${escapeHtml(a.strand || "")}</strong><br/><span style="color:#555;">${escapeHtml(a.question || "")}</span></td><td style="padding:6px 10px;border-bottom:1px solid #f0f0f0;vertical-align:top;">${icon} Chose: <em>${escapeHtml(a.chosen || "(no answer)")}</em><br/>Correct: <strong>${escapeHtml(a.correct || "")}</strong></td></tr>`;
  }).join("");

  const listHtml = function(arr) { return arr.length ? `<ul>${arr.map(function(x){return `<li>${escapeHtml(x)}</li>`;}).join("")}</ul>` : "<p style=\"color:#888;\">(none)</p>"; };

  const gradeLabel = grade || "Math";
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;color:#1f3d2e;max-width:680px;">
<h2 style="color:#1f3d2e;border-bottom:2px solid #c89a3a;padding-bottom:8px;">${escapeHtml(gradeLabel)} Math Diagnostic \u2014 ${escapeHtml(studentName)}</h2>
<p><strong>Parent or guardian:</strong> ${escapeHtml(parentName)}<br/>
<strong>Parent email:</strong> <a href="mailto:${escapeHtml(parentEmail)}">${escapeHtml(parentEmail)}</a><br/>
<strong>Parent or guardian phone:</strong> <a href="tel:${parentPhone.startsWith("+") ? "+" : ""}${phoneDigits}">${escapeHtml(parentPhone)}</a><br/>
<strong>Grade:</strong> ${escapeHtml(gradeLabel)}<br/>
<strong>Submitted:</strong> ${new Date().toISOString()}<br/>
<strong>Source:</strong> /student-evaluation</p>
<h3 style="color:#c89a3a;">Overall</h3>
<p style="font-size:18px;"><strong>${totalCorrect} / ${totalQuestions}</strong> correct &middot; <strong>${overallPercent}%</strong></p>
${pacingBlock}
<h3 style="color:#c89a3a;">By strand</h3>
<table style="border-collapse:collapse;width:100%;font-size:14px;"><thead><tr><th style="text-align:left;padding:6px 10px;border-bottom:2px solid #1f3d2e;">Strand</th><th style="text-align:right;padding:6px 10px;border-bottom:2px solid #1f3d2e;">Score</th><th style="text-align:right;padding:6px 10px;border-bottom:2px solid #1f3d2e;">%</th></tr></thead><tbody>${strandRows}</tbody></table>
<h3 style="color:#c89a3a;">Strengths</h3>${listHtml(strengths)}
<h3 style="color:#c89a3a;">Developing</h3>${listHtml(developing)}
<h3 style="color:#c89a3a;">Weaknesses (priority for tutoring)</h3>${listHtml(weaknesses)}
<h3 style="color:#c89a3a;">Performance summary</h3>
<div style="background:#f5f0e6;border-left:4px solid #c89a3a;padding:14px 18px;border-radius:6px;"><p style="margin:0 0 8px;font-weight:600;">${escapeHtml(performanceBand)}</p><p style="margin:0;">${escapeHtml(performanceSummary)}</p></div>
<h3 style="color:#c89a3a;">Full answer detail</h3>
<table style="border-collapse:collapse;width:100%;font-size:13px;"><tbody>${answerRows}</tbody></table>
<p style="color:#888;font-size:12px;margin-top:24px;">Sent automatically by schoolofmath.us</p>
</div>`;

  const notifyTo = env.NOTIFY_EMAIL || "hello@schoolofmath.us";
  const internalSubject = `Student diagnostic (${gradeLabel}): ${studentName} \u2014 ${overallPercent}% (${totalCorrect}/${totalQuestions})`;
  const parentSubject = `${studentName}'s ${gradeLabel} Math Diagnostic Report \u2014 School of Math`;

  // Parent-facing version: warm intro, no "full answer detail" table at the bottom
  const parentIntro = `<p style="margin:0 0 14px;">Hi there,</p>
<p style="margin:0 0 14px;">Thank you for using the free School of Math diagnostic for ${escapeHtml(studentName)}. Below is the full report \u2014 overall score, per-strand breakdown, and a written performance summary based on the New York State Common Core standards for ${escapeHtml(gradeLabel)}.</p>
<p style="margin:0 0 14px;">If you'd like one of our teachers to walk through this report with you in person, you can book a free 30-minute evaluation at <a href="https://www.schoolofmath.us/evaluation">schoolofmath.us/evaluation</a> or reply to this email and we'll set it up.</p>
<p style="margin:0 0 18px;">\u2014 The School of Math team<br/>226 W 79th St, Upper West Side, NYC<br/>(646) 668-6151</p>`;

  const parentHtml = `<div style="font-family:system-ui,-apple-system,sans-serif;color:#1f3d2e;max-width:680px;">${parentIntro}<hr style="border:none;border-top:1px solid #e5e0d4;margin:14px 0 18px;"/>
<h2 style="color:#1f3d2e;border-bottom:2px solid #c89a3a;padding-bottom:8px;">${escapeHtml(gradeLabel)} Math Diagnostic \u2014 ${escapeHtml(studentName)}</h2>
<p><strong>Grade:</strong> ${escapeHtml(gradeLabel)}<br/>
<strong>Submitted:</strong> ${new Date().toISOString().slice(0,10)}</p>
<h3 style="color:#c89a3a;">Overall</h3>
<p style="font-size:18px;"><strong>${totalCorrect} / ${totalQuestions}</strong> correct &middot; <strong>${overallPercent}%</strong></p>
${pacingBlock}
<h3 style="color:#c89a3a;">By strand</h3>
<table style="border-collapse:collapse;width:100%;font-size:14px;"><thead><tr><th style="text-align:left;padding:6px 10px;border-bottom:2px solid #1f3d2e;">Strand</th><th style="text-align:right;padding:6px 10px;border-bottom:2px solid #1f3d2e;">Score</th><th style="text-align:right;padding:6px 10px;border-bottom:2px solid #1f3d2e;">%</th></tr></thead><tbody>${strandRows}</tbody></table>
<h3 style="color:#c89a3a;">Strengths</h3>${listHtml(strengths)}
<h3 style="color:#c89a3a;">Developing</h3>${listHtml(developing)}
<h3 style="color:#c89a3a;">Areas to focus on</h3>${listHtml(weaknesses)}
<h3 style="color:#c89a3a;">Performance summary</h3>
<div style="background:#f5f0e6;border-left:4px solid #c89a3a;padding:14px 18px;border-radius:6px;"><p style="margin:0 0 8px;font-weight:600;">${escapeHtml(performanceBand)}</p><p style="margin:0;">${escapeHtml(performanceSummary)}</p></div>
${missedRows ? `<h3 style="color:#c89a3a;">Questions to revisit</h3><ul style="padding-left:20px;">${missedRows}</ul>` : ""}
<p style="margin-top:22px;"><a href="https://www.schoolofmath.us/evaluation" style="display:inline-block;background:#1f3d2e;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600;">Book a Free 30-Minute Evaluation</a></p>
<p style="color:#888;font-size:12px;margin-top:24px;">School of Math \u2014 226 W 79th St, New York, NY 10024 \u2014 hello@schoolofmath.us</p>
</div>`;

  if (env.RESEND_API_KEY) {
    // Send TWO emails: one to the school (internal, with full answer detail), one to the parent (clean, no answer dump).
    const schoolPromise = sendResendEmail(env, { to: notifyTo, subject: internalSubject, html, replyTo: parentEmail })
      .catch(function(e){ return { ok: false, error: "exception", detail: String(e) }; });
    const parentPromise = sendResendEmail(env, { to: parentEmail, subject: parentSubject, html: parentHtml, replyTo: notifyTo })
      .catch(function(e){ return { ok: false, error: "exception", detail: String(e) }; });
    const [schoolResult, parentResult] = await Promise.all([schoolPromise, parentPromise]);
    console.log("Student evaluation emails:", JSON.stringify({ school: schoolResult, parent: parentResult }));
    // If the school copy fails, report that as a hard error (their lead-capture matters more); parent failure is soft.
    if (!schoolResult.ok) return jsonResponse({ ok: false, error: schoolResult.error || "email_failed" }, 502);
    // Persist the gate record after successful send. TTL 90 days (7776000 seconds).
    if (env.ENROLLMENTS) {
      try {
        await env.ENROLLMENTS.put(gateKey, JSON.stringify({
          submittedAt: new Date().toISOString(),
          studentName,
          grade,
          parentPhone,
          parentName,
          overallPercent: Number.isFinite(overallPercent) ? overallPercent : null
        }), { expirationTtl: 90 * 24 * 60 * 60 });
      } catch (e) { console.log("eval gate write failed:", String(e)); }
    }
    return jsonResponse({ ok: true, parentDelivered: !!parentResult.ok });
  }
  console.log(JSON.stringify({ event: "student_evaluation", grade, studentName, parentEmail, overallPercent, totalCorrect, totalQuestions }));
  // Even when email is disabled, still record the gate.
  if (env.ENROLLMENTS) {
    try {
      await env.ENROLLMENTS.put(gateKey, JSON.stringify({
        submittedAt: new Date().toISOString(),
        studentName, grade, parentPhone, parentName,
        overallPercent: Number.isFinite(overallPercent) ? overallPercent : null
      }), { expirationTtl: 90 * 24 * 60 * 60 });
    } catch (e) { console.log("eval gate write failed:", String(e)); }
  }
  return jsonResponse({ ok: true, note: "logged_only" });
}
function gradeKeyNormalize(g) {
  return String(g || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}
__name(gradeKeyNormalize, "gradeKeyNormalize");

// GET /api/evaluation-check?email=...&grade=...  ->  { taken: bool, submittedAt, message }
async function handleEvaluationCheck(request, env) {
  const url = new URL(request.url);
  const email = String(url.searchParams.get("email") || "").trim().toLowerCase();
  const grade = String(url.searchParams.get("grade") || "").trim();
  if (!isValidEmail(email)) return jsonResponse({ taken: false, error: "invalid_email" }, 400);
  if (!grade) return jsonResponse({ taken: false, error: "missing_grade" }, 400);
  if (!env.ENROLLMENTS) return jsonResponse({ taken: false });
  const gateKey = `eval:${email}:${gradeKeyNormalize(grade)}`;
  const priorRaw = await env.ENROLLMENTS.get(gateKey);
  if (!priorRaw) return jsonResponse({ taken: false });
  let prior; try { prior = JSON.parse(priorRaw); } catch (_) { prior = { submittedAt: priorRaw }; }
  const priorDate = prior.submittedAt ? new Date(prior.submittedAt) : null;
  const dateStr = priorDate && !isNaN(priorDate.getTime())
    ? priorDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })
    : "a previous date";
  // Fire-and-forget alert to Vivianne on every block attempt.
  notifyEvaluationBlocked(env, {
    parentEmail: email, studentName: null, grade, source: "pre-check",
    priorSubmittedAt: prior.submittedAt || null,
    priorStudentName: prior.studentName || null
  }).catch(function(e){ console.log("block alert failed:", String(e)); });
  return jsonResponse({
    taken: true,
    submittedAt: prior.submittedAt || null,
    message: `We already have an evaluation on file for ${email} at ${grade} from ${dateStr}. Please reply to hello@schoolofmath.us if you need us to reset it or evaluate a different child.`
  });
}

// Notify Vivianne (via Resend) when a duplicate evaluation attempt is blocked.
async function notifyEvaluationBlocked(env, info) {
  if (!env.RESEND_API_KEY) return;
  const notifyTo = env.NOTIFY_EMAIL || "hello@schoolofmath.us";
  const priorDate = info.priorSubmittedAt ? new Date(info.priorSubmittedAt) : null;
  const priorDateStr = priorDate && !isNaN(priorDate.getTime())
    ? priorDate.toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET"
    : "unknown date";
  const subject = `SOMATH eval blocked \u2014 ${info.parentEmail} tried ${info.grade || "unknown grade"} again`;
  const html = `<div style="font-family:system-ui,-apple-system,sans-serif;color:#1f3d2e;max-width:560px;">
<h2 style="color:#1f3d2e;border-bottom:2px solid #c89a3a;padding-bottom:8px;">Duplicate evaluation attempt blocked</h2>
<p style="font-size:15px;">A parent tried to submit an evaluation they already have on file.</p>
<table style="border-collapse:collapse;font-size:14px;">
<tr><td style="padding:6px 12px 6px 0;color:#555;">Parent email:</td><td style="padding:6px 0;"><strong>${escapeHtml(info.parentEmail)}</strong></td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#555;">Grade attempted:</td><td style="padding:6px 0;"><strong>${escapeHtml(info.grade || "(unknown)")}</strong></td></tr>
${info.studentName ? `<tr><td style="padding:6px 12px 6px 0;color:#555;">New student name:</td><td style="padding:6px 0;">${escapeHtml(info.studentName)}</td></tr>` : ""}
${info.priorStudentName ? `<tr><td style="padding:6px 12px 6px 0;color:#555;">Prior student name:</td><td style="padding:6px 0;">${escapeHtml(info.priorStudentName)}</td></tr>` : ""}
<tr><td style="padding:6px 12px 6px 0;color:#555;">Prior submission:</td><td style="padding:6px 0;">${escapeHtml(priorDateStr)}</td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#555;">Blocked at:</td><td style="padding:6px 0;">${escapeHtml(new Date().toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }))} ET</td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#555;">Trigger:</td><td style="padding:6px 0;">${escapeHtml(info.source === "submit" ? "Backend hard-block (pre-check bypassed)" : "Pre-check on Start button")}</td></tr>
</table>
<p style="font-size:13px;color:#666;margin-top:20px;">If this is a legit retake, reply to the parent and reset the KV key <code>eval:${escapeHtml(info.parentEmail)}:${escapeHtml(gradeKeyNormalize(info.grade))}</code> via the admin panel.</p>
<p style="color:#888;font-size:12px;margin-top:20px;">SOMATH auto-alert \u2014 hello@schoolofmath.us</p>
</div>`;
  await sendResendEmail(env, { to: notifyTo, subject, html, replyTo: info.parentEmail });
}
__name(handleStudentEvaluation, "handleStudentEvaluation");
__name(handleEvaluationCheck, "handleEvaluationCheck");
__name(notifyEvaluationBlocked, "notifyEvaluationBlocked");

// POST /api/evaluation-block  (admin) — manually add/remove KV block entries
// Auth: x-admin-password header. Body: {email, grades: ["1st Grade", ...] | "all", action: "block"|"unblock", reason?, ttlDays?}
async function handleEvaluationBlockAdmin(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  const pw = request.headers.get("x-admin-password") || "";
  const authedByAdmin = env.ADMIN_PASSWORD && pw === env.ADMIN_PASSWORD;
  const authedByTmp = env.EVAL_ADMIN_TMP && pw === env.EVAL_ADMIN_TMP;
  if (!authedByAdmin && !authedByTmp) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }
  if (!env.ENROLLMENTS) return jsonResponse({ error: "kv_not_bound" }, 500);
  let body;
  try { body = await request.json(); } catch (e) { return jsonResponse({ error: "invalid_json" }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  if (!isValidEmail(email)) return jsonResponse({ error: "invalid_email" }, 400);
  const action = (body.action === "unblock") ? "unblock" : "block";
  const reason = String(body.reason || "Admin manual block").slice(0, 200);
  const ttlDays = Math.max(1, Math.min(365, Number(body.ttlDays) || 90));
  const ttlSec = ttlDays * 86400;
  const ALL_GRADES = ["1st Grade","2nd Grade","3rd Grade","4th Grade","5th Grade","6th Grade","7th Grade","8th Grade"];
  let grades = body.grades;
  if (grades === "all" || !grades) grades = ALL_GRADES;
  if (!Array.isArray(grades)) return jsonResponse({ error: "invalid_grades" }, 400);
  const results = [];
  const now = new Date().toISOString();
  for (const g of grades) {
    const label = String(g).trim();
    const key = `eval:${email}:${gradeKeyNormalize(label)}`;
    try {
      if (action === "unblock") {
        await env.ENROLLMENTS.delete(key);
        results.push({ key, action: "unblocked", ok: true });
      } else {
        const val = JSON.stringify({ submittedAt: now, studentName: "MANUAL_BLOCK", grade: label, overallPercent: 0, blockedByAdmin: true, reason });
        await env.ENROLLMENTS.put(key, val, { expirationTtl: ttlSec });
        results.push({ key, action: "blocked", ok: true, ttlDays });
      }
    } catch (e) {
      results.push({ key, action, ok: false, error: String(e) });
    }
  }
  return jsonResponse({ ok: true, email, action, count: results.length, results });
}
__name(handleEvaluationBlockAdmin, "handleEvaluationBlockAdmin");

// ---- Pre-enroll (Stripe Checkout) ----
var PRE_ENROLL_COURSES = {
  "little-newtons":               { title: "Little Newtons",                grade: "Grades 1\u20132",   summerMins: 90,  fallMins: 60,  summerPerWeek: 2, fallPerWeek: 1 },
  "kid-einsteins":                { title: "Kid Einsteins",                 grade: "Grades 3\u20134",   summerMins: 120, fallMins: 90,  summerPerWeek: 2, fallPerWeek: 1 },
  "young-fermats-prealgebra":     { title: "Pre-Algebra",      grade: "Grades 5\u20136",       summerMins: 120, fallMins: 120, summerPerWeek: 2, fallPerWeek: 1 },
  "young-fermats-algebra-ignite": { title: "Algebra 1",   grade: "Grades 7\u20138",summerMins: 120, fallMins: 120, summerPerWeek: 2, fallPerWeek: 1 },

  "tao-titans": {title: "Tao Titans · Math Competition Prep", grade: "Grades 6–12", summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1},
  "young-fermats-geometry":       { title: "Geometry and Trigonometry",         grade: "Grades 7\u20138",summerMins: 120, fallMins: 120, summerPerWeek: 2, fallPerWeek: 1 },
  "young-fermats-algebra-ii":     { title: "Algebra 2",       grade: "Grades 9\u201311",summerMins: 120, fallMins: 120, summerPerWeek: 2, fallPerWeek: 1 },
  "shsat-prep":                   { title: "SHSAT Prep",                    grade: "Grades 7\u20138",   summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1 },
  "sat-math":                     { title: "SAT Math",                      grade: "Grades 9\u201311",  summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1 },
  "pre-calculus":                 { title: "AP Pre-Calculus",               grade: "Grades 10\u201312", summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1 },
  "ap-calculus":                  { title: "AP Calculus AB/BC",             grade: "Grades 11\u201312", summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1 },
  "ap-statistics":                { title: "AP Statistics",                 grade: "Grades 10\u201312", summerMins: 120, fallMins: 120, summerPerWeek: 1, fallPerWeek: 1 }
};
var PRE_ENROLL_TERMS = {
  rolling:  { label: "Weekday Membership (rolling)",  dateRange: "6-month rolling enrollment \u00b7 start any week", weeks: 26 },
  weekends: { label: "Weekend Membership (rolling)",  dateRange: "6-month rolling enrollment \u00b7 start any week", weeks: 26 }
};
// Weekends offers a subset of courses with course-specific minutes and a fixed weekday label.
var WEEKENDS_OFFERINGS = {
  "sat-math":   { mins: 120, dayLabel: "Sundays", time: "4:30\u20136:30 PM" },
  "shsat-prep": { mins: 120, dayLabel: "Saturdays", time: "4:30\u20136:30 PM" },
  // dayLabel is the FIXED label for single-day courses; null when course offers a choice (see WEEKENDS_DAY_CHOICES).
  "little-newtons":               { mins: 60, dayLabel: null, time: "Sat/Sun 9:00\u201310:00 AM" },
  "kid-einsteins":                { mins: 90, dayLabel: null, time: "Sat/Sun 10:00\u201311:30 AM" },
  "young-fermats-prealgebra":     { mins: 120, dayLabel: null, time: "Sat/Sun 2:30\u20134:30 PM" },
  "young-fermats-algebra-ignite": { mins: 120, dayLabel: null, time: "Sat/Sun 12:30\u20132:30 PM" },
  "young-fermats-algebra-ii":     { mins: 120, dayLabel: "Tuesdays",  time: "6:15\u20138:15 PM" }
};
var WEEKENDS_DAY_CHOICES = {
  "young-fermats-algebra-ignite": ["Sat", "Sun"],
  "young-fermats-prealgebra": ["Sat", "Sun"],
  "sat-math": ["Sun"],
  "shsat-prep": ["Sat"],
  "little-newtons": ["Sat", "Sun"],
  "kid-einsteins": ["Sat", "Sun"]
};
// Fall day choices per course (key omitted = no choice / single day).
var FALL_DAY_CHOICES = {
  "ap-statistics": ["Wed"],
  "ap-calculus": ["Thu"],
  "sat-math": ["Sun"],
  "shsat-prep": ["Sat"],
  "pre-calculus":                 ["Fri"],
  "little-newtons":               ["Tue", "Wed"],
  "kid-einsteins":                ["Mon", "Thu", "Fri"],
  "young-fermats-prealgebra":     ["Mon", "Tue", "Fri"],
  "young-fermats-algebra-ignite": ["Wed", "Thu"],

  "young-fermats-geometry":       ["Mon"],
  "young-fermats-algebra-ii":     ["Tue"]
};
var DAY_LABEL = { Mon: "Monday", Tue: "Tuesday", Wed: "Wednesday", Thu: "Thursday", Fri: "Friday", Sat: "Saturday", Sun: "Sunday" };
function computeTuitionCents(courseId, termId) {
  const c = PRE_ENROLL_COURSES[courseId];
  const t = PRE_ENROLL_TERMS[termId];
  if (!c || !t) return null;
  let mins, perWeek;
  if (termId === "weekends") {
    const w = WEEKENDS_OFFERINGS[courseId];
    if (!w) return null;
    mins = w.mins;
    perWeek = 1;
  } else {
    mins = c.fallMins;
    perWeek = c.fallPerWeek;
  }
  const hours = (mins * perWeek * t.weeks) / 60;
  return Math.round(hours * 60) * 100; // $60/hr, in cents
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
async function handlePreEnroll(request, env) {
  if (request.method !== "POST") return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  let body;
  try { body = await request.json(); } catch (e) { return jsonResponse({ ok: false, error: "invalid_json" }, 400); }
  const { term, course, day, student_name, student_grade, parent_name, parent_phone, parent_email, agree_terms, agree_balance } = body || {};

  if (!PRE_ENROLL_TERMS[term]) return jsonResponse({ ok: false, error: "invalid_term" }, 400);
  if (!PRE_ENROLL_COURSES[course]) return jsonResponse({ ok: false, error: "invalid_course" }, 400);
  if (course === "tao-titans") return jsonResponse({ok:false,error:"use_monthly_membership",message:"Please enroll in Tao Titans through its monthly membership page.",url:"/courses/tao-titans#enroll"},409);
  // Weekends term: validate the course is actually offered on weekends.
  if (term === "weekends" && !WEEKENDS_OFFERINGS[course]) {
    return jsonResponse({ ok: false, error: "course_not_offered_on_weekends" }, 400);
  }
  // Day-of-week validation: Fall and Weekends courses may offer two day options.
  let dayChoices = null;
  if (term === "rolling" || term === "fall") dayChoices = FALL_DAY_CHOICES[course] || null;
  else if (term === "weekends") dayChoices = WEEKENDS_DAY_CHOICES[course] || null;
  if (dayChoices && ((dayChoices.length > 1 && !day) || (day && !dayChoices.includes(day)))) {
    return jsonResponse({ ok: false, error: "invalid_day" }, 400);
  }
  if (!student_name || !student_grade) return jsonResponse({ ok: false, error: "missing_student" }, 400);
  if (!parent_name || !parent_phone) return jsonResponse({ ok: false, error: "missing_parent" }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parent_email || "")) return jsonResponse({ ok: false, error: "invalid_email" }, 400);
  if (!agree_terms || !agree_balance) return jsonResponse({ ok: false, error: "terms_not_accepted" }, 400);

  if (!env.STRIPE_SECRET_KEY) {
    console.error("STRIPE_SECRET_KEY not set");
    return jsonResponse({ ok: false, error: "stripe_not_configured" }, 500);
  }

  const c = PRE_ENROLL_COURSES[course];
  const t = PRE_ENROLL_TERMS[term];
  const tuitionCents = computeTuitionCents(course, term);
  const depositCents = 30000; // $300
  const feeCents = 1350;      // 4.5% of $300
  const totalCents = depositCents + feeCents; // $313.50

  const origin = new URL(request.url).origin;
  const successUrl = origin + "/pre-enroll-success?session_id={CHECKOUT_SESSION_ID}";
  const cancelUrl = origin + "/pre-enroll?course=" + encodeURIComponent(course) + "&term=" + encodeURIComponent(term);

  // Day label for receipts: if a day was chosen, use it. Otherwise fall back to the course's fixed dayLabel.
  let dayLabel = "";
  if (dayChoices && day) dayLabel = DAY_LABEL[day] + "s";
  else if (dayChoices && dayChoices.length === 1) dayLabel = DAY_LABEL[dayChoices[0]] + "s";
  else if (term === "weekends") dayLabel = (WEEKENDS_OFFERINGS[course] && WEEKENDS_OFFERINGS[course].dayLabel) || "";
  const productName = "Pre-Enroll Deposit \u2014 " + c.title + " (" + t.label + (dayLabel ? ", " + dayLabel : "") + ")";
  const productDesc = "Spot-reservation deposit. $300 credited toward total tuition ($" + (tuitionCents/100).toLocaleString() + "). Balance due 2 days before course begins.";

  // Build x-www-form-urlencoded body for Stripe API (Workers can't use JSON for Stripe)
  const params = new URLSearchParams();
  params.append("mode", "payment");
  params.append("success_url", successUrl);
  params.append("cancel_url", cancelUrl);
  params.append("customer_email", parent_email);
  params.append("payment_method_types[]", "card");
  params.append("allow_promotion_codes", "true");
  params.append("line_items[0][quantity]", "1");
  params.append("line_items[0][price_data][currency]", "usd");
  params.append("line_items[0][price_data][unit_amount]", String(depositCents));
  params.append("line_items[0][price_data][product_data][name]", productName);
  params.append("line_items[0][price_data][product_data][description]", productDesc);
  params.append("line_items[1][quantity]", "1");
  params.append("line_items[1][price_data][currency]", "usd");
  params.append("line_items[1][price_data][unit_amount]", String(feeCents));
  params.append("line_items[1][price_data][product_data][name]", "Processing fee (4.5%)");
  params.append("line_items[1][price_data][product_data][description]", "Non-refundable card-processing fee.");
  // Metadata so the success email + webhook can read it
  params.append("metadata[course_id]", course);
  params.append("metadata[course_title]", c.title);
  params.append("metadata[term_id]", term);
  params.append("metadata[term_label]", t.label);
  params.append("metadata[term_dates]", t.dateRange);
  params.append("metadata[student_name]", student_name);
  params.append("metadata[student_grade]", String(student_grade));
  params.append("metadata[parent_name]", parent_name);
  params.append("metadata[parent_phone]", parent_phone);
  params.append("metadata[parent_email]", parent_email);
  if (dayLabel) {
    params.append("metadata[weekly_day]", dayLabel);
  }
  if (term === "weekends" && WEEKENDS_OFFERINGS[course]) {
    params.append("metadata[weekend_time]", WEEKENDS_OFFERINGS[course].time);
  }
  params.append("metadata[tuition_total_cents]", String(tuitionCents));
  params.append("metadata[balance_due_cents]", String(tuitionCents - depositCents));
  // Stripe automatic receipt
  params.append("payment_intent_data[receipt_email]", parent_email);
  params.append("payment_intent_data[description]", productName);

  let session;
  try {
    const resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.STRIPE_SECRET_KEY,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: params.toString()
    });
    const data = await resp.json();
    if (!resp.ok) {
      console.error("Stripe checkout session creation failed", resp.status, JSON.stringify(data));
      return jsonResponse({ ok: false, error: "stripe_error", detail: data.error && data.error.message }, 502);
    }
    session = data;
  } catch (e) {
    console.error("Stripe call exception", String(e));
    return jsonResponse({ ok: false, error: "stripe_exception" }, 502);
  }

  // Fire-and-forget staff notification (do not block redirect)
  const notifyTo = env.NOTIFY_EMAIL || "hello@schoolofmath.us";
  if (env.RESEND_API_KEY) {
    const balance = (tuitionCents - depositCents) / 100;
    const html =
      "<div style=\"font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1f3d2e;max-width:560px\">" +
      "<h2 style=\"color:#1f3d2e;margin:0 0 8px\">New pre-enroll started</h2>" +
      "<p style=\"color:#6b7a72;margin:0 0 16px;font-size:13px\">Stripe Checkout Session: " + esc(session.id) + " \u2014 awaiting payment confirmation.</p>" +
      "<table style=\"border-collapse:collapse;font-size:14px\">" +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Course</td><td><b>" + esc(c.title) + "</b> (" + esc(c.grade) + ")</td></tr>" +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Term</td><td>" + esc(t.label) + " \u2014 " + esc(t.dateRange) + "</td></tr>" +
      (dayLabel ? "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Weekly day</td><td><b>" + esc(dayLabel) + "</b></td></tr>" : "") +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Student</td><td>" + esc(student_name) + " (Grade " + esc(student_grade) + ")</td></tr>" +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Parent</td><td>" + esc(parent_name) + " \u2014 " + esc(parent_phone) + " \u2014 " + esc(parent_email) + "</td></tr>" +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Total tuition</td><td>$" + (tuitionCents/100).toLocaleString() + "</td></tr>" +
      "<tr><td style=\"padding:4px 12px 4px 0;color:#6b7a72\">Balance after deposit</td><td>$" + balance.toLocaleString() + " (due 2 days before start)</td></tr>" +
      "</table>" +
      "<p style=\"font-size:12px;color:#6b7a72;margin-top:18px\">Stripe will email a confirmation once payment completes. Watch the Stripe dashboard for the live charge.</p>" +
      "</div>";
    sendResendEmail(env, {
      to: notifyTo,
      subject: "Pre-enroll started \u2014 " + c.title + " \u2014 " + student_name,
      html: html,
      replyTo: parent_email
    }).catch((e) => console.error("Staff notify failed", String(e)));
  }

  return jsonResponse({ ok: true, checkout_url: session.url, session_id: session.id });
}
__name(handlePreEnroll, "handlePreEnroll");

async function handleMembershipReservation(request, env) {
  if (request.method !== "POST") {
    return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  }
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return jsonResponse({ ok: false, error: "invalid_json" }, 400);
  }
  const parentName = String(body.parentName || "").trim().slice(0, 120);
  const parentEmail = String(body.parentEmail || "").trim().slice(0, 200);
  const parentPhone = String(body.parentPhone || "").trim().slice(0, 40);
  const studentName = String(body.studentName || "").trim().slice(0, 120);
  const grade = String(body.grade || "").trim().slice(0, 40);
  const tier = String(body.tier || "").trim().slice(0, 60);
  const startWhen = String(body.startWhen || "").trim().slice(0, 60);
  const message = String(body.message || "").trim().slice(0, 2000);
  const referrer = String(body.referrer || "").trim().slice(0, 300);

  if (!parentName || !isValidEmail(parentEmail) || !tier) {
    return jsonResponse({ ok: false, error: "missing_required" }, 400);
  }

  const tierLabels = {
    "kid-einsteins": "Kid Einsteins (Grades 3–4) · $367/month",
    "young-fermats-prealgebra": "Pre-Algebra (Grades 5–6) · $489/month",
    "young-fermats-algebra-ignite": "Algebra 1 (Grades 7–8) · $489/month",
    "young-fermats-geometry": "Geometry & Trigonometry (Grades 7–8) · $489/month",
    "young-fermats-algebra-ii": "Algebra 2 (Grades 9–11) · $489/month",
    "tao-titans": "Tao Titans · Math Competition Prep (Grades 6–12) · $587/month",
    "shsat-prep": "SHSAT Prep (Grades 7–8) · $587/month",
    "sat-math": "SAT Prep (Grades 9–11) · $640/month",
    "pre-calculus": "AP Pre-Calculus (Grades 10–12) · $800/month",
    "ap-calculus": "AP Calculus AB/BC (Grades 11–12) · $800/month",
    "ap-statistics": "AP Statistics (Grades 10–12) · $800/month",

    "little-newtons": "Little Newtons (Grades 1–2) · $246/mo",
    "core-1x": "Core 1×/week · $489/mo",
    "core-2x": "Core 2×/week · $929/mo",
    "shsat": "SHSAT Prep · $587/mo",
    "ap-honors": "AP / Honors · $529/mo",
    "unsure": "Not sure yet — recommend a tier"
  };
  const tierLabel = tierLabels[tier] || tier;

  const internalSubject = `New membership reservation — ${parentName} — ${tierLabel}`;
  const internalHtml = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#1a2820">
      <h2 style="color:#1f3d2e;font-family:'Cormorant Garamond',Georgia,serif;font-size:28px;margin:0 0 18px">New membership reservation</h2>
      <p style="margin:0 0 8px;color:#666;font-size:13px;text-transform:uppercase;letter-spacing:1.5px">Source: /membership reservation form</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0">
        <tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666;width:140px">Parent</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0"><strong>${escapeHtml(parentName)}</strong></td></tr>
        <tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Email</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0"><a href="mailto:${escapeHtml(parentEmail)}" style="color:#1f3d2e">${escapeHtml(parentEmail)}</a></td></tr>
        ${parentPhone ? `<tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Phone</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0"><a href="tel:${escapeHtml(parentPhone)}" style="color:#1f3d2e">${escapeHtml(parentPhone)}</a></td></tr>` : ""}
        ${studentName ? `<tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Student</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0">${escapeHtml(studentName)}</td></tr>` : ""}
        ${grade ? `<tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Grade</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0">${escapeHtml(grade)}</td></tr>` : ""}
        <tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Tier</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0"><strong style="color:#c89a3a">${escapeHtml(tierLabel)}</strong></td></tr>
        ${startWhen ? `<tr><td style="padding:10px 0;border-bottom:1px solid #e6dfd0;color:#666">Wants to start</td><td style="padding:10px 0;border-bottom:1px solid #e6dfd0">${escapeHtml(startWhen)}</td></tr>` : ""}
      </table>
      ${message ? `<div style="background:#f5f0e6;border-left:4px solid #c89a3a;padding:14px 18px;border-radius:4px;margin:16px 0"><p style="margin:0 0 6px;color:#666;font-size:12px;text-transform:uppercase;letter-spacing:1.5px">Note from parent</p><p style="margin:0;line-height:1.55">${escapeHtml(message).replace(/\n/g, "<br/>")}</p></div>` : ""}
      <div style="margin-top:24px;padding-top:18px;border-top:1px solid #e6dfd0">
        <p style="margin:0 0 12px;color:#666;font-size:13px"><strong>Next step:</strong> Reply within 24 hours to schedule the free 30-min evaluation and set up monthly Stripe billing manually in Dashboard.</p>
        <p style="margin:0;color:#999;font-size:12px">Referrer: ${escapeHtml(referrer || "(direct)")}<br/>Submitted: ${new Date().toISOString()}</p>
      </div>
    </div>
  `;

  const parentSubject = "Got it — we'll be in touch about your SOMATH Membership";
  const parentHtml = `
    <div style="font-family:Georgia,serif;max-width:600px;margin:0 auto;color:#1a2820">
      <h2 style="color:#1f3d2e;font-family:'Cormorant Garamond',Georgia,serif;font-size:28px;margin:0 0 18px">Hi ${escapeHtml(parentName.split(" ")[0] || parentName)},</h2>
      <p style="line-height:1.6;font-size:16px;margin:0 0 14px">Thanks for reserving your spot for <strong>${escapeHtml(tierLabel)}</strong>. We've got your details and a SOMATH lead instructor will reach out within 24 hours to:</p>
      <ul style="line-height:1.7;font-size:16px;padding-left:22px;margin:0 0 20px">
        <li>Schedule the free 30-minute placement evaluation</li>
        <li>Confirm the right cohort and start week for ${escapeHtml(studentName || "your child")}</li>
        <li>Set up your monthly subscription (you'll get a Stripe checkout link by email)</li>
      </ul>
      <div style="background:#f5f0e6;border-left:4px solid #c89a3a;padding:16px 20px;border-radius:4px;margin:18px 0">
        <p style="margin:0 0 6px;color:#666;font-size:13px;text-transform:uppercase;letter-spacing:1.5px">A quick reminder</p>
        <p style="margin:0;line-height:1.55">SOMATH Membership: start any week, cancel with 15 days' notice.</p>
      </div>
      <p style="line-height:1.6;font-size:16px;margin:18px 0 14px">Want to talk sooner? Call us at <a href="tel:+16466686151" style="color:#1f3d2e">(646) 668-6151</a> or just hit reply.</p>
      <p style="line-height:1.6;font-size:16px;margin:18px 0 0">Talk soon,<br/><strong>Vivianne &amp; the SOMATH team</strong><br/><span style="color:#666;font-size:14px">226 W 79th St · Upper West Side, NYC</span></p>
    </div>
  `;

  let internalResult = { ok: false, error: "email_not_configured" };
  let parentResult = { ok: false, error: "email_not_configured" };
  if (env.RESEND_API_KEY) {
    const notifyTo = env.NOTIFY_TO || "hello@schoolofmath.us";
    const [a, b] = await Promise.all([
      sendResendEmail(env, { to: notifyTo, subject: internalSubject, html: internalHtml, replyTo: parentEmail }),
      sendResendEmail(env, { to: parentEmail, subject: parentSubject, html: parentHtml, replyTo: notifyTo })
    ]);
    internalResult = a;
    parentResult = b;
  }

  console.log(JSON.stringify({ event: "membership_reservation", parentName, parentEmail, tier, grade, startWhen, internalOk: internalResult.ok, parentOk: parentResult.ok }));
  return jsonResponse({ ok: true, message: "Reservation received" });
}
__name(handleMembershipReservation, "handleMembershipReservation");

var EVAL_COURSES = {
  "little-newtons": "Little Newtons",
  "kid-einsteins": "Kid Einsteins",
  "young-fermats-prealgebra": "Pre-Algebra",
  "young-fermats-algebra-ignite": "Algebra 1",
  "tao-titans": "Tao Titans · Math Competition Prep",
  "young-fermats-geometry": "Geometry and Trigonometry",
  "young-fermats-algebra-ii": "Algebra 2",
  "shsat-prep": "SHSAT Prep",
  "sat-math": "SAT Math",
  "pre-calculus": "AP Pre-Calculus",
  "ap-calculus": "AP Calculus AB/BC",
  "ap-statistics": "AP Statistics"
};

var COURSE_CLASS_COUNT = {
  "tao-titans": 24,
  "little-newtons": 48,
  "kid-einsteins": 48,
  "young-fermats-prealgebra": 48,
  "young-fermats-algebra-ignite": 48,
  "regents-algebra-1": 24,
  "regents-geometry": 24,
  "young-fermats-geometry": 48,
  "young-fermats-algebra-ii": 24,
  "shsat-prep": 24,
  "sat-math": 24,
  "pre-calculus": 24,
  "ap-calculus": 24,
  "ap-statistics": 24
};

var COURSE_DESCRIPTIONS = {
  "tao-titans": "In-person AMC 8, AMC 10 and AMC 12 preparation for grades 6–12 on the Upper West Side. Build creative problem-solving in number theory, algebra, geometry, counting and probability, with practice matched to readiness. New class times are being scheduled; contact SOMATH for availability. $587/month plus $99 one-time registration.",
  "little-newtons": "Little Newtons is our foundational program for Grades 1\u20132 (ages 6\u20138). Over the year students build number sense, master addition and subtraction fluency, learn fractions on the number line, and get their first structured practice with word problems \u2014 and the course is designed as a springboard into multiplication and division, so students walk into Grade 3 already comfortable with the ideas their classmates are just meeting. All in a warm, small-group setting that keeps them engaged for a full 60 minutes.",
  "kid-einsteins": "Kid Einsteins is our Grades 3\u20134 program (ages 8\u201310). The arc covers multiplication mastery, long division, fractions and decimals, geometric reasoning with area and perimeter, and multi-step word problems \u2014 the core of upper-elementary math, delivered in a 90-minute weekly lesson with real problem-solving depth. It also opens the door to integers, ratios, and early algebraic thinking, so students walk into Grade 5 ready for Pre-Algebra instead of meeting these ideas cold.",
  "young-fermats-prealgebra": "Pre-Algebra is our Grades 5\u20136 track (ages 10\u201312) and the on-ramp to Algebra 1. Students work through integers on the number line, fraction and decimal fluency, ratios and proportion, percent and interest, coordinate geometry, statistics, and probability \u2014 covering the full grade-5 and grade-6 curriculum with real algebraic thinking woven in. The final stretch introduces variables, expressions, and linear equations, so students step into Algebra 1 already fluent with the language they'll be using every day.",
  "young-fermats-algebra-ignite": "Algebra 1 is a real Algebra 1 course for Grades 7\u20138 (ages 12\u201314). The syllabus covers linear equations and inequalities, systems, exponents, factoring, quadratics and functions in the first half, then goes deeper with function composition, sequences and series, rational functions, statistics, logs, and modeling \u2014 the same depth honors students see, at a small-group pace. It also lays the groundwork for Geometry proof-writing and the quadratic and function work that dominates Algebra 2, so students step into high school math with real momentum.",
  "regents-algebra-1": "Regents Algebra 1 Prep is a 24-meeting cohort for Grades 9\u201312 mapped directly to the NY State Regents Algebra 1 blueprint. The arc covers linear equations and inequalities, systems, exponents, polynomials, factoring, quadratics, exponential functions, sequences, and statistics \u2014 the full Common Core list, with three timed mock exams built into the final block so students walk into June exam day already knowing the pacing. New enrollment is closed. The curriculum remains available for reference.",
  "regents-geometry": "Discontinued course. Historical enrollment records are retained; new enrollment is closed.",
  "young-fermats-geometry": "Geometry and Trigonometry is a two-part arc for Grades 7\u20138 (ages 12\u201314). Part A covers plane geometry end-to-end \u2014 angle relationships, triangle congruence, Pythagorean theorem, similarity, coordinate geometry, area and volume, and two-column proof. Part B is a full Trigonometry track \u2014 the unit circle, graphs of sine, cosine and tangent, identities, laws of sines and cosines, vectors, and polar coordinates. Together the two parts prepare students for the trigonometric and analytic-geometry work that shows up throughout Algebra 2 and Pre-Calculus, so nothing comes as a surprise later.",
  "young-fermats-algebra-ii": "Algebra 2 is our honors-track high school course for Grades 9\u201311 (ages 14\u201317). The syllabus covers quadratics, polynomials, radicals, exponentials, logarithms, sequences, and complex functions \u2014 delivered with the depth needed for the Algebra 2 Regents and the SAT. It also builds the function-analysis and transformation fluency that Pre-Calculus and Calculus lean on constantly, so students arrive in those courses with the algebra already in place.",
  "shsat-prep": "SHSAT Prep is our Specialized High School Admissions math course for Grades 7\u20138. Students master the SHSAT question families, learn timing and scratch-paper strategy, and take full-length section drills every cycle \u2014 the practice pattern that actually moves scores. The algebra, geometry, and word-problem work also sets up the Algebra 1 and Geometry courses they'll meet in ninth grade, so the prep pays off well past test day.",
  "sat-math": "SAT Math is a full course covering all four College Board content areas \u2014 Heart of Algebra, Problem Solving & Data Analysis, Passport to Advanced Math, and Additional Topics \u2014 with focused practice on the calculator and no-calculator sections and regular timed drills. The advanced-math work also reinforces the function, exponent, and quadratic fluency that Pre-Calculus and AP Calculus depend on, so students leave the course sharper for what comes next, not just for the test.",
  "pre-calculus": "AP Pre-Calculus is a full-year course for Grades 10\u201312 that covers polynomial, rational, exponential, logarithmic, and trigonometric functions, plus sequences and series \u2014 the College Board syllabus, delivered with the depth needed to walk into AP Calculus prepared. It closes with a bridge into limits, rate-of-change, and function behavior at extremes, so the first weeks of Calculus feel like a natural continuation rather than a wall.",
  "ap-calculus": "AP Calculus AB/BC covers limits and continuity, derivatives, definite and indefinite integrals, and (for BC students) parametric, polar, and vector functions plus infinite series \u2014 aligned to your child's school syllabus and paired with free-response drills every cycle. The course also sets up the multivariable calculus, differential equations, and linear-algebra ideas students meet in first-year college math, so the transition into a STEM major starts on solid ground.",
  "ap-statistics": "AP Statistics covers the College Board's four core areas \u2014 exploring data, sampling and experimentation, probability and simulation, and statistical inference \u2014 with regular free-response drills so students walk into the May exam with real fluency. The inference and modeling work also carries directly into college-level statistics, data science, and any social-science or business course that leans on quantitative reasoning, so the skills keep paying off long after May."
};

var COURSE_SCHEDULES = {
  "tao-titans": [{d:"Friday",t:"4:00 – 6:00 PM",effectiveUntil:"2026-10-30"}],
  "little-newtons":                [{d:"Tuesday",t:"3:15 \u2013 4:15 PM"},{d:"Wednesday",t:"3:15 \u2013 4:15 PM"},{d:"Saturday",t:"10:00 \u2013 11:00 AM",effectiveFrom:"2026-11-28",previousTime:"11:30 AM \u2013 12:30 PM",effectiveUntil:"2026-12-19"},{d:"Saturday",t:"9:00 \u2013 10:00 AM",effectiveFrom:"2026-12-19"},{d:"Sunday",t:"10:00 \u2013 11:00 AM",effectiveUntil:"2026-12-19"},{d:"Sunday",t:"9:00 \u2013 10:00 AM",effectiveFrom:"2026-12-19"},{d:"Friday",t:"3:15 \u2013 4:15 PM",effectiveFrom:"2026-10-30",effectiveUntil:"2026-11-27"}],
  "kid-einsteins":                 [{d:"Monday",t:"3:30 \u2013 5:00 PM"},{d:"Thursday",t:"3:30 \u2013 5:00 PM"},{d:"Saturday",t:"11:00 AM \u2013 12:30 PM",effectiveFrom:"2026-11-28",previousTime:"10:00 \u2013 11:30 AM",effectiveUntil:"2026-12-19"},{d:"Saturday",t:"10:00 \u2013 11:30 AM",effectiveFrom:"2026-12-19"},{d:"Sunday",t:"11:00 AM \u2013 12:30 PM",effectiveUntil:"2026-12-19"},{d:"Sunday",t:"10:00 \u2013 11:30 AM",effectiveFrom:"2026-12-19"},{d:"Friday",t:"4:15 \u2013 5:45 PM",effectiveFrom:"2026-10-30",effectiveUntil:"2026-11-27"},{d:"Friday",t:"3:30 \u2013 5:00 PM",effectiveFrom:"2026-11-27"}],
  "young-fermats-prealgebra":      [{d:"Monday",t:"5:00 \u2013 7:00 PM"},{d:"Tuesday",t:"4:15 \u2013 6:15 PM"},{d:"Friday",t:"5:00 \u2013 7:00 PM",effectiveFrom:"2026-11-27"},{d:"Saturday",t:"1:00 \u2013 3:00 PM",effectiveUntil:"2026-12-19"},{d:"Saturday",t:"2:30 \u2013 4:30 PM",effectiveFrom:"2026-12-19"},{d:"Sunday",t:"3:00 \u2013 5:00 PM",effectiveUntil:"2026-12-19"},{d:"Sunday",t:"2:30 \u2013 4:30 PM",effectiveFrom:"2026-12-19"}],
  "young-fermats-algebra-ignite":  [{d:"Wednesday",t:"4:15 \u2013 6:15 PM"},{d:"Thursday",t:"5:00 \u2013 7:00 PM"},{d:"Saturday",t:"3:00 \u2013 5:00 PM",effectiveFrom:"2026-10-27",effectiveUntil:"2026-12-19"},{d:"Saturday",t:"12:30 \u2013 2:30 PM",effectiveFrom:"2026-12-19"},{d:"Sunday",t:"1:00 \u2013 3:00 PM",effectiveUntil:"2026-12-19"},{d:"Sunday",t:"12:30 \u2013 2:30 PM",effectiveFrom:"2026-12-19"}],

  "regents-geometry":              [],
  "young-fermats-geometry":        [{d:"Monday",t:"7:00 \u2013 9:00 PM"}],
  "young-fermats-algebra-ii":      [{d:"Tuesday",t:"6:15 \u2013 8:15 PM"}],
  "shsat-prep":                    [{d:"Saturday",t:"5:00 \u2013 7:00 PM",effectiveFrom:"2026-10-27",previousTime:"3:00 \u2013 5:00 PM",effectiveUntil:"2026-12-19"},{d:"Saturday",t:"4:30 \u2013 6:30 PM",effectiveFrom:"2026-12-19"}],
  "sat-math":                      [{d:"Sunday",t:"5:00 \u2013 7:00 PM",effectiveFrom:"2026-11-01",effectiveUntil:"2026-12-19"},{d:"Sunday",t:"4:30 \u2013 6:30 PM",effectiveFrom:"2026-12-19"}],
  "pre-calculus":                  [{d:"Friday",t:"5:45 \u2013 7:45 PM",effectiveFrom:"2026-10-30",previousTime:"6:00 \u2013 8:00 PM",effectiveUntil:"2026-11-27"},{d:"Friday",t:"7:00 \u2013 9:00 PM",effectiveFrom:"2026-11-27"}],
  "ap-calculus":                   [{d:"Thursday",t:"7:00 \u2013 9:00 PM"}],
  "ap-statistics":                 [{d:"Wednesday",t:"6:15 \u2013 8:15 PM"}]
};
function buildEvalEmail({ parentName, studentName, courseSlug, courseName, notes, senderName }) {
  const monthlyPrice = COURSE_MONTHLY_USD[courseSlug] || 489;
  const sessionMinutes = (PRE_ENROLL_COURSES[courseSlug] && PRE_ENROLL_COURSES[courseSlug].fallMins) || 120;
  const priceLine = `Monthly Membership \u2014 $${monthlyPrice}/month flat for our Core plan (1 class per week, ${sessionMinutes} min per class). Start any week.`;
  const parentGreet = parentName ? parentName : "there";
  const courseUrl = `https://www.schoolofmath.us/courses/${courseSlug}`;
  const subject = `${studentName} \u2014 your SOMATH evaluation results and recommended course`;
  const notesParagraph = notes ? notes : "";
  const schedule = (COURSE_SCHEDULES[courseSlug] || []).filter(function(slot) { return !slot.effectiveUntil; });
  const classCount = COURSE_CLASS_COUNT[courseSlug] || 24;
  const description = COURSE_DESCRIPTIONS[courseSlug] || "";

  const textLines = [
    `Hi ${parentGreet},`,
    "",
    `Thank you for bringing ${studentName} in for the free evaluation. It was a real pleasure spending time with them, and we now have a clear picture of where they are and what comes next.`,
    "",
    `Our recommendation: ${courseName}`,
    ""
  ];
  if (description) {
    textLines.push(description, "");
  }
  textLines.push(
    `Everything you need is on the course page \u2014 full description, class syllabus, and the enrollment form where you can pick your day of the week, pick ${studentName}'s start date, and reserve the spot:`,
    "",
    courseUrl,
    "",
    `Scroll to "Reserve your spot in ${courseName}" at the top of the course page \u2014 the whole thing takes about 2 minutes.`,
    ""
  );
  if (schedule.length) {
    textLines.push(
      `Days and times available for ${courseName}:`,
      ""
    );
    for (const s of schedule) {
      textLines.push(`  \u2022 ${s.d} \u2014 ${s.t}`);
    }
    textLines.push("", `Pick whichever slot works best for ${studentName} on the enrollment card.`, "");
  }
  if (notesParagraph) {
    textLines.push(notesParagraph, "");
  }
  textLines.push(
    "A quick summary of what to expect:",
    "",
    "\u2022 " + priceLine,
    "\u2022 $99 one-time registration charged today; monthly tuition begins one day before " + studentName + "'s first class.",
    "\u2022 Small cohorts (4\u20136 students), same instructor every week, same room.",
    "\u2022 In person at 226 W 79th St, 1st Floor, Upper West Side.",
    "\u2022 " + classCount + "-class rolling syllabus \u2014 " + studentName + " can join at any class and continue without losing the thread.",
    "\u2022 One free make-up per month.",
    "\u2022 Cancel anytime with 15 days' notice. No long-term contract.",
    "",
    "What to do next:",
    "",
    "1. Open the course page above.",
    "2. Scroll to the enrollment card, pick your day and start date, fill in your and " + studentName + "'s info.",
    "3. Click \"Reserve My Spot\" and complete the $99 registration checkout.",
    "4. We'll confirm " + studentName + "'s first class within 24 hours.",
    "",
    "If you'd rather talk it through first, just reply to this email or call us at (646) 668-6151.",
    "",
    `We're excited to have ${studentName} join us.`,
    "",
    "Warmly,",
    "",
    senderName,
    "School of Math | SOMATH",
    "226 W 79th St, 1st Floor, New York, NY 10024",
    "(646) 668-6151",
    "https://www.schoolofmath.us"
  );
  const text = textLines.join("\n");

  const e = escapeHtml;
  const linkStyle = "color:#1f3d2e;text-decoration:underline";
  const h = [
    `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.55;color:#1b1b1b;max-width:620px">`,
    `<p>Hi ${e(parentGreet)},</p>`,
    `<p>Thank you for bringing ${e(studentName)} in for the free evaluation. It was a real pleasure spending time with them, and we now have a clear picture of where they are and what comes next.</p>`,
    `<p><strong>Our recommendation:</strong> ${e(courseName)}</p>`
  ];
  if (description) {
    h.push(`<p>${e(description)}</p>`);
  }
  h.push(
    `<p>Everything you need is on the course page \u2014 full description, class syllabus, and the enrollment form where you can <strong>pick your day of the week, pick ${e(studentName)}'s start date, and reserve the spot</strong>:</p>`,
    `<p><a href="${courseUrl}" style="${linkStyle}"><strong>${courseUrl}</strong></a></p>`,
    `<p>Scroll to \u201CReserve your spot in ${e(courseName)}\u201D at the top of the course page \u2014 the whole thing takes about 2 minutes.</p>`
  );
  if (schedule.length) {
    h.push(`<p><strong>Days and times available for ${e(courseName)}:</strong></p>`);
    h.push(`<ul style="padding-left:20px;margin:0 0 12px">`);
    for (const s of schedule) {
      h.push(`<li>${e(s.d)} \u2014 ${e(s.t)}</li>`);
    }
    h.push(`</ul>`);
    h.push(`<p>Pick whichever slot works best for ${e(studentName)} on the enrollment card.</p>`);
  }
  if (notesParagraph) {
    h.push(`<p>${e(notesParagraph).replace(/\n/g, "<br>")}</p>`);
  }
  h.push(
    `<p><strong>A quick summary of what to expect:</strong></p>`,
    `<ul style="padding-left:20px">`,
    `<li><strong>Monthly Membership</strong> \u2014 $${monthlyPrice}/month flat for our Core plan (1 class per week, ${sessionMinutes} min per class). Start any week.</li>`,
    `<li><strong>$99 one-time registration</strong> charged today; monthly tuition begins one day before ${e(studentName)}'s first class.</li>`,
    `<li>Small cohorts (4\u20136 students), same instructor every week, same room.</li>`,
    `<li>In person at 226 W 79th St, 1st Floor, Upper West Side.</li>`,
    `<li>${classCount}-class rolling syllabus \u2014 ${e(studentName)} can join at any class and continue without losing the thread.</li>`,
    `<li>One free make-up per month.</li>`,
    `<li>Cancel anytime with 15 days' notice. No long-term contract.</li>`,
    `</ul>`,
    `<p><strong>What to do next:</strong></p>`,
    `<ol style="padding-left:20px">`,
    `<li>Open the course page above.</li>`,
    `<li>Scroll to the enrollment card, pick your day and start date, fill in your and ${e(studentName)}'s info.</li>`,
    `<li>Click \u201CReserve My Spot\u201D and complete the $99 registration checkout.</li>`,
    `<li>We'll confirm ${e(studentName)}'s first class within 24 hours.</li>`,
    `</ol>`,
    `<p>If you'd rather talk it through first, just reply to this email or call us at <a href="tel:+16466686151" style="${linkStyle}">(646) 668-6151</a>.</p>`,
    `<p>We're excited to have ${e(studentName)} join us.</p>`,
    `<p>Warmly,<br>${e(senderName)}<br>School of Math | SOMATH<br>226 W 79th St, 1st Floor, New York, NY 10024<br>(646) 668-6151<br><a href="https://www.schoolofmath.us" style="${linkStyle}">schoolofmath.us</a></p>`,
    `</div>`
  );
  const html = h.join("");
  return { subject, text, html };
}
__name(buildEvalEmail, "buildEvalEmail");

async function handleSendEvalEmail(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  const adminPw = request.headers.get("x-admin-password") || "";
  if (!env.ADMIN_PASSWORD || adminPw !== env.ADMIN_PASSWORD) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }
  let body;
  try { body = await request.json(); } catch (e) { return jsonResponse({ error: "invalid_body" }, 400); }
  const parentEmail = String(body.parent_email || "").trim().toLowerCase();
  const parentName = String(body.parent_name || "").trim().slice(0, 80);
  const studentName = String(body.student_name || "").trim().slice(0, 80);
  const courseSlug = String(body.course_slug || "").trim();
  const notes = String(body.notes || "").trim().slice(0, 2000);
  const senderName = String(body.sender_name || "Vivianne").trim().slice(0, 80) || "Vivianne";
  const testMode = !!body.test_mode;
  if (!isValidEmail(parentEmail)) return jsonResponse({ error: "invalid_parent_email" }, 400);
  if (!studentName) return jsonResponse({ error: "missing_student_name" }, 400);
  if (["regents-algebra-1", "regents-geometry"].includes(courseSlug)) return jsonResponse({ error: "course_not_available" }, 409);
  if (!EVAL_COURSES[courseSlug]) return jsonResponse({ error: "unknown_course" }, 400);
  const courseName = EVAL_COURSES[courseSlug];
  const email = buildEvalEmail({ parentName, studentName, courseSlug, courseName, notes, senderName });
  const deliveredTo = testMode ? "hello@schoolofmath.us" : parentEmail;
  const replyTo = "hello@schoolofmath.us";
  const url = new URL(request.url);
  if (url.searchParams.get("preview") === "1") {
    return jsonResponse({ ok: true, to: deliveredTo, subject: email.subject, text: email.text });
  }
  const subject = testMode ? `[TEST] ${email.subject}` : email.subject;
  const sendResult = await sendResendEmail(env, {
    to: deliveredTo,
    subject,
    html: email.html,
    replyTo
  }).catch((e) => ({ ok: false, error: "exception", detail: String(e) }));
  if (!sendResult.ok) {
    console.error("send-eval-email failed", JSON.stringify(sendResult));
    return jsonResponse({ error: "send_failed", detail: sendResult.error || "unknown" }, 502);
  }
  console.log(JSON.stringify({ event: "eval_email_sent", parentEmail: deliveredTo, studentName, courseSlug, testMode }));
  if (!testMode) {
    try {
      await kvPutEvalSent(env, {
        sentAt: new Date().toISOString(),
        parentEmail: deliveredTo,
        parentName: parentName,
        studentName: studentName,
        courseSlug: courseSlug,
        courseName: courseName,
        senderName: senderName,
        notes: notes
      });
    } catch (e) {
      console.error("eval-log kv put failed", String(e));
    }
  }
  return jsonResponse({ ok: true, delivered_to: deliveredTo, subject });
}
__name(handleSendEvalEmail, "handleSendEvalEmail");

// ---- Enrollment intent notification ----
var COURSE_TITLES = {
  "tao-titans": "Tao Titans · Math Competition Prep",
  "little-newtons": "Little Newtons",
  "kid-einsteins": "Kid Einsteins",
  "young-fermats-prealgebra": "Pre-Algebra",
  "young-fermats-algebra-ignite": "Algebra 1",
  "regents-algebra-1": "Regents Algebra 1 Prep",
  "regents-geometry": "Regents Geometry & Trigonometry Prep",
  "young-fermats-geometry": "Geometry and Trigonometry",
  "young-fermats-algebra-ii": "Algebra 2",
  "shsat-prep": "SHSAT Prep",
  "sat-math": "SAT Math",
  "pre-calculus": "AP Pre-Calculus",
  "ap-calculus": "AP Calculus AB/BC",
  "ap-statistics": "AP Statistics"
};

// Stripe LIVE recurring Price IDs (acct_1TheUMIWmENPPZJB) — created 2026-06-27.
// Each course slug maps to the monthly recurring Price the parent subscribes to.
// Bundled Checkout adds $99 enrollment as a one-time invoice item on top.
var COURSE_PRICES = {
  "tao-titans": "price_1UO0HsIWmENPPZJBEOTwwF2m",
  "little-newtons":                "price_1TufY0IWmENPPZJBW5f0ad2C", // LN $246/mo (new 2026-07-18; replaces old $369 price_1Tn2YLIWmENPPZJBgIFNu6pX)
  "kid-einsteins":                 "price_1TufY0IWmENPPZJBmWY0G833", // KE $367/mo (new 2026-07-18; replaces old $489 price_1Tn2YLIWmENPPZJBnwNpCKaY)
  "young-fermats-prealgebra":      "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo
  "young-fermats-algebra-ignite":  "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo
  "regents-algebra-1":             "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo (Regents Algebra 1 shares the Pre-Algebra price)
  "regents-geometry":              "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo (Regents Geometry & Trigonometry shares the Pre-Algebra price)
  "young-fermats-geometry":        "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo
  "young-fermats-algebra-ii":      "price_1Tn2YKIWmENPPZJBHAvRXGzp", // Pre-Algebra $489/mo (reuses same Pre-Algebra price)
  "shsat-prep":                    "price_1Tn2YLIWmENPPZJBkwL9CRip", // SHSAT $587/mo
  "sat-math":                      "price_1Tn2YLIWmENPPZJBHl5dbt30", // SAT $640/mo
  "pre-calculus":                  "price_1Tn2YMIWmENPPZJBwQKPTMim", // AP $800/mo
  "ap-calculus":                   "price_1Tn2YMIWmENPPZJBwQKPTMim", // AP $800/mo
  "ap-statistics":                 "price_1Tn2YMIWmENPPZJBwQKPTMim"  // AP $800/mo
};
var COURSE_MONTHLY_USD = {
  "tao-titans": 587,
  "little-newtons": 246,
  "kid-einsteins": 367,
  "young-fermats-prealgebra": 489, "young-fermats-algebra-ignite": 489, "regents-algebra-1": 489, "regents-geometry": 489, "young-fermats-geometry": 489, "young-fermats-algebra-ii": 489,
  "shsat-prep": 587, "sat-math": 640,
  "pre-calculus": 800, "ap-calculus": 800, "ap-statistics": 800
};
function escHtml(s) { return String(s || "").replace(/[&<>"']/g, function(c){return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c];}); }
function fmtLongDate(yyyyMmDd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) return yyyyMmDd;
  var parts = yyyyMmDd.split("-");
  var d = new Date(Date.UTC(parseInt(parts[0],10), parseInt(parts[1],10)-1, parseInt(parts[2],10)));
  return d.toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric", year:"numeric", timeZone:"UTC" });
}
// ---- Enrollment KV helpers ----
function randId(n) {
  var chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  var out = "";
  var arr = new Uint8Array(n);
  crypto.getRandomValues(arr);
  for (var i = 0; i < n; i++) out += chars[arr[i] % chars.length];
  return out;
}
function enrollKey(iso, id) { return "enroll:" + iso + ":" + id; }
function refKey(ref) { return "ref:" + ref; }
async function kvPutEnrollment(env, rec) {
  if (!env.ENROLLMENTS) return null;
  var iso = rec.createdAt || new Date().toISOString();
  var id  = rec.id || randId(8);
  rec.id = id;
  rec.createdAt = iso;
  var key = enrollKey(iso, id);
  await env.ENROLLMENTS.put(key, JSON.stringify(rec));
  if (rec.ref) {
    await env.ENROLLMENTS.put(refKey(rec.ref), key);
  }
  return { key: key, id: id };
}
async function kvGetByRef(env, ref) {
  if (!env.ENROLLMENTS || !ref) return null;
  var key = await env.ENROLLMENTS.get(refKey(ref));
  if (!key) return null;
  var raw = await env.ENROLLMENTS.get(key);
  if (!raw) return null;
  try { return { key: key, rec: JSON.parse(raw) }; } catch (e) { return null; }
}
async function kvUpdate(env, key, patch) {
  if (!env.ENROLLMENTS) return;
  var raw = await env.ENROLLMENTS.get(key);
  if (!raw) return;
  var rec;
  try { rec = JSON.parse(raw); } catch (e) { return; }
  for (var k in patch) { if (Object.prototype.hasOwnProperty.call(patch, k)) rec[k] = patch[k]; }
  rec.updatedAt = new Date().toISOString();
  await env.ENROLLMENTS.put(key, JSON.stringify(rec));
}

// Private membership invitations are held in KV, not in public source or URLs
// containing family information. Group enrollment remains unchanged.
function privateResponse(body, status = 200, type = "text/html; charset=utf-8") {
  return new Response(body, { status, headers: {
    "Content-Type": type, "Cache-Control": "no-store, private",
    "X-Robots-Tag": "noindex, nofollow, noarchive", "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; form-action 'self' https://checkout.stripe.com; base-uri 'none'; frame-ancestors 'none'"
  }});
}
async function privateStripe(env, path, params, idempotencyKey) {
  const headers = { Authorization: "Bearer " + env.STRIPE_SECRET_KEY };
  const init = { headers };
  if (params) {
    init.method = "POST";
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    headers["Idempotency-Key"] = idempotencyKey;
    init.body = params.toString();
  }
  const response = await fetch("https://api.stripe.com/v1/" + path, init);
  const result = await response.json();
  if (!response.ok) throw new Error("Stripe request failed (" + response.status + ")");
  return result;
}
function privateDate(ts) {
  return new Date(ts * 1000).toLocaleDateString("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" });
}
function privateEnrollmentHtml(rec, token, state = "open") {
  const completed = state === "complete";
  const expired = state === "expired";
  const title = completed ? "Registration complete" : expired ? "Please contact SOMATH" : "Your private tutoring membership";
  const schedule = escHtml(rec.schedule);
  const immediate = Math.floor(Date.now() / 1000) >= rec.firstChargeUnix;
  const markup = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>Private Tutoring Membership | SOMATH</title><link rel="icon" href="/assets/favicon-32.png"><link rel="stylesheet" href="/styles.css"><style>
  :root{--private-paper:#f8f5ee;--private-ink:#1f3d2e;--private-muted:#555c55;--private-card:#fff;--private-border:#1f3d2e22;--private-small:clamp(.875rem,.85rem + .15vw,1rem);--private-body:1rem;--private-title:clamp(1.75rem,1.4rem + 1vw,2.25rem)}
  *{box-sizing:border-box}body{margin:0;background:var(--private-paper);color:var(--private-ink);font-family:var(--font-body,Arial,sans-serif);font-size:var(--private-body);line-height:1.6}header,main,footer{max-width:720px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;gap:16px}header img{width:160px;height:auto}header a,footer a{color:inherit}main{padding-top:12px}article{background:var(--private-card);border:1px solid var(--private-border);padding:clamp(24px,5vw,40px);border-radius:12px}.eyebrow{text-transform:uppercase;letter-spacing:.12em;font-size:var(--private-small);margin:0 0 12px}h1{font-size:var(--private-title);line-height:1.15;margin:0 0 16px}p{margin:0 0 20px}.muted,dt,footer{color:var(--private-muted)}.price{font-size:var(--private-title);font-weight:700;margin:24px 0 4px}.price span{font-size:var(--private-body);font-weight:400}dl{margin:24px 0}dl>div{display:grid;grid-template-columns:1fr 1.5fr;gap:16px;padding:12px 0;border-bottom:1px solid var(--private-border)}dt,dd{margin:0}dd{font-weight:600}.notice{background:var(--private-paper);padding:16px;border-radius:6px;font-size:var(--private-small)}button{display:block;width:100%;min-height:48px;padding:14px 20px;border:0;border-radius:6px;background:#1f3d2e;color:white;font:inherit;font-weight:600;cursor:pointer}button:hover{background:#2c5640}a:focus-visible,button:focus-visible{outline:3px solid #aa7e22;outline-offset:4px}.security{margin:12px 0 0;font-size:var(--private-small);text-align:center}footer{font-size:var(--private-small);padding-top:8px}.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:white;padding:12px}nav a{display:inline-block;min-height:44px;padding:10px 0}
  body{padding:0}
  @media(max-width:460px){header,main,footer{padding:16px}dl>div{grid-template-columns:1fr;gap:2px}header img{width:140px}}
  @media(prefers-color-scheme:dark){:root{--private-paper:#17231c;--private-ink:#f2eee4;--private-muted:#c3cbbf;--private-card:#24332a;--private-border:#f2eee433}header img{background:#f8f5ee;border-radius:4px;padding:6px}button{background:#d9ba73;color:#17231c}button:hover{background:#e5cc98}}
  </style></head><body><a class="skip" href="#main">Skip to membership details</a><header><a href="/" aria-label="School of Math home"><img src="/assets/logo-full.svg" alt="SOMATH School of Math"></a><nav aria-label="Enrollment navigation"><a href="/contact">Contact us</a></nav></header><main id="main"><article><p class="eyebrow">School of Math · Private tutoring</p><h1>${title}</h1><p>${completed ? "Thank you. Your payment details have been registered with Stripe. No tuition payment was due at signup." : expired ? "This invitation’s billing date has passed. Please contact us for an updated enrollment link; no new charge has been created by opening this page." : "A dedicated membership for " + escHtml(rec.studentName) + ". Review the details below, then securely register your payment method with Stripe."}</p><div class="price">$500 <span>every four weeks</span></div><p class="muted">One private, 60-minute class each week.</p><dl><div><dt>Student</dt><dd>${escHtml(rec.studentName)}</dd></div><div><dt>Weekly classes</dt><dd>${schedule}<br>New York time</dd></div><div><dt>First class</dt><dd>${escHtml(fmtLongDate(rec.firstClassDate))}</dd></div><div><dt>First tuition charge</dt><dd>${privateDate(rec.firstChargeUnix)}</dd></div><div><dt>Next renewal</dt><dd>${privateDate(rec.firstChargeUnix + 28 * 86400)}</dd></div><div><dt>Enrollment fee</dt><dd>$0</dd></div><div><dt>Due at signup</dt><dd>$0</dd></div></dl><p class="notice">Your first $500 tuition payment is scheduled for the day before your first class. After that, your saved payment method will be charged $500 automatically every 28 days. There is no enrollment fee.</p>${!completed && !expired ? `<form method="post" action="/enrollment/private?token=${encodeURIComponent(token)}"><button type="submit">Continue to secure Stripe checkout</button><p class="security">Payment details stay with Stripe. No tuition charged today.</p></form>` : `<p><a href="/contact">Contact School of Math</a> with any questions about your membership.</p>`}</article></main><footer><p>School of Math New York · SOMATH<br>226 W 79th St, 1st Floor, New York, NY 10024<br><a href="tel:+16466686151">(646) 668-6151</a></p></footer></body></html>`;
  let rendered = markup.replace("Thank you. Your payment details have been registered with Stripe. No tuition payment was due at signup.", "Thank you. Your membership registration has been completed with Stripe. Please refer to your Stripe receipt for payment details.");
  if (immediate && !completed && !expired) {
    rendered = rendered
      .replace("<dt>Due at signup</dt><dd>$0</dd>", "<dt>Due at signup</dt><dd>$500</dd>")
      .replace("<dt>First tuition charge</dt><dd>" + privateDate(rec.firstChargeUnix) + "</dd>", "<dt>First tuition charge</dt><dd>At registration</dd>")
      .replace("<dt>Next renewal</dt><dd>" + privateDate(rec.firstChargeUnix + 28 * 86400) + "</dd>", "<dt>Next renewal</dt><dd>Four weeks after registration</dd>")
      .replace("Your first $500 tuition payment is scheduled for the day before your first class.", "Your first $500 tuition payment is due when you complete registration.")
      .replace("No tuition charged today.", "$500 due at checkout. No enrollment fee.");
  }
  return rendered;
}
async function handlePrivateEnrollmentAdmin(request, env) {
  if (request.method !== "POST") return privateResponse("Method not allowed", 405);
  if (!env.ADMIN_PASSWORD || request.headers.get("x-admin-password") !== env.ADMIN_PASSWORD) return privateResponse("Unauthorized", 401);
  if (!env.ENROLLMENTS || !env.STRIPE_SECRET_KEY) return privateResponse("Enrollment service unavailable", 503);
  let b;
  try { b = await request.json(); } catch (_) { return privateResponse("Invalid request", 400); }
  // This dedicated offer has immutable financial terms; the public endpoint
  // accepts no price, email, date or quantity overrides.
  if (b.priceId !== "price_1UGo93IWmENPPZJBuvH45qjn" ||
      b.firstClassDate !== "2026-09-23" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.parentEmail || "") ||
      !b.parentName || !b.studentName) return privateResponse("Invalid invitation details", 400);
  try {
    const price = await privateStripe(env, "prices/" + b.priceId);
    if (!price.livemode || !price.active || price.currency !== "usd" || price.unit_amount !== 50000 ||
        price.recurring?.interval !== "week" || price.recurring?.interval_count !== 4) return privateResponse("Unexpected membership price", 409);
    const dedupKey = "private-invite-family:" + b.parentEmail.toLowerCase() + ":" + b.firstClassDate;
    let token = await env.ENROLLMENTS.get(dedupKey);
    if (!token) {
      token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
      const rec = { priceId: b.priceId, parentEmail: b.parentEmail.toLowerCase(), parentName: String(b.parentName).slice(0,120),
        studentName: String(b.studentName).slice(0,120), firstClassDate: b.firstClassDate,
        firstChargeUnix: Date.parse("2026-09-22T08:00:00-04:00") / 1000,
        schedule: "Wednesdays, 6:15–7:15 p.m.", status: "invited", createdAt: new Date().toISOString() };
      await env.ENROLLMENTS.put("private-invite:" + token, JSON.stringify(rec));
      await env.ENROLLMENTS.put(dedupKey, token);
    }
    return privateResponse(JSON.stringify({ ok: true, url: "https://www.schoolofmath.us/enrollment/private?token=" + token }), 200, "application/json");
  } catch (_) { return privateResponse("Unable to create invitation. Please retry.", 502); }
}
async function handlePrivateEnrollment(request, env) {
  if (!["GET","POST"].includes(request.method)) return privateResponse("Method not allowed", 405);
  const url = new URL(request.url);
  const token = url.searchParams.get("token") || "";
  if (!/^[a-f0-9]{64}$/.test(token) || !env.ENROLLMENTS) return privateResponse("Invitation not found. Please contact SOMATH.", 404);
  const raw = await env.ENROLLMENTS.get("private-invite:" + token);
  if (!raw) return privateResponse("Invitation not found. Please contact SOMATH.", 404);
  const rec = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  const ref = "private-tutoring__Wednesday__" + rec.firstClassDate + "__" + token;
  let session = null;
  try {
    // Verify against Stripe rather than relying on eventually consistent KV.
    if (rec.sessionId) session = await privateStripe(env, "checkout/sessions/" + rec.sessionId);
    if (session?.status === "complete" || rec.status === "registered") return privateResponse(privateEnrollmentHtml(rec, token, "complete"));
    const chargeNow = now >= rec.firstChargeUnix;
    // This invitation is exclusively for the September 23, 2026 offer in
    // New York (EDT). Stop checkout 32 minutes before the first class.
    const firstClassUnix = Date.parse(rec.firstClassDate + "T18:15:00-04:00") / 1000;
    const registrationDeadline = chargeNow ? firstClassUnix : rec.firstChargeUnix;
    if (now >= registrationDeadline - 1900) return privateResponse(privateEnrollmentHtml(rec, token, "expired"), 410);
    if (request.method === "GET") return privateResponse(privateEnrollmentHtml(rec, token));
    // Referrer-Policy:no-referrer can serialize a same-origin form's Origin
    // as null. Fetch Metadata still identifies its true site relationship.
    const origin = request.headers.get("origin");
    const sameOriginForm = origin === "null" && request.headers.get("sec-fetch-site") === "same-origin";
    if (origin !== url.origin && !sameOriginForm) return privateResponse("Invalid origin", 403);
    if (session?.status === "open" && session.expires_at > now + 60) {
      return new Response(null, { status: 303, headers: { Location: session.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
    }
    const sp = new URLSearchParams();
    const back = "https://www.schoolofmath.us/enrollment/private?token=" + token;
    sp.set("mode", "subscription");
    sp.set("success_url", back + "&complete=1");
    sp.set("cancel_url", back);
    sp.set("customer_email", rec.parentEmail);
    sp.set("client_reference_id", ref);
    sp.set("payment_method_types[]", "card");
    sp.set("payment_method_collection", "always");
    sp.set("billing_address_collection", "required");
    sp.set("line_items[0][price]", rec.priceId);
    sp.set("line_items[0][quantity]", "1");
    sp.set("expires_at", String(Math.min(Math.floor(now / 3600) * 3600 + 23 * 3600, registrationDeadline - 60)));
    // Never slide the promised billing date forward. Checkout needs >=48h
    // for trial_end; a late registration uses an unbilled initial period.
    if (!chargeNow && rec.firstChargeUnix >= now + 48 * 3600 + 300) {
      sp.set("subscription_data[trial_end]", String(rec.firstChargeUnix));
      sp.set("subscription_data[trial_settings][end_behavior][missing_payment_method]", "cancel");
    } else if (!chargeNow) {
      sp.set("subscription_data[billing_cycle_anchor]", String(rec.firstChargeUnix));
      sp.set("subscription_data[proration_behavior]", "none");
    }
    sp.set("subscription_data[description]", "Ari private tutoring: $500 every 4 weeks; 60 minutes weekly, Wednesdays 6:15–7:15 p.m. New York time. First class September 23, 2026. " + (chargeNow ? "First charge at registration. " : "First charge September 22, 2026. ") + "No enrollment fee.");
    sp.set("custom_text[submit][message]", chargeNow
      ? "No enrollment fee. $500 due today, then $500 every 4 weeks. Weekly private tutoring starts September 23, Wednesdays 6:15–7:15 p.m. New York time."
      : "No enrollment fee and $0 due today. First charge: $500 on September 22, 2026, then $500 every 4 weeks. Weekly private tutoring starts September 23, Wednesdays 6:15–7:15 p.m. New York time.");
    const meta = { source: "private_membership_v1", flow: "private_membership_v1", course_slug: "private-tutoring",
      course_title: "Private Tutoring Membership", program: "Private Tutoring", student_name: rec.studentName,
      parent_name: rec.parentName, parent_email: rec.parentEmail, first_class_date: rec.firstClassDate,
      first_charge_date: chargeNow ? new Date(now * 1000).toLocaleDateString("en-CA", { timeZone: "America/New_York" }) : "2026-09-22", weekly_day: "Wednesday", weekday: "2", time: "18:15",
      duration_min: "60", timezone: "America/New_York", billing_interval: "week", billing_interval_count: "4",
      tuition_usd: "500", enrollment_fee_usd: "0", ref };
    for (const [k,v] of Object.entries(meta)) {
      sp.set("metadata[" + k + "]", v);
      sp.set("subscription_data[metadata][" + k + "]", v);
    }
    // Same token and predecessor always produce the same session on retries.
    // Persist parameters before Stripe so concurrent retries are identical.
    const generation = (rec.sessionId || "initial") + (chargeNow ? ":immediate-v2" : "");
    const pendingKey = "private-checkout-params:" + token + ":" + generation;
    let pending = await env.ENROLLMENTS.get(pendingKey);
    if (!pending) {
      // Hour-rounded expiry is stable across ordinary concurrent requests.
      pending = sp.toString();
      await env.ENROLLMENTS.put(pendingKey, pending);
    }
    session = await privateStripe(env, "checkout/sessions", new URLSearchParams(pending), "private-membership:" + token + ":" + generation);
    if (session.status === "complete") return privateResponse(privateEnrollmentHtml(rec, token, "complete"));
    if (session.status !== "open" || !String(session.url).startsWith("https://checkout.stripe.com/")) throw new Error("Unexpected checkout response");
    rec.sessionId = session.id;
    await env.ENROLLMENTS.put("private-invite:" + token, JSON.stringify(rec));
    const existing = await kvGetByRef(env, ref);
    if (!existing) await kvPutEnrollment(env, { status: "intent", ref, course: "private-tutoring",
      courseTitle: "Private Tutoring Membership", day: "Wednesday", startDate: rec.firstClassDate,
      parentName: rec.parentName, parentEmail: rec.parentEmail, studentName: rec.studentName,
      amountUsd: null, stripeSessionId: session.id, tuitionUsd: 500, billingInterval: "4 weeks", enrollmentFeeUsd: 0 });
    return new Response(null, { status: 303, headers: { Location: session.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (_) { return privateResponse("Secure checkout is temporarily unavailable. Please return to your invitation and try again, or call SOMATH at (646) 668-6151. No payment was taken by this page.", 502); }
}

async function handleEnrollIntent(request, env) {
  if (request.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);
  var body;
  try {
    var raw = await request.text();
    body = raw ? JSON.parse(raw) : {};
  } catch (e) {
    return jsonResponse({ error: "invalid_json" }, 400);
  }
  var course = String(body.course || "").slice(0, 80);
  var day    = String(body.day    || "").slice(0, 16);
  var date   = String(body.startDate || "").slice(0, 16);
  var parentName  = String(body.parentName  || "").slice(0, 120);
  var parentEmail = String(body.parentEmail || "").slice(0, 160);
  var studentName = String(body.studentName || "").slice(0, 120);
  var studentEmail = normalizeEmail(body.studentEmail);
  if(!validStudentEmail(studentEmail))return jsonResponse({error:"invalid_student_email",message:"Please enter a valid optional student email."},400);
  if (["regents-algebra-1", "regents-geometry"].includes(course)) return jsonResponse({ error: "course_not_available", message: "New enrollment for this discontinued course is closed. Please view the current schedule." }, 409);
  if (!course || !day || !date) return jsonResponse({ error: "missing_fields" }, 400);
  var title = COURSE_TITLES[course] || course;
  // A registration reference is family-specific, not shared by every child in a slot.
  var ref = course + "__" + day + "__" + date + "__" + randId(16);
  var selectedSchedule = (COURSE_SCHEDULES[course] || []).find(function(slot) { return slot.d === day && !slot.effectiveUntil; });
  if (!selectedSchedule) return jsonResponse({ error: "schedule_not_available", message: "This class is not offered on the selected day. Please refresh the course page and choose a current class option." }, 409);
  var classTime = selectedSchedule.t;

  // Compute billing start = startDate - 1 day (UTC math, then format)
  var billingFmt = "";
  var trialEndUnix = 0;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    var p = date.split("-");
    var d = new Date(Date.UTC(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10)));
    d.setUTCDate(d.getUTCDate() - 1);
    billingFmt = d.toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric", year:"numeric", timeZone:"UTC" });
    // Trial ends at noon UTC the day before first class (so first charge hits that morning ET)
    trialEndUnix = Math.floor(d.getTime() / 1000) + (12 * 60 * 60);
    // Stripe requires trial_end to be at least 48 hours in the future. If the parent
    // picked a start date less than 2 days out, push trial_end forward to the minimum
    // Stripe will accept. Small buffer (75 min) beyond 48h to survive clock drift.
    var minTrialEnd = Math.floor(Date.now() / 1000) + (48 * 60 * 60) + (75 * 60);
    if (trialEndUnix < minTrialEnd) {
      trialEndUnix = minTrialEnd;
    }
  }
  var startFmt = fmtLongDate(date);

  // ---- Build the BUNDLED Stripe Checkout Session ----
  // Subscription mode + $99 enrollment as a one-time invoice item + dynamic trial_end
  var checkoutUrl = "";
  var checkoutSessionId = "";
  if (env.STRIPE_SECRET_KEY && COURSE_PRICES[course] && trialEndUnix > 0) {
    var origin = new URL(request.url).origin;
    var successUrl = origin + "/enrollment/thank-you?session_id={CHECKOUT_SESSION_ID}";
    var cancelUrl  = origin + "/courses/" + course + ".html";
    var monthlyUsd = COURSE_MONTHLY_USD[course] || 0;

    var sp = new URLSearchParams();
    sp.append("mode", "subscription");
    sp.append("success_url", successUrl);
    sp.append("cancel_url", cancelUrl);
    if (parentEmail) sp.append("customer_email", parentEmail);
    sp.append("client_reference_id", ref);
    sp.append("payment_method_types[]", "card");
    sp.append("billing_address_collection", "required");
    sp.append("phone_number_collection[enabled]", "true");
    sp.append("allow_promotion_codes", "true");
    // Line item 0 — the recurring monthly tuition
    sp.append("line_items[0][price]", COURSE_PRICES[course]);
    sp.append("line_items[0][quantity]", "1");
    // Subscription trial — ends the day before first class
    sp.append("subscription_data[trial_end]", String(trialEndUnix));
    sp.append("subscription_data[trial_settings][end_behavior][missing_payment_method]", "cancel");
    sp.append("subscription_data[description]", title + " \u2014 monthly tuition");
    // Subscription metadata — powers the renewal automation
    sp.append("subscription_data[metadata][course_slug]", course);
    sp.append("subscription_data[metadata][course_title]", title);
    sp.append("subscription_data[metadata][weekly_day]", day);
    if (classTime) sp.append("subscription_data[metadata][class_time]", classTime);
    sp.append("subscription_data[metadata][schedule_timezone]", "America/New_York");
    sp.append("subscription_data[metadata][first_class_date]", date);
    sp.append("subscription_data[metadata][monthly_usd]", String(monthlyUsd));
    sp.append("subscription_data[metadata][source]", "bundled_checkout_v1");
    if (studentName) sp.append("subscription_data[metadata][student_name]", studentName);
    if (studentEmail) sp.append("subscription_data[metadata][student_email]", studentEmail);
    if (parentName)  sp.append("subscription_data[metadata][parent_name]", parentName);
    // Top-level Checkout Session metadata (mirrors above for webhook convenience)
    sp.append("metadata[course_slug]", course);
    sp.append("metadata[course_title]", title);
    sp.append("metadata[weekly_day]", day);
    if (classTime) sp.append("metadata[class_time]", classTime);
    sp.append("metadata[schedule_timezone]", "America/New_York");
    sp.append("metadata[first_class_date]", date);
    sp.append("metadata[ref]", ref);
    sp.append("metadata[flow]", "bundled_checkout_v1");
    if (studentName) sp.append("metadata[student_name]", studentName);
    if (studentEmail) sp.append("metadata[student_email]", studentEmail);
    if (parentName)  sp.append("metadata[parent_name]", parentName);
    // Add the one-time $99 enrollment invoice item on the FIRST invoice (today).
    // Stripe Checkout's `subscription_data` cannot accept add_invoice_items directly,
    // so we add it as a `line_items` entry with one-time price_data — Checkout will charge it today.
    sp.append("line_items[1][quantity]", "1");
    sp.append("line_items[1][price_data][currency]", "usd");
    sp.append("line_items[1][price_data][unit_amount]", "9900");
    sp.append("line_items[1][price_data][product_data][name]", "SOMATH enrollment fee");
    sp.append("line_items[1][price_data][product_data][description]", "One-time enrollment fee \u2014 secures your spot in " + title + ".");

    try {
      var resp = await fetch("https://api.stripe.com/v1/checkout/sessions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.STRIPE_SECRET_KEY,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: sp.toString()
      });
      var data = await resp.json();
      if (resp.ok) {
        checkoutUrl = data.url || "";
        checkoutSessionId = data.id || "";
      } else {
        console.error("Bundled Checkout creation failed", resp.status, JSON.stringify(data));
      }
    } catch (e) {
      console.error("Bundled Checkout exception", String(e));
    }
  }

  // Stash useful request context
  var ua = request.headers.get("user-agent") || "";
  var referer = request.headers.get("referer") || "";
  var ip = request.headers.get("cf-connecting-ip") || "";

  // Persist enrollment intent to KV
  try {
    var existing = await kvGetByRef(env, ref);
    if (existing) {
      // Update existing intent record (parent may have re-clicked Continue with updated info)
      await kvUpdate(env, existing.key, {
        parentName: parentName || existing.rec.parentName,
        parentEmail: parentEmail || existing.rec.parentEmail,
        studentName: studentName || existing.rec.studentName,
        studentEmail: studentEmail,
        stripeSessionId: checkoutSessionId || existing.rec.stripeSessionId || "",
        ip: ip, referer: referer, userAgent: ua
      });
    } else {
      await kvPutEnrollment(env, {
        status: "intent",
        ref: ref,
        course: course, courseTitle: title, day: day, startDate: date,
        parentName: parentName, parentEmail: parentEmail, studentName: studentName, studentEmail: studentEmail,
        amountUsd: null, stripeCustomerId: "", stripeSessionId: checkoutSessionId || "", paymentIntent: "",
        ip: ip, referer: referer, userAgent: ua
      });
    }
  } catch (e) {
    console.error("KV write (intent) failed:", String(e));
  }

  var who = (parentName || parentEmail || studentName) ? (parentName || parentEmail) : "someone";
  var subject = "Enrollment intent: " + (studentName || parentName || "parent") + " \u00b7 " + title + " \u00b7 " + day;
  var html =
    "<div style=\"font-family:Arial,Helvetica,sans-serif;color:#1f3d2e;max-width:560px;\">" +
      "<h2 style=\"color:#1f3d2e;margin:0 0 12px;\">New enrollment selection</h2>" +
      "<p style=\"margin:0 0 16px;color:#3a3a30;\"><strong>" + escHtml(who) + "</strong> just hit \u201cReserve My Spot.\u201d Stripe should send a $99 confirmation shortly with the matching client_reference_id.</p>" +
      "<table style=\"border-collapse:collapse;width:100%;font-size:15px;\">" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;width:170px;\">Parent / guardian</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(parentName || "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Parent email</td><td style=\"padding:8px 12px;\">" + (parentEmail ? "<a href=\"mailto:" + escHtml(parentEmail) + "\" style=\"color:#1f3d2e;\">" + escHtml(parentEmail) + "</a>" : "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Student</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(studentName || "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Course</td><td style=\"padding:8px 12px;\">" + escHtml(title) + " <span style=\"color:#6b6657;\">(" + escHtml(course) + ")</span></td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Weekly day</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(day) + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Start date (first class)</td><td style=\"padding:8px 12px;\">" + escHtml(startFmt) + " <span style=\"color:#6b6657;\">(" + escHtml(date) + ")</span></td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Monthly tuition begins</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(billingFmt) + " <span style=\"color:#6b6657;\">(one day before first class)</span></td></tr>" +
      "</table>" +
      "<p style=\"margin:18px 0 6px;font-size:13px;color:#6b6657;\"><em>Stripe client_reference_id = <code>" + escHtml(course) + "__" + escHtml(day) + "__" + escHtml(date) + "</code>. A second \u201cPayment confirmed\u201d email will arrive once the $99 clears.</em></p>" +
      "<p style=\"margin:0;font-size:11px;color:#9a9588;\">IP: " + escHtml(ip) + " \u00b7 Referer: " + escHtml(referer) + "</p>" +
    "</div>";

  // Fire-and-forget staff notification (don't block the redirect)
  sendResendEmail(env, {
    to: "hello@schoolofmath.us",
    subject: subject,
    html: html,
    replyTo: "hello@schoolofmath.us"
  }).catch(function(e){ console.error("enroll-intent email failed", String(e)); });

  if (!checkoutUrl) {
    // Stripe call failed or course not in catalog — surface a clear error so the frontend doesn't redirect to a broken link
    var errPayload = { ok: false, error: "checkout_unavailable" };
    if (!COURSE_PRICES[course])   errPayload.reason = "unknown_course";
    else if (!env.STRIPE_SECRET_KEY) errPayload.reason = "stripe_not_configured";
    else if (trialEndUnix <= 0)   errPayload.reason = "invalid_start_date";
    else                           errPayload.reason = "stripe_rejected";
    return jsonResponse(errPayload, 502);
  }
  return jsonResponse({ ok: true, checkout_url: checkoutUrl, session_id: checkoutSessionId });
}
__name(handleEnrollIntent, "handleEnrollIntent");

// ---- Order summary (read-only, called by /enrollment/thank-you) ----
// Public endpoint, but accepts only a cs_live_* / cs_test_* session_id. Returns a
// trimmed, non-sensitive summary of the just-completed Checkout Session so the
// thank-you page can render a personalized confirmation. Never exposes card
// details, full customer record, or anything beyond what the parent already saw
// on the Checkout page.
async function handleOrderSummary(request, env) {
  if (request.method !== "GET") return jsonResponse({ ok: false, error: "method_not_allowed" }, 405);
  var url = new URL(request.url);
  var sessionId = String(url.searchParams.get("session_id") || "").trim();
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) {
    return jsonResponse({ ok: false, error: "invalid_session_id" }, 400);
  }
  if (!env.STRIPE_SECRET_KEY) {
    return jsonResponse({ ok: false, error: "stripe_not_configured" }, 500);
  }
  try {
    var resp = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(sessionId) + "?expand[]=line_items&expand[]=subscription", {
      headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY }
    });
    var s = await resp.json();
    if (!resp.ok) {
      console.error("order-summary stripe fetch failed", resp.status, JSON.stringify(s));
      return jsonResponse({ ok: false, error: "stripe_error" }, 502);
    }
    var md = s.metadata || {};
    var subMd = (s.subscription && s.subscription.metadata) || {};
    // Compute first monthly charge date from trial_end on the subscription
    var firstChargeIso = "";
    var firstChargeUnix = 0;
    if (s.subscription && s.subscription.trial_end) {
      firstChargeUnix = s.subscription.trial_end;
      firstChargeIso = new Date(firstChargeUnix * 1000).toISOString();
    }
    var summary = {
      ok: true,
      session_id: s.id,
      payment_status: s.payment_status || "",
      amount_total_usd: (s.amount_total != null) ? s.amount_total / 100 : null,
      currency: s.currency || "usd",
      customer_email: (s.customer_details && s.customer_details.email) || s.customer_email || "",
      customer_name: (s.customer_details && s.customer_details.name) || "",
      course_slug: md.course_slug || subMd.course_slug || "",
      course_title: md.course_title || subMd.course_title || "",
      weekly_day: md.weekly_day || subMd.weekly_day || "",
      class_time: md.class_time || subMd.class_time || "",
      schedule_timezone: md.schedule_timezone || subMd.schedule_timezone || "",
      first_class_date: md.first_class_date || subMd.first_class_date || "",
      student_name: md.student_name || subMd.student_name || "",
      parent_name: md.parent_name || subMd.parent_name || "",
      monthly_usd: subMd.monthly_usd ? parseInt(subMd.monthly_usd, 10) : null,
      first_charge_iso: firstChargeIso,
      subscription_id: (s.subscription && s.subscription.id) || "",
      subscription_status: (s.subscription && s.subscription.status) || ""
    };
    var headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
    return new Response(JSON.stringify(summary), { status: 200, headers: headers });
  } catch (e) {
    console.error("order-summary exception", String(e));
    return jsonResponse({ ok: false, error: "order_summary_exception" }, 502);
  }
}
__name(handleOrderSummary, "handleOrderSummary");

// ---- Stripe webhook (verified payment confirmation) ----
function hexToBuf(hex) {
  var len = hex.length / 2;
  var u8 = new Uint8Array(len);
  for (var i = 0; i < len; i++) u8[i] = parseInt(hex.substr(i*2, 2), 16);
  return u8.buffer;
}
function bufToHex(buf) {
  var u8 = new Uint8Array(buf);
  var s = "";
  for (var i = 0; i < u8.length; i++) {
    var h = u8[i].toString(16);
    if (h.length < 2) h = "0" + h;
    s += h;
  }
  return s;
}
function timingSafeEqualHex(aHex, bHex) {
  if (aHex.length !== bHex.length) return false;
  var diff = 0;
  for (var i = 0; i < aHex.length; i++) diff |= aHex.charCodeAt(i) ^ bHex.charCodeAt(i);
  return diff === 0;
}
async function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  var parts = sigHeader.split(",");
  var ts = "";
  var sigs = [];
  for (var i = 0; i < parts.length; i++) {
    var kv = parts[i].split("=");
    if (kv[0] === "t") ts = kv[1];
    else if (kv[0] === "v1") sigs.push(kv[1]);
  }
  if (!ts || sigs.length === 0) return false;
  // Reject events older than 5 minutes
  var nowSec = Math.floor(Date.now()/1000);
  if (Math.abs(nowSec - parseInt(ts,10)) > 300) return false;
  var enc = new TextEncoder();
  var key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  var payload = ts + "." + rawBody;
  var mac = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  var computed = bufToHex(mac);
  for (var j = 0; j < sigs.length; j++) {
    if (timingSafeEqualHex(computed, sigs[j])) return true;
  }
  return false;
}
__name(verifyStripeSignature, "verifyStripeSignature");
function parseRef(ref) {
  // course__day__YYYY-MM-DD
  if (!ref) return { course: "", day: "", date: "" };
  var p = String(ref).split("__");
  return { course: p[0] || "", day: p[1] || "", date: p[2] || "" };
}
async function handleStripeWebhook(request, env) {
  if (request.method !== "POST") return new Response("method not allowed", { status: 405 });
  var raw = await request.text();
  var sig = request.headers.get("stripe-signature");
  var secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret) { console.error("STRIPE_WEBHOOK_SECRET missing"); return new Response("webhook not configured", { status: 500 }); }
  var ok = await verifyStripeSignature(raw, sig, secret);
  if (!ok) { console.error("Stripe webhook signature invalid"); return new Response("invalid signature", { status: 400 }); }
  var event;
  try { event = JSON.parse(raw); } catch (e) { return new Response("bad json", { status: 400 }); }
  if (event.type !== "checkout.session.completed") {
    return new Response("ignored", { status: 200 });
  }
  var s = event.data && event.data.object || {};
  if (s.metadata?.flow === "private_membership_v1") {
    // A zero-dollar checkout is registration, NOT a paid tuition cycle.
    const matched = s.client_reference_id ? await kvGetByRef(env, s.client_reference_id) : null;
    const patch = { status: "registered", registeredAt: new Date().toISOString(),
      stripeCustomerId: s.customer || "", stripeSessionId: s.id, subscriptionId: s.subscription || "",
      amountUsd: 0, parentEmail: s.customer_details?.email || s.customer_email || s.metadata.parent_email,
      parentName: s.metadata.parent_name, studentName: s.metadata.student_name, enrollmentFeeUsd: 0 };
    if (matched) await kvUpdate(env, matched.key, patch);
    else await kvPutEnrollment(env, { ...patch, ref: s.client_reference_id, course: "private-tutoring",
      courseTitle: "Private Tutoring Membership", day: "Wednesday", startDate: s.metadata.first_class_date,
      tuitionUsd: 500, billingInterval: "4 weeks" });
    const token = (s.client_reference_id || "").split("__")[3];
    if (/^[a-f0-9]{64}$/.test(token || "")) {
      const rawInvite = await env.ENROLLMENTS.get("private-invite:" + token);
      if (rawInvite) {
        const invite = JSON.parse(rawInvite);
        invite.status = "registered";
        invite.sessionId = s.id;
        invite.customerId = s.customer;
        await env.ENROLLMENTS.put("private-invite:" + token, JSON.stringify(invite));
      }
    }
    return new Response("ok", { status: 200 });
  }
  var refStr = s.client_reference_id || "";
  var ref = parseRef(refStr);
  var title = COURSE_TITLES[ref.course] || ref.course || "\u2014";
  var custDetails = s.customer_details || {};
  var name  = custDetails.name  || "";
  var email = custDetails.email || s.customer_email || "";
  var phone = custDetails.phone || "";
  var amount = (s.amount_total != null) ? ("$" + (s.amount_total/100).toFixed(2) + " " + String(s.currency || "usd").toUpperCase()) : "\u2014";
  var amountUsd = (s.amount_total != null) ? (s.amount_total/100) : null;
  var customerId = s.customer || "";
  var pi = s.payment_intent || "";
  var sessionId = s.id || "";

  // Persist paid record to KV (update existing intent if matched by ref, else insert)
  try {
    var paidPatch = {
      status: "paid",
      paidAt: new Date().toISOString(),
      parentName: name || "",
      parentEmail: email || "",
      parentPhone: phone || "",
      amountUsd: amountUsd,
      stripeCustomerId: customerId,
      stripeSessionId: sessionId,
      subscriptionId: s.subscription || "",
      paymentIntent: pi
    };
    var matched = refStr ? await kvGetByRef(env, refStr) : null;
    paidPatch.studentName=s.metadata?.student_name||matched?.rec?.studentName||"";
    paidPatch.studentEmail=normalizeEmail(s.metadata?.student_email||matched?.rec?.studentEmail||"");
    if (matched) {
      await kvUpdate(env, matched.key, paidPatch);
    } else {
      paidPatch.ref = refStr;
      paidPatch.course = ref.course; paidPatch.courseTitle = title;
      paidPatch.day = ref.day; paidPatch.startDate = ref.date;
      paidPatch.studentName = paidPatch.studentName || "";
      await kvPutEnrollment(env, paidPatch);
    }
    if(customerId&&paidPatch.studentName&&paidPatch.studentEmail)
      await saveStudentContact(env,{customerId,name:paidPatch.studentName,studentEmail:paidPatch.studentEmail,source:"enrollment",initializeOnly:true});
  } catch (e) {
    console.error("KV write (paid) failed:", String(e));
  }
  var startFmt = fmtLongDate(ref.date);
  var billingFmt = "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(ref.date)) {
    var p = ref.date.split("-");
    var d = new Date(Date.UTC(parseInt(p[0],10), parseInt(p[1],10)-1, parseInt(p[2],10)));
    d.setUTCDate(d.getUTCDate() - 1);
    billingFmt = d.toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric", year:"numeric", timeZone:"UTC" });
  }
  var dashLink = customerId ? ("https://dashboard.stripe.com/customers/" + customerId) : "";
  var subject = "\u2705 Payment confirmed: " + (name || email || "parent") + " \u00b7 " + title;
  var html =
    "<div style=\"font-family:Arial,Helvetica,sans-serif;color:#1f3d2e;max-width:580px;\">" +
      "<h2 style=\"color:#1f3d2e;margin:0 0 12px;\">\u2705 $99 enrollment payment confirmed</h2>" +
      "<p style=\"margin:0 0 16px;color:#3a3a30;\">Stripe just confirmed a successful $99 enrollment payment. Set up the monthly subscription on this customer when you confirm the start date.</p>" +
      "<table style=\"border-collapse:collapse;width:100%;font-size:15px;\">" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;width:170px;\">Parent name</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(name || "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Parent email</td><td style=\"padding:8px 12px;\">" + (email ? "<a href=\"mailto:" + escHtml(email) + "\" style=\"color:#1f3d2e;\">" + escHtml(email) + "</a>" : "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Parent phone</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + (phone ? "<a href=\"tel:" + escHtml(phone) + "\" style=\"color:#1f3d2e;\">" + escHtml(phone) + "</a>" : "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Amount paid</td><td style=\"padding:8px 12px;\">" + escHtml(amount) + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Course</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(title) + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Weekly day</td><td style=\"padding:8px 12px;\">" + escHtml(ref.day || "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;background:#f5f0e6;font-weight:700;\">Start date</td><td style=\"padding:8px 12px;background:#f5f0e6;\">" + escHtml(startFmt || "\u2014") + "</td></tr>" +
        "<tr><td style=\"padding:8px 12px;font-weight:700;\">Monthly tuition begins</td><td style=\"padding:8px 12px;\">" + escHtml(billingFmt || "\u2014") + " <span style=\"color:#6b6657;\">(one day before first class)</span></td></tr>" +
      "</table>" +
      (dashLink ? "<p style=\"margin:18px 0 0;\"><a href=\"" + escHtml(dashLink) + "\" style=\"background:#1f3d2e;color:#c89a3a;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;display:inline-block;\">Open customer in Stripe \u2192</a></p>" : "") +
      "<p style=\"margin:18px 0 6px;font-size:13px;color:#6b6657;\"><em>Customer ID: <code>" + escHtml(customerId) + "</code> \u00b7 PaymentIntent: <code>" + escHtml(pi) + "</code></em></p>" +
    "</div>";
  var result = await sendResendEmail(env, {
    to: "hello@schoolofmath.us",
    subject: subject,
    html: html,
    replyTo: email || "hello@schoolofmath.us"
  });
  if (!result.ok) console.error("webhook email send failed", result);
  return new Response("ok", { status: 200 });
}
__name(handleStripeWebhook, "handleStripeWebhook");

// ---- Enrollments list (admin) ----
function evalSentKey(iso, id) { return "evalsent:" + iso + ":" + id; }
async function kvPutEvalSent(env, rec) {
  if (!env.ENROLLMENTS) return null;
  var iso = rec.sentAt || new Date().toISOString();
  var id = rec.id || randId(8);
  rec.id = id;
  rec.sentAt = iso;
  var key = evalSentKey(iso, id);
  await env.ENROLLMENTS.put(key, JSON.stringify(rec));
  return { key: key, id: id };
}
__name(kvPutEvalSent, "kvPutEvalSent");
async function kvListEvalSents(env, limit) {
  if (!env.ENROLLMENTS) return [];
  var results = [];
  var cursor = undefined;
  var pageLimit = 1000;
  var hardCap = limit || 5000;
  while (results.length < hardCap) {
    var opts = { prefix: "evalsent:", limit: pageLimit };
    if (cursor) opts.cursor = cursor;
    var page = await env.ENROLLMENTS.list(opts);
    for (var i = 0; i < page.keys.length; i++) {
      var raw = await env.ENROLLMENTS.get(page.keys[i].name);
      if (!raw) continue;
      try { results.push(JSON.parse(raw)); } catch (e) {}
    }
    if (page.list_complete || !page.cursor) break;
    cursor = page.cursor;
  }
  results.sort(function(a, b) { return (b.sentAt || "").localeCompare(a.sentAt || ""); });
  return results;
}
__name(kvListEvalSents, "kvListEvalSents");
function evalSentsToCsv(rows) {
  var headers = ["Sent (ET)", "Parent Email", "Parent Name", "Student Name", "Course", "Course Slug", "Sender", "Notes"];
  var lines = [headers.map(csvEscape).join(",")];
  function fmtET(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      return d.toLocaleString("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    } catch (e) { return iso; }
  }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    lines.push([
      fmtET(r.sentAt),
      r.parentEmail || "",
      r.parentName || "",
      r.studentName || "",
      r.courseName || "",
      r.courseSlug || "",
      r.senderName || "",
      r.notes || ""
    ].map(csvEscape).join(","));
  }
  return lines.join("\n");
}
__name(evalSentsToCsv, "evalSentsToCsv");

async function handleEvalLogApi(request, env) {
  var url = new URL(request.url);
  var headerPw = request.headers.get("x-admin-password") || "";
  var queryPw = url.searchParams.get("pw") || "";
  var pw = headerPw || queryPw;
  if (!env.ADMIN_PASSWORD || pw !== env.ADMIN_PASSWORD) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }
  var rows = await kvListEvalSents(env, 5000);
  if (url.searchParams.get("format") === "csv") {
    var csv = evalSentsToCsv(rows);
    var stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="somath-eval-log-' + stamp + '.csv"',
        "X-Robots-Tag": "noindex,nofollow"
      }
    });
  }
  return new Response(JSON.stringify({ ok: true, count: rows.length, sends: rows }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex,nofollow"
    }
  });
}
__name(handleEvalLogApi, "handleEvalLogApi");

async function kvListEnrollments(env, limit) {
  if (!env.ENROLLMENTS) return [];
  var results = [];
  var cursor = undefined;
  var pageLimit = 1000;
  var hardCap = limit || 5000;
  while (results.length < hardCap) {
    var opts = { prefix: "enroll:", limit: pageLimit };
    if (cursor) opts.cursor = cursor;
    var page = await env.ENROLLMENTS.list(opts);
    for (var i = 0; i < page.keys.length; i++) {
      var raw = await env.ENROLLMENTS.get(page.keys[i].name);
      if (!raw) continue;
      try { results.push(JSON.parse(raw)); } catch (e) {}
    }
    if (page.list_complete || !page.cursor) break;
    cursor = page.cursor;
  }
  // Sort newest first
  results.sort(function(a,b){ return (b.createdAt||"").localeCompare(a.createdAt||""); });
  return results;
}
function csvEscape(v) {
  if (v == null) return "";
  var s = String(v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function enrollmentsToCsv(rows) {
  var headers = [
    "Created (ET)", "Status", "Course", "Day", "Start Date",
    "Parent Name", "Parent Email", "Parent Phone", "Student Name", "Student Email",
    "Amount USD", "Stripe Customer ID", "Stripe Session ID", "Payment Intent", "Paid At (ET)", "Ref"
  ];
  var lines = [headers.map(csvEscape).join(",")];
  function fmtET(iso) {
    if (!iso) return "";
    try {
      var d = new Date(iso);
      return d.toLocaleString("en-US", { timeZone: "America/New_York", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hour12:false });
    } catch (e) { return iso; }
  }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    lines.push([
      fmtET(r.createdAt),
      r.status || "",
      r.courseTitle || r.course || "",
      r.day || "",
      r.startDate || "",
      r.parentName || "",
      r.parentEmail || "",
      r.parentPhone || "",
      r.studentName || "",
      r.studentEmail || "",
      r.amountUsd != null ? r.amountUsd.toFixed(2) : "",
      r.stripeCustomerId || "",
      r.stripeSessionId || "",
      r.paymentIntent || "",
      fmtET(r.paidAt),
      r.ref || ""
    ].map(csvEscape).join(","));
  }
  return lines.join("\n");
}
async function handleEnrollmentsApi(request, env) {
  // Authentication: x-admin-password header OR ?pw= query (for download links)
  var url = new URL(request.url);
  var headerPw = request.headers.get("x-admin-password") || "";
  var queryPw  = url.searchParams.get("pw") || "";
  var pw = headerPw || queryPw;
  if (!env.ADMIN_PASSWORD || pw !== env.ADMIN_PASSWORD) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  // POST = manual insert (admin-only backfill)
  if (request.method === "POST") {
    var body;
    try { body = await request.json(); } catch (e) { return jsonResponse({ error: "bad_json" }, 400); }
    if (!body || typeof body !== "object") return jsonResponse({ error: "bad_body" }, 400);
    if (body.action === "recovery_lookup" || body.action === "recovery_restore") {
      return recoverEnrollment(body, env, { list: kvListEnrollments, put: kvPutEnrollment, update: kvUpdate, titles: COURSE_TITLES });
    }
    var now = new Date().toISOString();
    var status = body.status === "intent" ? "intent" : "paid";
    var rec = {
      id: body.id || randId(),
      createdAt: body.createdAt || now,
      updatedAt: now,
      status: status,
      ref: body.ref || "",
      course: body.course || "",
      courseTitle: body.courseTitle || "",
      day: body.day || "",
      startDate: body.startDate || "",
      parentName: body.parentName || "",
      parentEmail: body.parentEmail || "",
      parentPhone: body.parentPhone || "",
      studentName: body.studentName || "",
      studentEmail: normalizeEmail(body.studentEmail),
      amountUsd: body.amountUsd != null ? Number(body.amountUsd) : null,
      stripeCustomerId: body.stripeCustomerId || "",
      stripeSessionId: body.stripeSessionId || "",
      paymentIntent: body.paymentIntent || "",
      paidAt: body.paidAt || (status === "paid" ? now : ""),
      ip: "",
      referer: "admin-manual",
      userAgent: "admin-manual",
      notes: body.notes || ""
    };
    if(!validStudentEmail(rec.studentEmail))return jsonResponse({error:"invalid_student_email"},400);
    await kvPutEnrollment(env, rec);
    return jsonResponse({ ok: true, record: rec }, 200);
  }

  var rows = await kvListEnrollments(env, 5000);
  for(const record of rows){
    const contact=await readStudentContact(env,record.stripeCustomerId,record.studentName);
    if(contact)record.studentEmail=contact.studentEmail;
  }
  if (url.searchParams.get("format") === "csv") {
    var csv = enrollmentsToCsv(rows);
    var stamp = new Date().toISOString().slice(0,10);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="somath-enrollments-' + stamp + '.csv"',
        "X-Robots-Tag": "noindex,nofollow"
      }
    });
  }
  return new Response(JSON.stringify({ ok: true, count: rows.length, enrollments: rows, rows: rows }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex,nofollow"
    }
  });
}
__name(handleEnrollmentsApi, "handleEnrollmentsApi");

var worker_default = {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runHomework(env, {
      schedules: COURSE_SCHEDULES, titles: COURSE_TITLES, sendEmail: sendResendEmail
    }));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // ---------- Canonicalization (SEO) ----------
    // Rule 1: force HTTPS. Detect via CF-Visitor header (Cloudflare exposes
    // the original client protocol here; url.protocol is always https at the
    // worker layer). 301 permanent so Google collapses http/https duplicates.
    const cfVisitor = request.headers.get("cf-visitor") || "";
    if (cfVisitor.includes('"scheme":"http"')) {
      const httpsTarget = new URL(request.url);
      httpsTarget.protocol = "https:";
      httpsTarget.hostname = "www.schoolofmath.us";
      return Response.redirect(httpsTarget.toString(), 301);
    }
    // Rule 2: canonical host www.schoolofmath.us. 301 apex -> www.
    if (url.hostname === "schoolofmath.us") {
      const target = new URL(request.url);
      target.hostname = "www.schoolofmath.us";
      return Response.redirect(target.toString(), 301);
    }
    // Rule 3: strip trailing slash on file-backed pages. Cloudflare Pages default
    // is a 307 temporary redirect, which fragments Google's index between
    // /about and /about/. Force 301 permanent so the canonical is unambiguous.
    // Exception: keep the trailing slash on directory URLs served by index.html,
    // and skip admin/API paths entirely (they are served by env.ASSETS.fetch
    // and Cloudflare Pages does its own directory-index redirect, which would
    // loop against our 301 strip here).
    const DIR_INDEX_PATHS = new Set(["/courses/"]);
    if (
      url.pathname.length > 1 &&
      url.pathname.endsWith("/") &&
      !DIR_INDEX_PATHS.has(url.pathname) &&
      !url.pathname.startsWith("/_admin/") &&
      !url.pathname.startsWith("/api/")
    ) {
      const stripped = new URL(request.url);
      stripped.pathname = url.pathname.replace(/\/+$/, "") || "/";
      return Response.redirect(stripped.toString(), 301);
    }
    // Rule 4: /home is a duplicate of /. 301 to root.
    if (url.pathname === "/home") {
      const rootTarget = new URL(request.url);
      rootTarget.pathname = "/";
      return Response.redirect(rootTarget.toString(), 301);
    }
    // Consolidated course pages: little-newtons-a/b and kid-einsteins-a/b -> single course page (301).
    const CONSOLIDATED_COURSE_REDIRECTS = {
      "/courses/regents-geometry": "/courses",
      "/courses/little-newtons-a": "/courses/little-newtons",
      "/courses/little-newtons-b": "/courses/little-newtons",
      "/courses/kid-einsteins-a": "/courses/kid-einsteins",
      "/courses/kid-einsteins-b": "/courses/kid-einsteins"
    };
    if (CONSOLIDATED_COURSE_REDIRECTS[url.pathname]) {
      return Response.redirect(`https://www.schoolofmath.us${CONSOLIDATED_COURSE_REDIRECTS[url.pathname]}`, 301);
    }
    // Duplicate-post canonicalization (SEO): 6 old thin/duplicate posts 301 to the stronger canonical.
    const CONSOLIDATED_POST_REDIRECTS = {
      "/posts/math-tutoring-services-upper-west-side-nyc": "/posts/best-math-tutor-upper-west-side",
      "/posts/best-math-tutoring-upper-west-side": "/posts/best-math-tutor-upper-west-side",
      "/posts/shsat-prep-upper-west-side": "/posts/shsat-prep-upper-west-side-complete-2026-guide",
      "/posts/best-math-enrichment-upper-west-side-parents-guide": "/posts/best-math-enrichment-program-nyc",
      "/posts/best-math-enrichment-schools-in-ny-is-somath": "/posts/best-math-enrichment-program-nyc",
      "/posts/master-nyc-specialized-exams-proven-strategies-for-success": "/posts/master-the-nyc-specialized-exams-proven-success-strategies",
      // Replaced Little Newtons lessons, renamed without their old class numbers.
      "/posts/little-newtons-class-13-two-digit-addition-without-regrouping": "/posts/little-newtons-two-digit-addition-without-regrouping",
      "/posts/little-newtons-class-13-two-digit-addition-without-regrouping.html": "/posts/little-newtons-two-digit-addition-without-regrouping",
      "/posts/little-newtons-class-14-two-digit-subtraction-without-regrouping": "/posts/little-newtons-two-digit-subtraction-without-regrouping",
      "/posts/little-newtons-class-14-two-digit-subtraction-without-regrouping.html": "/posts/little-newtons-two-digit-subtraction-without-regrouping",
      "/posts/little-newtons-class-15-recognizing-shapes": "/posts/little-newtons-recognizing-shapes",
      "/posts/little-newtons-class-15-recognizing-shapes.html": "/posts/little-newtons-recognizing-shapes",
      "/posts/little-newtons-class-16-patterns-sorting-numbers-shapes": "/posts/little-newtons-patterns-sorting-numbers-shapes",
      "/posts/little-newtons-class-16-patterns-sorting-numbers-shapes.html": "/posts/little-newtons-patterns-sorting-numbers-shapes",
      "/posts/little-newtons-class-17-two-digit-addition-regrouping": "/posts/little-newtons-two-digit-addition-with-regrouping",
      "/posts/little-newtons-class-17-two-digit-addition-regrouping.html": "/posts/little-newtons-two-digit-addition-with-regrouping",
      "/posts/little-newtons-class-18-two-digit-subtraction-regrouping": "/posts/little-newtons-two-digit-subtraction-with-regrouping",
      "/posts/little-newtons-class-18-two-digit-subtraction-regrouping.html": "/posts/little-newtons-two-digit-subtraction-with-regrouping",
      "/posts/little-newtons-class-20-place-value-to-1000": "/posts/little-newtons-place-value-to-1000-hundreds-tens-ones",
      "/posts/little-newtons-class-20-place-value-to-1000.html": "/posts/little-newtons-place-value-to-1000-hundreds-tens-ones",
      "/posts/little-newtons-class-21-comparing-ordering-three-digit-numbers": "/posts/little-newtons-comparing-ordering-three-digit-numbers",
      "/posts/little-newtons-class-21-comparing-ordering-three-digit-numbers.html": "/posts/little-newtons-comparing-ordering-three-digit-numbers",
      "/posts/little-newtons-class-22-measurement-length-weight-capacity": "/posts/little-newtons-measurement-length-weight-capacity",
      "/posts/little-newtons-class-22-measurement-length-weight-capacity.html": "/posts/little-newtons-measurement-length-weight-capacity",
      "/posts/little-newtons-class-23-telling-time": "/posts/little-newtons-telling-time",
      "/posts/little-newtons-class-23-telling-time.html": "/posts/little-newtons-telling-time",
      "/posts/little-newtons-class-24-even-and-odd-numbers": "/posts/little-newtons-even-and-odd-numbers",
      "/posts/little-newtons-class-24-even-and-odd-numbers.html": "/posts/little-newtons-even-and-odd-numbers",
      "/posts/kid-einsteins-class-1-multiplication-facts-2-5-10": "/posts/kid-einsteins-multiplication-facts-2-5-10",
      "/posts/kid-einsteins-class-1-multiplication-facts-2-5-10.html": "/posts/kid-einsteins-multiplication-facts-2-5-10",
      "/posts/kid-einsteins-class-12-subtracting-fractions-like-denominators": "/posts/kid-einsteins-subtracting-fractions-like-denominators",
      "/posts/kid-einsteins-class-12-subtracting-fractions-like-denominators.html": "/posts/kid-einsteins-subtracting-fractions-like-denominators",
      "/posts/kid-einsteins-class-13-decimals-tenths-hundredths": "/posts/kid-einsteins-decimals-tenths-hundredths",
      "/posts/kid-einsteins-class-13-decimals-tenths-hundredths.html": "/posts/kid-einsteins-decimals-tenths-hundredths",
      "/posts/kid-einsteins-class-14-area-perimeter-word-problems": "/posts/kid-einsteins-area-perimeter-word-problems",
      "/posts/kid-einsteins-class-14-area-perimeter-word-problems.html": "/posts/kid-einsteins-area-perimeter-word-problems",
      "/posts/kid-einsteins-class-15-two-step-word-problems-four-operations": "/posts/kid-einsteins-two-step-word-problems-four-operations",
      "/posts/kid-einsteins-class-15-two-step-word-problems-four-operations.html": "/posts/kid-einsteins-two-step-word-problems-four-operations",
      "/posts/kid-einsteins-class-16-factors-multiples-divisibility-rules": "/posts/kid-einsteins-factors-multiples-divisibility-rules",
      "/posts/kid-einsteins-class-16-factors-multiples-divisibility-rules.html": "/posts/kid-einsteins-factors-multiples-divisibility-rules",
      "/posts/kid-einsteins-class-17-long-division-remainders": "/posts/kid-einsteins-long-division-remainders",
      "/posts/kid-einsteins-class-17-long-division-remainders.html": "/posts/kid-einsteins-long-division-remainders",
      "/posts/kid-einsteins-class-18-long-division-two-digit-divisors": "/posts/kid-einsteins-long-division-two-digit-divisors",
      "/posts/kid-einsteins-class-18-long-division-two-digit-divisors.html": "/posts/kid-einsteins-long-division-two-digit-divisors",
      "/posts/kid-einsteins-class-20-multiplying-fractions-whole-numbers-fractions": "/posts/kid-einsteins-multiplying-fractions-whole-numbers-fractions",
      "/posts/kid-einsteins-class-20-multiplying-fractions-whole-numbers-fractions.html": "/posts/kid-einsteins-multiplying-fractions-whole-numbers-fractions",
      "/posts/kid-einsteins-class-21-dividing-fractions-keep-change-flip": "/posts/kid-einsteins-dividing-fractions-keep-change-flip",
      "/posts/kid-einsteins-class-21-dividing-fractions-keep-change-flip.html": "/posts/kid-einsteins-dividing-fractions-keep-change-flip",
      "/posts/kid-einsteins-class-22-decimals-place-value-comparing-four-operations": "/posts/kid-einsteins-decimals-place-value-comparing-four-operations",
      "/posts/kid-einsteins-class-22-decimals-place-value-comparing-four-operations.html": "/posts/kid-einsteins-decimals-place-value-comparing-four-operations",
      "/posts/kid-einsteins-class-23-ratios-and-rates-unit-prices-and-recipes": "/posts/kid-einsteins-ratios-and-rates-unit-prices-and-recipes",
      "/posts/kid-einsteins-class-23-ratios-and-rates-unit-prices-and-recipes.html": "/posts/kid-einsteins-ratios-and-rates-unit-prices-and-recipes",
      "/posts/pre-algebra-class-2-multiplying-dividing-integers": "/posts/pre-algebra-class-3-multiplying-dividing-integers",
      "/posts/pre-algebra-class-2-multiplying-dividing-integers.html": "/posts/pre-algebra-class-3-multiplying-dividing-integers"
    };
    if (CONSOLIDATED_POST_REDIRECTS[url.pathname]) {
      return Response.redirect(`https://www.schoolofmath.us${CONSOLIDATED_POST_REDIRECTS[url.pathname]}`, 301);
    }
    // Serve our own robots.txt (bypass Cloudflare managed robots injection).
    // We WANT AI assistants (ChatGPT, Claude, Perplexity, Gemini) to read the
    // site so parents searching in those tools can find SOMATH. Only block
    // admin and API paths for everyone; scraper-only bots (Bytespider,
    // Amazonbot) stay fully blocked.
    if (url.pathname === "/robots.txt") {
      const robots = [
        "User-agent: *",
        "Disallow: /_admin/",
        "Disallow: /_secure/",
        "Disallow: /api/",
        "Allow: /",
        "",
        "User-agent: Amazonbot",
        "Disallow: /",
        "",
        "User-agent: Bytespider",
        "Disallow: /",
        "",
        "User-agent: CCBot",
        "Disallow: /",
        "",
        "Sitemap: https://www.schoolofmath.us/sitemap.xml",
        ""
      ].join("\n");
      return new Response(robots, {
        status: 200,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "public, max-age=3600",
          "x-robots-source": "worker"
        }
      });
    }

    // Serve llms.txt and llms-full.txt as text/plain (bypass the SPA fallback
    // that otherwise returns index.html for these). Files live at the repo
    // root so we fetch them via env.ASSETS.
    if (url.pathname === "/llms.txt" || url.pathname === "/llms-full.txt") {
      const assetResp = await env.ASSETS.fetch(new Request(url.origin + url.pathname));
      if (assetResp.ok) {
        const body = await assetResp.text();
        return new Response(body, {
          status: 200,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=3600",
            "x-llms-source": "worker"
          }
        });
      }
    }
    // Strip .html suffix with a 301 (SEO — Google's auto-strip 307 does not pass link equity as strongly).
    if (url.pathname.endsWith(".html") && !url.pathname.startsWith("/api/")) {
      const target = new URL(request.url);
      target.pathname = url.pathname.slice(0, -5); // remove '.html'
      if (target.pathname === "/index") target.pathname = "/";
      return Response.redirect(target.toString(), 301);
    }

    // A/B intent gate on /evaluation: cold organic-search first-touch visitors go
    // to /student-evaluation (the free 10-question quiz) first. Warm traffic
    // (Direct, Referral, internal navigation, returning cookied visitors) hits
    // the Calendly widget directly. Bypass with ?nogate=1 or if cookie is set.
    // Observed effect being remediated: /evaluation conversion collapsed from
    // 58.6% (Jun) to 13.3% (Jul) as Organic Search sessions grew +166%.
    if (url.pathname === "/evaluation" && request.method === "GET") {
      const bypass = url.searchParams.get("nogate") === "1" || url.searchParams.has("utm_source");
      const cookieHeader = request.headers.get("Cookie") || "";
      const alreadyGated = cookieHeader.includes("somath_intent=");
      const referer = request.headers.get("Referer") || "";
      let refHost = "";
      try { refHost = referer ? new URL(referer).hostname.toLowerCase() : ""; } catch (_) { refHost = ""; }
      const sameSite = refHost.endsWith("schoolofmath.us");
      const isSearchEngine = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|brave|kagi|startpage)\./.test(refHost);
      const shouldGate = !bypass && !alreadyGated && !sameSite && isSearchEngine;
      if (shouldGate) {
        const target = new URL("https://www.schoolofmath.us/student-evaluation");
        target.searchParams.set("src", "eval_gate");
        target.searchParams.set("from", refHost);
        // Set a 30-day cookie so a returning visitor who typed the URL or came
        // back via search does not get bounced twice.
        return new Response(null, {
          status: 302,
          headers: {
            "Location": target.toString(),
            "Set-Cookie": "somath_intent=gated; Path=/; Max-Age=2592000; SameSite=Lax; Secure",
            "Cache-Control": "no-store",
            "X-Intent-Gate": "organic-search"
          }
        });
      }
      // Non-gated hit — still set the cookie so we don't re-evaluate on every request.
      if (!alreadyGated) {
        const assetResp = await env.ASSETS.fetch(request);
        const headers = new Headers(assetResp.headers);
        headers.append("Set-Cookie", "somath_intent=direct; Path=/; Max-Age=2592000; SameSite=Lax; Secure");
        headers.set("X-Intent-Gate", "pass");
        return new Response(assetResp.body, { status: assetResp.status, statusText: assetResp.statusText, headers });
      }
    }
    if (url.pathname === "/check-in") {
      const page = await env.ASSETS.fetch(request);
      const headers = new Headers(page.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      headers.set("X-Frame-Options", "DENY");
      return new Response(page.body, {status:page.status,headers});
    }
    if (url.pathname === "/api/checkin") return handleCheckin(request, env, {
      schedules: COURSE_SCHEDULES, titles: COURSE_TITLES, listEnrollments: kvListEnrollments,
      signToken, verifyToken, sendEmail: sendResendEmail
    });
    if (url.pathname === "/api/request-pdf") return handleRequestPdf(request, env);
    if (url.pathname === "/api/verify-pdf") return handleVerifyPdf(request, env);
    if (url.pathname === "/api/download-pdf") return handleDownloadPdf(request, env);
    if (url.pathname === "/api/student-evaluation") return handleStudentEvaluation(request, env);
    if (url.pathname === "/api/evaluation-check") return handleEvaluationCheck(request, env);
    if (url.pathname === "/api/evaluation-block") return handleEvaluationBlockAdmin(request, env);
    if (url.pathname === "/api/pre-enroll") return handlePreEnroll(request, env);
    if (url.pathname === "/api/membership-reservation") return handleMembershipReservation(request, env);
    if (url.pathname === "/api/staff-email-test") return handleEmailTest(request, env);
    if (url.pathname === "/api/staff-thanksgiving-test") return thanksgivingTest(request, env);
    if (url.pathname === "/api/staff-thanksgiving-mailing") return thanksgivingMailing(request,env);
    if (url.pathname === "/api/staff-homework-test") return handleHomeworkTest(request, env, {sendEmail:sendResendEmail});
    if (url.pathname === "/api/mailing-list") return handleMailingList(request, env);
    if (url.pathname === "/api/parent-guide-campaign") return handleParentGuideCampaign(request, env);
    if (url.pathname === "/api/journal-campaign-2026-11-04") return handleJournalCampaign20261104(request, env);
    if (url.pathname === "/api/journal-campaign-2026-11-11") return handleJournalCampaign20261111(request, env);
    if (url.pathname === "/api/send-eval-email") return handleSendEvalEmail(request, env);
    if (url.pathname === "/api/enroll-intent") return handleEnrollIntent(request, env);
    if (url.pathname === "/api/private-enrollment-links") return handlePrivateEnrollmentAdmin(request, env);
    if (url.pathname === "/enrollment/private") return handlePrivateEnrollment(request, env);
    if (url.pathname === "/api/order-summary") return handleOrderSummary(request, env);
    if (url.pathname === "/api/stripe-webhook") return handleStripeWebhook(request, env);
    if (url.pathname === "/api/enrollments") return handleEnrollmentsApi(request, env);
    if (url.pathname === "/api/eval-log") return handleEvalLogApi(request, env);
    if (url.pathname.startsWith("/_admin/")) {
      const adminResp = await env.ASSETS.fetch(request);
      const headers = new Headers(adminResp.headers);
      headers.set("X-Robots-Tag", "noindex,nofollow,noarchive");
      headers.set("Cache-Control", "no-store");
      return new Response(adminResp.body, { status: adminResp.status, statusText: adminResp.statusText, headers });
    }
    const SCHEDULE_REDIRECTS = {
      "/summer-schedule": "/schedule",
      "/august-schedule": "/schedule",
      "/fall-schedule": "/schedule",
      "/weekends-schedule": "/schedule"
    };
    if (SCHEDULE_REDIRECTS[url.pathname]) {
      return Response.redirect(`https://www.schoolofmath.us${SCHEDULE_REDIRECTS[url.pathname]}`, 301);
    }
    // Duplicate blog post slugs -> clean canonical slug (SEO consolidation)
    const POST_REDIRECTS = {
      "/posts/mastering-advanced-quantitative-concepts-a-strategic-guide-1": "/posts/mastering-advanced-quantitative-concepts-a-strategic-guide",
      "/posts/why-mathematical-thinking-matters-for-your-child-s-future-1": "/posts/why-mathematical-thinking-matters-for-your-child-s-future",
      "/posts/why-mathematical-thinking-matters-for-your-childs-future": "/posts/why-mathematical-thinking-matters-for-your-child-s-future",
      "/posts/ap-calc-ab-or-bc-which-should-my-child-take": "/posts/ap-calculus-ab-vs-bc-which-should-my-child-take",
      "/posts/shsat-explained-nyc": "/posts/shsat-prep-nyc-expert-guide-2026",
      "/posts/shsat-prep-when-to-start": "/posts/shsat-prep-timeline-upper-west-side",
      "/posts/precalc-diagnostic-stewart-problems-1-10-uws": "/posts/precalc-diagnostic-expand-and-simplify-stewart-problem-3"
    };
    if (POST_REDIRECTS[url.pathname]) {
      return Response.redirect(`https://www.schoolofmath.us${POST_REDIRECTS[url.pathname]}`, 301);
    }
    // Legacy Wix /service-page/* URLs -> current course pages (or /courses fallback)
    if (url.pathname.startsWith("/service-page/")) {
      const slug = url.pathname.slice("/service-page/".length).toLowerCase();
      const SERVICE_PAGE_MAP = {
        "young-fermats-algebra-i-a-13-y-o-1": "/courses/young-fermats-algebra-ignite",
        "young-fermats-algebra-i-a-13-y-o": "/courses/young-fermats-algebra-ignite",
        "young-fermats-algebra-i": "/courses/young-fermats-algebra-ignite",
        "young-fermats-algebra-ii": "/courses/young-fermats-algebra-ii",
        "young-fermats-geometry": "/courses/young-fermats-geometry",
        "young-fermats-prealgebra": "/courses/young-fermats-prealgebra",
        "kid-einsteins-a": "/courses/kid-einsteins",
        "kid-einsteins-b": "/courses/kid-einsteins",
        "kid-einsteins": "/courses/kid-einsteins",
        "little-newtons-a": "/courses/little-newtons",
        "little-newtons-b": "/courses/little-newtons",
        "little-newtons": "/courses/little-newtons",
        "shsat-prep": "/courses/shsat-prep",
        "sat-math": "/courses/sat-math",
        "ap-calculus": "/courses/ap-calculus",
        "ap-statistics": "/courses/ap-statistics",
        "pre-calculus": "/courses/pre-calculus"
      };
      // Exact match first; fall back to fuzzy prefix match (Wix appends age/suffixes like -11-13-y-o-1)
      let target = SERVICE_PAGE_MAP[slug];
      if (!target) {
        const keysByLen = Object.keys(SERVICE_PAGE_MAP).sort((a, b) => b.length - a.length);
        for (const key of keysByLen) {
          if (slug.startsWith(key + "-") || slug === key) {
            target = SERVICE_PAGE_MAP[key];
            break;
          }
        }
      }
      if (!target) target = "/courses";
      return Response.redirect(`https://www.schoolofmath.us${target}`, 301);
    }
    if (url.pathname.startsWith("/_secure/")) {
      return new Response("Not found", { status: 404 });
    }
    // Legacy article slug (reported as 404 in Search Console) -> replacement article
    if (url.pathname === "/posts/math-enrichment-vs-tutoring-which-does-your-child-actually-need") {
      return Response.redirect("https://www.schoolofmath.us/posts/enrichment-vs-tutoring-nyc-uws", 301);
    }
    const REMOVED_POSTS = /* @__PURE__ */ new Set([]);
    if (REMOVED_POSTS.has(url.pathname)) {
      return new Response(
        `<!doctype html><html><head><meta charset="utf-8"><title>Post removed | School of Math</title><meta name="robots" content="noindex"></head><body style="font-family:system-ui;max-width:560px;margin:80px auto;padding:0 20px;color:#0a3a5f"><h1>This post has been removed.</h1><p>The article you're looking for is no longer available. Visit our <a href="/blog" style="color:#d4a548">blog index</a> or our <a href="/" style="color:#d4a548">home page</a>.</p></body></html>`,
        { status: 410, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
    const assetResp = await env.ASSETS.fetch(request);
    // Safari probes the MP4 with bytes=0-1. Workers Assets may return a full 200.
    if (url.pathname === "/assets/hero.mp4" && assetResp.status === 200 &&
        assetResp.headers.get("Content-Type")?.startsWith("video/mp4")) {
      const headers = new Headers(assetResp.headers);
      headers.set("Accept-Ranges", "bytes");
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      let size = Number(headers.get("Content-Length"));
      const range = /^bytes=(\d*)-(\d*)$/i.exec(request.headers.get("Range") || "");
      const validator = request.headers.get("If-Range");
      if (request.method === "GET" && range && (range[1] || range[2]) &&
          (!validator || validator === headers.get("ETag") || validator === headers.get("Last-Modified"))) {
        // The assets binding can omit Content-Length even when the final edge response has it.
        const full = size > 0 ? null : await assetResp.arrayBuffer();
        if (full) size = full.byteLength;
        const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
        if (start > end) {
          if (!full) await assetResp.body.cancel();
          headers.delete("Content-Length");
          headers.set("Content-Range", "bytes */" + size);
          return new Response(null, { status: 416, headers });
        }
        headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
        headers.set("Content-Length", String(end - start + 1));
        if (full) return new Response(new Uint8Array(full, start, end - start + 1), { status: 206, headers });
        if (start === 0 && end === size - 1) {
          return new Response(assetResp.body, { status: 206, headers });
        }
        // Stop reading as soon as the requested bytes are available.
        const bytes = new Uint8Array(end - start + 1);
        const reader = assetResp.body.getReader();
        let offset = 0;
        while (offset <= end) {
          const { value, done } = await reader.read();
          if (done) throw new Error("Truncated hero video");
          if (offset + value.length > start) {
            bytes.set(value.subarray(Math.max(0, start - offset), end + 1 - offset),
                      Math.max(0, offset - start));
          }
          offset += value.length;
        }
        await reader.cancel();
        return new Response(bytes, { status: 206, headers });
      }
      return new Response(assetResp.body, { headers });
    }
    // Long-cache truly immutable static assets — images, fonts, video
    // NOTE: root .js and .css files (partials.js, styles.css, etc.) are NOT immutable
    // because they hold site-wide content like the announcement banner. Give them
    // a short cache with must-revalidate so edits ship within minutes.
    const IMMUTABLE_RE = /\.(jpg|jpeg|png|webp|svg|woff2|woff|mp4|ico|gif|avif|ttf|otf)$/i;
    const SHORT_CACHE_RE = /\.(css|js)$/i;
    if (IMMUTABLE_RE.test(url.pathname)) {
      const headers = new Headers(assetResp.headers);
      headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(assetResp.body, { status: assetResp.status, statusText: assetResp.statusText, headers });
    }
    if (SHORT_CACHE_RE.test(url.pathname)) {
      const headers = new Headers(assetResp.headers);
      headers.set("Cache-Control", "public, max-age=300, must-revalidate");
      return new Response(assetResp.body, { status: assetResp.status, statusText: assetResp.statusText, headers });
    }
    return assetResp;
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=_worker.js.map
