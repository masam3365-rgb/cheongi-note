/**
 * 관리자 계좌이체 설정 — orders/reviews와 같은 jsonBlobStore 영구 저장소.
 * Vercel 운영은 dalbit-store Blob(settings.json)만 사용하고 /tmp·소스코드에는 두지 않는다.
 */
import {
  loadJsonDocument,
  mutateJsonDocument,
  persistenceHint,
  sanitizePersistMeta,
  sanitizePersistenceHint,
} from "./jsonBlobStore.mjs";

const STORE_NAME = "settings";

function emptyStore() {
  return {
    version: 1,
    revision: 0,
    updatedAt: null,
    bankTransferEnabled: false,
    bankName: "",
    accountNumber: "",
    accountHolder: "",
  };
}

function normalizeStore(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    version: 1,
    revision: Number(raw.revision || 0),
    updatedAt: raw.updatedAt || null,
    bankTransferEnabled: Boolean(raw.bankTransferEnabled),
    bankName: String(raw.bankName || "").trim(),
    accountNumber: String(raw.accountNumber || "").trim(),
    accountHolder: String(raw.accountHolder || "").trim(),
  };
}

function mutateSettings(mutator) {
  return mutateJsonDocument(STORE_NAME, emptyStore, normalizeStore, mutator);
}

function throwStatus(message, status, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  throw err;
}

function sanitizeBankName(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
}

function sanitizeAccountNumber(value) {
  return String(value || "")
    .trim()
    .replace(/[^\d-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

function sanitizeAccountHolder(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40);
}

function accountComplete(settings) {
  return Boolean(settings.bankName && settings.accountNumber && settings.accountHolder);
}

function publicDigitsOk(accountNumber) {
  const digits = String(accountNumber || "").replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 20;
}

export function settingsPersistenceInfo() {
  return sanitizePersistenceHint(persistenceHint(STORE_NAME));
}

export async function getAdminBankSettings() {
  const loaded = await loadJsonDocument(STORE_NAME, emptyStore, normalizeStore);
  const data = loaded.data || emptyStore();
  return {
    bankTransferEnabled: Boolean(data.bankTransferEnabled),
    bankName: data.bankName || "",
    accountNumber: data.accountNumber || "",
    accountHolder: data.accountHolder || "",
    accountComplete: accountComplete(data),
    updatedAt: data.updatedAt || null,
    persist: sanitizePersistenceHint(persistenceHint(STORE_NAME)),
  };
}

export async function getPublicBankTransfer() {
  const settings = await getAdminBankSettings();
  if (!settings.bankTransferEnabled || !accountComplete(settings) || !publicDigitsOk(settings.accountNumber)) {
    return { available: false };
  }
  return {
    available: true,
    bankName: settings.bankName,
    accountNumber: settings.accountNumber,
    accountHolder: settings.accountHolder,
  };
}

export async function updateAdminBankSettings(input = {}) {
  const bankName = sanitizeBankName(input.bankName);
  const accountNumber = sanitizeAccountNumber(input.accountNumber);
  const accountHolder = sanitizeAccountHolder(input.accountHolder);
  const bankTransferEnabled = Boolean(input.bankTransferEnabled);

  if (bankTransferEnabled) {
    if (!bankName || !accountHolder || !accountNumber) {
      throwStatus("계좌이체를 켜려면 은행명, 계좌번호, 예금주를 모두 입력해 주세요.", 400, "BANK_SETTINGS_INCOMPLETE");
    }
    if (!publicDigitsOk(accountNumber)) {
      throwStatus("계좌번호 형식을 확인해 주세요.", 400, "BANK_SETTINGS_INVALID");
    }
  }

  const { persist, store } = await mutateSettings((doc) => {
    doc.bankTransferEnabled = bankTransferEnabled;
    doc.bankName = bankName;
    doc.accountNumber = accountNumber;
    doc.accountHolder = accountHolder;
    doc.updatedAt = new Date().toISOString();
    return true;
  });

  const data = store || emptyStore();
  return {
    settings: {
      bankTransferEnabled: Boolean(data.bankTransferEnabled),
      bankName: data.bankName || "",
      accountNumber: data.accountNumber || "",
      accountHolder: data.accountHolder || "",
      accountComplete: accountComplete(data),
      updatedAt: data.updatedAt || null,
    },
    persist: sanitizePersistMeta(persist),
  };
}
