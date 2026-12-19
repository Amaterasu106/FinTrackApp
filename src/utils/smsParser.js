import { API_BASE, ledgerApi } from '../services/ledgerApi.js';

function buildFallbackSmsRef(amount, type, text, receivedAt, smsId) {
  if (smsId) return `sms_${smsId}`;
  const raw = `${amount}_${type}_${text.slice(0, 48)}_${receivedAt}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return `ref_${Math.abs(hash).toString(36)}`;
}

export function parseTransactionSms(input, receivedAt = Date.now(), smsId = "") {
  let body = input;
  let ts = receivedAt;
  let id = smsId;

  if (input && typeof input === "object") {
    body = input.body ?? input.text ?? input.message ?? "";
    ts = input.date ?? input.timestamp ?? input.receivedAt ?? receivedAt;
    id = input.id ?? input._id ?? input.smsId ?? smsId;
  }

  if (!body || typeof body !== "string") return null;
  const text = body.trim();
  if (!text) return null;

  // Match Indian bank / UPI amounts: Rs. 500, INR 1,250.50, ₹300, or SBI "debited by 350.0"
  const currencyAmountMatch = text.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const verbAmountMatch = !currencyAmountMatch
    ? text.match(/\b(?:debited|credited|paid|received|sent)\s+(?:by|with|for)\s+([0-9,]+(?:\.[0-9]{1,2})?)/i)
    : null;
  const amountMatch = currencyAmountMatch || verbAmountMatch;
  if (!amountMatch) return null;

  const amount = Number(amountMatch[1].replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const isCredit = /\b(credited|received|deposited|refund|cashback)\b/i.test(text);
  const isDebit = /\b(debited|spent|paid|sent|withdrawn|purchase|transferred)\b/i.test(text);
  if (!isCredit && !isDebit) return null;

  const type = isCredit && !isDebit ? "income" : "expense";

  // Extract UTR / UPI reference if present for deduplication (supports Ref No, Refno, UTR, Txn ID)
  const utrMatch = text.match(
    /(?:utr|upi\s*ref|ref(?:erence)?|txn)(?:\s*(?:no\.?|id|#))?[:\s#-]*([a-z0-9]{6,22})/i
  );
  const utr = utrMatch ? utrMatch[1] : "";

  // Extract merchant / VPA / payee
  const merchantMatch = text.match(
    /(?:to|at|towards|vpa|from)\s+([a-z0-9@._ -]{2,35}?)(?=\s+(?:on|via|ref(?:no)?|for|upi)\b|[,;]|\.(?:\s|$)|$)/i
  );
  const title = merchantMatch
    ? merchantMatch[1].trim()
    : type === "income"
      ? "Bank / UPI Credit"
      : "Bank / UPI Debit";

  const parsedDate = new Date(ts);
  const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const smsRef = utr
    ? `utr_${utr}`
    : buildFallbackSmsRef(amount, type, text, safeDate.getTime(), id);

  return {
    amount,
    type,
    title,
    reason: title,
    category: "UPI / Bank",
    note: text.slice(0, 180),
    date: safeDate.toISOString(),
    source: "sms",
    smsRef,
  };
}

// Alias kept for compatibility with callers importing parseBankSms
export const parseBankSms = parseTransactionSms;

export function parseSmsBatch(messages = []) {
  if (!Array.isArray(messages)) return [];
  return messages
    .map((msg, idx) => {
      if (typeof msg === "string") {
        return parseTransactionSms(msg, Date.now(), String(idx));
      }
      const body = msg?.body ?? msg?.text ?? msg?.message ?? "";
      const ts = msg?.date ?? msg?.timestamp ?? msg?.receivedAt ?? Date.now();
      const id = msg?.id ?? msg?._id ?? msg?.smsId ?? String(idx);
      return parseTransactionSms(body, ts, id);
    })
    .filter(Boolean);
}

export async function syncParsedSmsItems(token, items) {
  if (!token) {
    return ledgerApi.syncSmsTransactions(items);
  }
  const res = await fetch(`${API_BASE}/transactions/sms-sync`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ items }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `SMS sync failed (${res.status})`);
  }
  return data;
}