import { useCallback, useEffect, useMemo, useState } from "react";
import AdminHanjaNameFields from "./AdminHanjaNameFields.jsx";
import AdminOrdersPanel from "./AdminOrdersPanel.jsx";
import AdminReviewsPanel from "./AdminReviewsPanel.jsx";
import {
  emptyAdminDraft,
  isAdminDraftReady,
  normalizeAdminPayload,
  resolveAdminForm,
} from "../lib/adminFormFromReading.js";
import {
  ANALYSIS_YEAR_MAX,
  ANALYSIS_YEAR_MIN,
  analysisYearQuickPicks,
  clampAnalysisYear,
  defaultAnalysisYear,
  listAnalysisYears,
} from "../lib/analysisYear.js";
import { BIRTH_PLACES } from "../lib/birthPlaces.js";
import { CUSTOM_CATALOG } from "../lib/customFortune.js";

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const type = res.headers.get("content-type") || "";
  if (type.includes("application/pdf")) {
    const blob = await res.blob();
    return { ok: res.ok, status: res.status, pdfBlob: blob, pages: res.headers.get("X-Report-Pages") };
  }
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, ...data };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 관리자 전용 — 세션은 서버 쿠키로만 확인.
 * 무료 요약 실행 없이도 명식 입력 후 유료 generateProductReportHtml 보고서를 생성한다.
 */
export default function AdminReportPanel({ form = null, reading = null }) {
  const [authed, setAuthed] = useState(false);
  const [openLogin, setOpenLogin] = useState(false);
  const [password, setPassword] = useState("");
  const [product, setProduct] = useState("full");
  const [selected, setSelected] = useState(() => CUSTOM_CATALOG.map((item) => item.id));
  const [analysisYear, setAnalysisYear] = useState(() => defaultAnalysisYear());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reportHtml, setReportHtml] = useState("");
  const [meta, setMeta] = useState(null);
  const [dualReports, setDualReports] = useState(null);
  const [dualViewKey, setDualViewKey] = useState("personA");
  const [tallPreview, setTallPreview] = useState(true);
  const [draft, setDraft] = useState(emptyAdminDraft);
  const [partnerDraft, setPartnerDraft] = useState(emptyAdminDraft);

  const yearQuick = useMemo(() => analysisYearQuickPicks(), []);
  const analysisYearOptions = useMemo(() => listAnalysisYears(), []);

  const seed = useMemo(() => resolveAdminForm(form, reading), [form, reading]);
  const draftReady = isAdminDraftReady(draft);
  const partnerReady = isAdminDraftReady(partnerDraft);
  const dualReady = product !== "dual" || partnerReady;
  const canGenerate = Boolean(authed && draftReady && dualReady && !busy);
  const maxTopics =
    product === "single" ? 1 : product === "triple" ? 3 : product === "dual" ? 0 : CUSTOM_CATALOG.length;

  useEffect(() => {
    if (!seed) return;
    setDraft((prev) => {
      // 이미 관리자가 직접 입력 중이면 덮어쓰지 않음 (빈 초안일 때만 시드)
      const prevEmpty = !prev.year && !prev.surname && !prev.given;
      if (!prevEmpty && (prev.surname || prev.year)) return prev;
      return { ...emptyAdminDraft(), ...seed };
    });
  }, [seed]);

  const selectionHint = useMemo(() => {
    if (product === "full") return "풀 패키지는 전 주제·평생 총운·10년 세운·12개월 월운이 모두 포함됩니다.";
    if (product === "dual") {
      return "2인 종합(55,000원): 1인 풀 + 2인 풀 + 정밀 궁합 PDF 3종. 기준연도는 두 사람에게 동일 적용.";
    }
    if (product === "triple") return `3가지 맞춤: ${selected.length}/3 선택`;
    return `개별 운세: ${selected[0] ? CUSTOM_CATALOG.find((t) => t.id === selected[0])?.title || selected[0] : "미선택"}`;
  }, [product, selected]);

  const refreshSession = useCallback(async () => {
    try {
      const data = await api("/api/admin/session");
      setAuthed(Boolean(data.authenticated));
    } catch {
      setAuthed(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  function patchDraft(patch) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function patchPartnerDraft(patch) {
    setPartnerDraft((prev) => ({ ...prev, ...patch }));
  }

  function clearGeneratedReport(notice = "") {
    setReportHtml("");
    setMeta(null);
    setDualReports(null);
    if (notice) setMessage(notice);
  }

  function chooseAnalysisYear(nextYear) {
    const year = clampAnalysisYear(nextYear);
    setAnalysisYear(year);
    clearGeneratedReport(
      `운세 분석 기준연도를 ${year}년으로 바꿨습니다. 보고서를 다시 생성해 주세요.`,
    );
  }

  function chooseProduct(next) {
    setProduct(next);
    setMessage("");
    clearGeneratedReport();
    if (next === "full") {
      setSelected(CUSTOM_CATALOG.map((item) => item.id));
      return;
    }
    if (next === "dual") {
      setSelected([]);
      return;
    }
    if (next === "triple") {
      setSelected((prev) => {
        const keep = prev.slice(0, 3);
        return keep.length ? keep : ["wealth", "career", "marriage"];
      });
      return;
    }
    setSelected((prev) => [prev[0] || "wealth"]);
  }

  function toggleTopic(id) {
    if (product === "full") {
      setMessage("풀 패키지에서는 모든 항목이 포함됩니다. 개별·3종을 고르면 항목을 선택할 수 있습니다.");
      return;
    }
    if (product === "single") {
      setSelected([id]);
      return;
    }
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  async function login(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const data = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      if (!data.ok) {
        setMessage(data.error || "로그인 실패");
        setAuthed(false);
        return;
      }
      setPassword("");
      setOpenLogin(false);
      setAuthed(true);
      setMessage("관리자 로그인되었습니다. 아래 명식을 입력한 뒤 전체 보고서를 생성할 수 있습니다. (무료 요약 불필요)");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "로그인 요청 실패");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await api("/api/admin/logout", { method: "POST", body: "{}" });
      setAuthed(false);
      setReportHtml("");
      setMeta(null);
      setMessage("로그아웃했습니다.");
    } finally {
      setBusy(false);
    }
  }

  function openPrintWindow(html) {
    const win = window.open("", "_blank");
    if (!win) return false;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => {
      try {
        // 보고서 HTML의 인쇄 맞춤(논리 1장=인쇄 1쪽) 후 인쇄 — 관리자 실제 경로
        if (typeof win.__cheongiPrintReport === "function") {
          win.__cheongiPrintReport();
        } else if (typeof win.__cheongiFitPrint === "function") {
          win.__cheongiFitPrint();
          win.print();
        } else {
          win.print();
        }
      } catch {
        /* ignore */
      }
    }, 800);
    return true;
  }

  async function generateReport({ asPdf } = {}) {
    if (!authed) {
      setMessage("관리자 로그인이 필요합니다.");
      return;
    }
    if (!draftReady) {
      setMessage("보고서용 명식(한글 성·이름, 생년월일, 성별)을 입력해 주세요. 무료 요약은 필요하지 않습니다.");
      return;
    }
    if (product === "dual" && !partnerReady) {
      setMessage("2인 상품은 두 번째 사람의 성·이름·생년월일·성별을 입력해 주세요.");
      return;
    }
    if (product !== "full" && product !== "dual" && selected.length === 0) {
      setMessage("확인할 운세 항목을 하나 이상 선택해 주세요.");
      return;
    }
    if (product === "triple" && selected.length !== 3) {
      setMessage("3종 맞춤은 운세 항목을 정확히 3개 선택해 주세요.");
      return;
    }

    if (asPdf && reportHtml) {
      const opened = openPrintWindow(reportHtml);
      setMessage(
        opened
          ? `인쇄 창을 열었습니다 (${meta?.pages ?? "?"}쪽). 「PDF로 저장」을 선택하세요.`
          : "팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도해 주세요.",
      );
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const payload = normalizeAdminPayload(
        draft,
        product,
        selected,
        analysisYear,
        product === "dual" ? partnerDraft : null,
      );
      const data = await api("/api/admin/report", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (data.status === 401) {
        setAuthed(false);
        setMessage("세션이 만료되었습니다. 다시 로그인해 주세요.");
        return;
      }
      if (!data.ok || !data.html) {
        setMessage(data.error || "보고서 생성에 실패했습니다.");
        return;
      }
      // 유료 HTML만 사용 — 무료 readingToReportHtml 과 분리
      const dualList = Array.isArray(data.dualReports) ? data.dualReports : null;
      setDualReports(dualList);
      setDualViewKey(dualList?.[0]?.key || "personA");
      const viewHtml = dualList?.[0]?.html || data.html;
      setReportHtml(viewHtml);
      setMeta({
        pages: data.pages,
        pillars: data.pillars,
        productLabel: data.productLabel,
        analysisYear: data.analysisYear ?? analysisYear,
        mode: data.mode,
      });
      setMessage(
        dualList
          ? `2인 종합·궁합 PDF 3종을 생성했습니다 (합계 ${data.pages}쪽 · 기준 ${data.analysisYear ?? analysisYear}년). 아래에서 각각 저장하세요.`
          : `유료 전체 보고서를 생성했습니다 (${data.pages}쪽 · 기준 ${data.analysisYear ?? analysisYear}년 · ${data.productLabel} · ${data.pillars}).`,
      );
      document.getElementById("admin-full-report")?.scrollIntoView({ behavior: "smooth", block: "start" });

      if (asPdf) {
        const opened = openPrintWindow(viewHtml);
        setMessage(
          opened
            ? `보고서 인쇄 창을 열었습니다. 인쇄 대화상자에서 「PDF로 저장」을 선택하세요.`
            : `보고서를 표시했습니다. 팝업이 막혀 「인쇄·PDF 저장」을 눌러 주세요.`,
        );
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "보고서 요청 실패");
    } finally {
      setBusy(false);
    }
  }

  function printReport() {
    if (!reportHtml) return;
    if (!openPrintWindow(reportHtml)) {
      setMessage("팝업이 차단되었습니다. 팝업을 허용한 뒤 다시 시도해 주세요.");
    }
  }

  function saveHtmlFile() {
    if (!reportHtml) return;
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const year = meta?.analysisYear ?? analysisYear;
    downloadBlob(
      new Blob([reportHtml], { type: "text/html;charset=utf-8" }),
      `dalbit-paid-report-${year}-${stamp}.html`,
    );
  }

  function applySeedFromFreeReading() {
    if (!seed) {
      setMessage("아직 무료 요약 결과가 없습니다. 아래 명식을 직접 입력해도 됩니다.");
      return;
    }
    setDraft({ ...emptyAdminDraft(), ...seed });
    setMessage("무료 요약 명식을 불러왔습니다. 바로 전체 보고서를 생성할 수 있습니다.");
  }

  return (
    <section
      id="admin-panel"
      className="scroll-mt-24 rounded-3xl border border-rose/35 bg-rose/5 p-4 sm:p-6"
      aria-label="관리자 전체 보고서"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs tracking-[0.22em] text-rose/90">관리자 전용</p>
          <h3 className="mt-1 font-serif text-xl text-cream sm:text-2xl">전체 보고서 보기</h3>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-mist">
            서버에서 관리자 세션을 확인한 뒤에만 단품·3종·풀 패키지 <strong className="text-cream">유료 전체 보고서</strong>를
            생성합니다. 무료 요약 실행은 필요하지 않으며, 고객 정보는 서버에 저장하지 않습니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {authed ? (
            <button
              type="button"
              disabled={busy}
              onClick={logout}
              className="touch-target rounded-full border border-white/20 px-4 py-2 text-sm text-mist"
            >
              로그아웃
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpenLogin((v) => !v)}
              className="touch-target rounded-full border border-rose/40 px-4 py-2 text-sm text-rose"
            >
              관리자 로그인
            </button>
          )}
        </div>
      </div>

      {openLogin && !authed ? (
        <form onSubmit={login} className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-white/10 bg-night/40 p-3">
          <label className="min-w-[12rem] flex-1 text-left text-xs text-mist">
            관리자 비밀번호
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
              required
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="touch-target rounded-full bg-rose/90 px-4 py-2 text-sm font-medium text-cream"
          >
            로그인
          </button>
        </form>
      ) : null}

      {authed ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-2xl border border-white/10 bg-night/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs tracking-[0.18em] text-gold">보고서용 명식 (무료 요약 불필요)</p>
              {seed ? (
                <button
                  type="button"
                  onClick={applySeedFromFreeReading}
                  className="rounded-full border border-gold/40 px-3 py-1 text-xs text-gold"
                >
                  무료 요약 명식 불러오기
                </button>
              ) : null}
            </div>
            <div className="mt-3 space-y-3">
              <AdminHanjaNameFields value={draft} onChange={(next) => setDraft(next)} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs text-mist">
                성별
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.gender}
                  onChange={(e) => patchDraft({ gender: e.target.value })}
                >
                  <option value="">선택</option>
                  <option value="female">여성</option>
                  <option value="male">남성</option>
                </select>
              </label>
              <label className="text-xs text-mist">
                력
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.calendar}
                  onChange={(e) => patchDraft({ calendar: e.target.value })}
                >
                  <option value="solar">양력</option>
                  <option value="lunar">음력</option>
                </select>
              </label>
              <label className="text-xs text-mist">
                연
                <input
                  type="number"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.year}
                  onChange={(e) => patchDraft({ year: e.target.value })}
                />
              </label>
              <label className="text-xs text-mist">
                월
                <input
                  type="number"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.month}
                  onChange={(e) => patchDraft({ month: e.target.value })}
                />
              </label>
              <label className="text-xs text-mist">
                일
                <input
                  type="number"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.day}
                  onChange={(e) => patchDraft({ day: e.target.value })}
                />
              </label>
              <label className="flex items-end gap-2 text-xs text-mist pb-2">
                <input
                  type="checkbox"
                  checked={Boolean(draft.unknownTime)}
                  onChange={(e) => patchDraft({ unknownTime: e.target.checked, hour: "", minute: "" })}
                />
                출생 시각 모름
              </label>
              {!draft.unknownTime ? (
                <>
                  <label className="text-xs text-mist">
                    시
                    <input
                      type="number"
                      min={0}
                      max={23}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                      value={draft.hour}
                      onChange={(e) => patchDraft({ hour: e.target.value })}
                    />
                  </label>
                  <label className="text-xs text-mist">
                    분
                    <input
                      type="number"
                      min={0}
                      max={59}
                      className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                      value={draft.minute}
                      onChange={(e) => patchDraft({ minute: e.target.value })}
                    />
                  </label>
                </>
              ) : null}
              <label className="flex items-end gap-2 text-xs text-mist pb-2">
                <input
                  type="checkbox"
                  checked={Boolean(draft.yaja)}
                  onChange={(e) => patchDraft({ yaja: e.target.checked })}
                />
                야자시 적용
              </label>
              <label className="text-xs text-mist">
                혼인·관계 (선택)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.status || "undisclosed"}
                  onChange={(e) => patchDraft({ status: e.target.value })}
                >
                  <option value="single">미혼</option>
                  <option value="dating">연애 중</option>
                  <option value="married">기혼</option>
                  <option value="separated">별거 중</option>
                  <option value="divorced">이혼</option>
                  <option value="remarried">재혼</option>
                  <option value="widowed">사별</option>
                  <option value="solo">독신 생활 중</option>
                  <option value="other">기타</option>
                  <option value="undisclosed">응답하지 않음</option>
                </select>
              </label>
              <label className="text-xs text-mist">
                자녀 유무 (선택·미저장)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.children || ""}
                  onChange={(e) => patchDraft({ children: e.target.value })}
                >
                  <option value="">선택 안 함</option>
                  <option value="yes">자녀 있음</option>
                  <option value="no">자녀 없음</option>
                  <option value="undisclosed">응답하지 않음</option>
                </select>
              </label>
              <label className="text-xs text-mist sm:col-span-2">
                인연·가족 궁금점 (선택·미저장)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.relationFocus || ""}
                  onChange={(e) =>
                    patchDraft({
                      relationFocus: e.target.value,
                      relationFocusNote: e.target.value === "other" ? draft.relationFocusNote : "",
                    })
                  }
                >
                  <option value="">선택 안 함</option>
                  <option value="timing">결혼 시기</option>
                  <option value="meeting">좋은 인연과 만남</option>
                  <option value="spouse">배우자와의 관계</option>
                  <option value="conflict">부부 갈등</option>
                  <option value="separation">이혼 및 관계 변화 고민</option>
                  <option value="remarriage">재혼과 새로운 인연</option>
                  <option value="solo_life">독신 생활</option>
                  <option value="family">자녀 및 가족 관계</option>
                  <option value="other">기타 직접 입력</option>
                </select>
              </label>
              {draft.relationFocus === "other" ? (
                <label className="text-xs text-mist sm:col-span-2">
                  기타 직접 입력
                  <input
                    type="text"
                    maxLength={200}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={draft.relationFocusNote || ""}
                    onChange={(e) => patchDraft({ relationFocusNote: e.target.value.slice(0, 200) })}
                  />
                </label>
              ) : null}
              <label className="text-xs text-mist">
                직업·경제활동 (선택)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.role || ""}
                  onChange={(e) => patchDraft({ role: e.target.value })}
                >
                  <option value="">미입력(일반 생활)</option>
                  <option value="employee">직장인</option>
                  <option value="self_employed">자영업자</option>
                  <option value="owner">사업가</option>
                  <option value="freelance">프리랜서</option>
                  <option value="seeker">취업 준비 중</option>
                  <option value="job_change">이직 준비 중</option>
                  <option value="homemaker">전업주부</option>
                  <option value="retiree">은퇴 및 퇴직</option>
                  <option value="other">기타</option>
                  <option value="undisclosed">응답하지 않음</option>
                </select>
              </label>
              <label className="text-xs text-mist sm:col-span-2">
                경제적 관심사 (선택·미저장)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.moneyFocus || ""}
                  onChange={(e) =>
                    patchDraft({
                      moneyFocus: e.target.value,
                      moneyFocusNote: e.target.value === "other" ? draft.moneyFocusNote : "",
                    })
                  }
                >
                  <option value="">선택 안 함</option>
                  <option value="save">재물 축적</option>
                  <option value="expand">사업 확장</option>
                  <option value="startup">창업</option>
                  <option value="job">취업 및 이직</option>
                  <option value="side">부업 및 추가 수입</option>
                  <option value="debt">부채 및 지출 관리</option>
                  <option value="estate">부동산</option>
                  <option value="invest">주식 및 투자</option>
                  <option value="retire">은퇴 및 노후 준비</option>
                  <option value="other">기타</option>
                </select>
              </label>
              {draft.moneyFocus === "other" ? (
                <label className="text-xs text-mist sm:col-span-2">
                  경제 관심 기타 입력
                  <input
                    type="text"
                    maxLength={200}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={draft.moneyFocusNote || ""}
                    onChange={(e) => patchDraft({ moneyFocusNote: e.target.value.slice(0, 200) })}
                  />
                </label>
              ) : null}
              <label className="text-xs text-mist sm:col-span-2">
                출생지역 (서양 점성술·상승궁)
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={draft.birthPlaceId || ""}
                  onChange={(e) => patchDraft({ birthPlaceId: e.target.value })}
                >
                  <option value="">미선택(서울 기본)</option>
                  {BIRTH_PLACES.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </label>
              </div>
            </div>
          </div>

          <label className="block rounded-2xl border border-white/10 bg-night/40 p-4 text-xs text-mist">
            가장 궁금한 한 가지 (선택 · 최대 500자 · 저장 안 함)
            <textarea
              className="mt-2 min-h-[5.5rem] w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
              maxLength={500}
              value={draft.concern || ""}
              onChange={(e) => patchDraft({ concern: e.target.value.slice(0, 500) })}
              placeholder="고객이 가장 궁금한 한 가지 (선택)"
            />
          </label>

          <div className="rounded-2xl border border-white/10 bg-night/40 p-4">
            <p className="text-xs tracking-[0.18em] text-gold">운세 분석 기준연도</p>
            <p className="mt-2 text-sm leading-7 text-mist">
              선택한 연도 기준으로 세운·월운·10년 세운·주제별 시기 풀이를 다시 계산합니다. 사주 원국과 평생 대운 표는
              그대로입니다. 기본값은 한국 시간 기준 1~10월은 올해, 11~12월은 내년입니다(지금 기본 {yearQuick.defaultYear}년).
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <label className="min-w-[10rem] text-xs text-mist">
                기준연도 ({ANALYSIS_YEAR_MIN}–{ANALYSIS_YEAR_MAX})
                <select
                  className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                  value={analysisYear}
                  onChange={(e) => chooseAnalysisYear(e.target.value)}
                >
                  {analysisYearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}년
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => chooseAnalysisYear(yearQuick.current)}
                className={`touch-target rounded-full px-4 py-2 text-sm ${
                  analysisYear === yearQuick.current
                    ? "bg-gold text-night"
                    : "border border-white/15 text-mist"
                }`}
              >
                올해 {yearQuick.current}
              </button>
              <button
                type="button"
                onClick={() => chooseAnalysisYear(yearQuick.next)}
                className={`touch-target rounded-full px-4 py-2 text-sm ${
                  analysisYear === yearQuick.next ? "bg-gold text-night" : "border border-white/15 text-mist"
                }`}
              >
                내년 {yearQuick.next}
              </button>
            </div>
            <p className="mt-2 text-xs text-mist/80">
              적용 구간: {analysisYear}년 세운·월운 · 향후 10년 {analysisYear}–{analysisYear + 9}년
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="보고서 구성">
            {[
              ["full", "풀 패키지"],
              ["triple", "3가지 맞춤"],
              ["single", "개별 운세"],
              ["dual", "2인 종합·궁합"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={product === id}
                onClick={() => chooseProduct(id)}
                className={`touch-target rounded-full px-4 py-2 text-sm ${
                  product === id ? "bg-gold text-night" : "border border-white/15 text-mist"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-sm text-mist">{selectionHint}</p>

          {product === "dual" ? (
            <div className="rounded-2xl border border-gold/25 bg-gold/5 p-4 space-y-3">
              <p className="text-xs tracking-[0.18em] text-gold">두 번째 사람 명식</p>
              <AdminHanjaNameFields
                value={partnerDraft}
                onChange={(next) => setPartnerDraft((prev) => ({ ...prev, ...next }))}
              />
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs text-mist">
                  성별
                  <select
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.gender}
                    onChange={(e) => patchPartnerDraft({ gender: e.target.value })}
                  >
                    <option value="">선택</option>
                    <option value="female">여</option>
                    <option value="male">남</option>
                  </select>
                </label>
                <label className="text-xs text-mist">
                  혼인·관계
                  <select
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.status || "undisclosed"}
                    onChange={(e) => patchPartnerDraft({ status: e.target.value })}
                  >
                    <option value="single">미혼</option>
                    <option value="dating">연애 중</option>
                    <option value="married">기혼</option>
                    <option value="separated">별거 중</option>
                    <option value="divorced">이혼</option>
                    <option value="remarried">재혼</option>
                    <option value="widowed">사별</option>
                    <option value="solo">독신 생활 중</option>
                    <option value="other">기타</option>
                    <option value="undisclosed">응답하지 않음</option>
                  </select>
                </label>
                <label className="text-xs text-mist">
                  역할
                  <select
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.role}
                    onChange={(e) => patchPartnerDraft({ role: e.target.value })}
                  >
                    <option value="employee">직장인</option>
                    <option value="owner">사업가</option>
                    <option value="student">학생</option>
                    <option value="seeker">취업준비생</option>
                    <option value="retiree">은퇴자</option>
                  </select>
                </label>
                <label className="text-xs text-mist">
                  년
                  <input
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.year}
                    onChange={(e) => patchPartnerDraft({ year: e.target.value })}
                  />
                </label>
                <label className="text-xs text-mist">
                  월
                  <input
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.month}
                    onChange={(e) => patchPartnerDraft({ month: e.target.value })}
                  />
                </label>
                <label className="text-xs text-mist">
                  일
                  <input
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.day}
                    onChange={(e) => patchPartnerDraft({ day: e.target.value })}
                  />
                </label>
                <label className="text-xs text-mist">
                  시
                  <input
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.hour}
                    onChange={(e) => patchPartnerDraft({ hour: e.target.value })}
                    disabled={partnerDraft.unknownTime}
                  />
                </label>
                <label className="text-xs text-mist">
                  분
                  <input
                    className="mt-1 w-full rounded-xl border border-white/15 bg-night px-3 py-2 text-sm text-cream"
                    value={partnerDraft.minute}
                    onChange={(e) => patchPartnerDraft({ minute: e.target.value })}
                    disabled={partnerDraft.unknownTime}
                  />
                </label>
                <label className="flex items-end gap-2 text-xs text-mist pb-2">
                  <input
                    type="checkbox"
                    checked={Boolean(partnerDraft.unknownTime)}
                    onChange={(e) => patchPartnerDraft({ unknownTime: e.target.checked })}
                  />
                  시 미상
                </label>
                <label className="flex items-end gap-2 text-xs text-mist pb-2">
                  <input
                    type="checkbox"
                    checked={Boolean(partnerDraft.yaja)}
                    onChange={(e) => patchPartnerDraft({ yaja: e.target.checked })}
                  />
                  야자시
                </label>
              </div>
              <p className="text-xs text-mist/80">
                두 사람 정보는 섞이지 않도록 각각 계산합니다.{" "}
                {partnerReady ? "두 번째 명식 준비됨." : "두 번째 성·이름·생년월일·성별이 필요합니다."}
              </p>
            </div>
          ) : null}

          {product !== "dual" ? (
            <>
              <div className="flex flex-wrap gap-2">
                {CUSTOM_CATALOG.map((topic) => {
                  const on = product === "full" || selected.includes(topic.id);
                  const disabled = product === "full";
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={on}
                      onClick={() => toggleTopic(topic.id)}
                      className={`rounded-full px-3 py-1.5 text-xs sm:text-sm ${
                        on ? "bg-rose/80 text-cream" : "border border-white/15 text-mist"
                      } ${disabled ? "opacity-70" : ""}`}
                    >
                      {topic.title}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-mist/80">최대 {maxTopics}개 · 기존 사주 엔진·유료 PDF 디자인을 그대로 사용합니다.</p>
            </>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canGenerate}
              onClick={() => generateReport({ asPdf: false })}
              className="touch-target rounded-full bg-gold px-4 py-2 text-sm font-medium text-night disabled:opacity-40"
            >
              보고서 생성·열람
            </button>
            <button
              type="button"
              disabled={busy || !authed || (!draftReady && !reportHtml)}
              onClick={() => generateReport({ asPdf: true })}
              className="touch-target rounded-full border border-gold/50 px-4 py-2 text-sm text-gold disabled:opacity-40"
            >
              인쇄·PDF 저장
            </button>
          </div>
          {draftReady ? (
            <p className="text-sm text-cream">
              명식 준비됨 · {draft.surname}
              {draft.given} · {draft.calendar === "lunar" ? "음력" : "양력"} {draft.year}-{draft.month}-{draft.day}
              {draft.unknownTime ? " · 시 미상" : ` · ${draft.hour}:${String(draft.minute || 0).padStart(2, "0")}`}
            </p>
          ) : (
            <p className="text-sm text-mist">성·이름·생년월일·성별을 입력하면 생성 버튼이 활성화됩니다.</p>
          )}
        </div>
      ) : null}

      {message ? <p className="mt-3 text-sm text-gold">{message}</p> : null}

      {reportHtml ? (
        <div id="admin-full-report" className="mt-5 scroll-mt-24 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-cream">
              {meta?.productLabel || "유료 보고서"} · {meta?.pages ?? "?"}쪽
              {meta?.pillars ? ` · ${meta.pillars}` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTallPreview((v) => !v)}
                className="touch-target rounded-full border border-white/20 px-4 py-2 text-sm text-mist"
              >
                {tallPreview ? "미리보기 축소" : "미리보기 확대"}
              </button>
              <button
                type="button"
                onClick={printReport}
                className="touch-target rounded-full border border-gold/40 px-4 py-2 text-sm text-gold"
              >
                인쇄·PDF 저장
              </button>
              <button
                type="button"
                onClick={saveHtmlFile}
                className="touch-target rounded-full border border-white/20 px-4 py-2 text-sm text-mist"
              >
                HTML 저장
              </button>
              <button
                type="button"
                onClick={() => {
                  setReportHtml("");
                  setMeta(null);
                  setDualReports(null);
                }}
                className="touch-target rounded-full border border-white/20 px-4 py-2 text-sm text-mist"
              >
                화면에서 닫기
              </button>
            </div>
          </div>
          {dualReports?.length ? (
            <div className="flex flex-wrap gap-2">
              {dualReports.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setDualViewKey(item.key);
                    setReportHtml(item.html);
                  }}
                  className={`touch-target rounded-full px-4 py-2 text-sm ${
                    dualViewKey === item.key ? "bg-gold text-night" : "border border-white/20 text-mist"
                  }`}
                >
                  {item.label} ({item.pages}쪽)
                </button>
              ))}
              {dualReports.map((item) => (
                <button
                  key={`save-${item.key}`}
                  type="button"
                  onClick={() => {
                    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
                    const year = meta?.analysisYear ?? analysisYear;
                    downloadBlob(
                      new Blob([item.html], { type: "text/html;charset=utf-8" }),
                      `천기노트-${item.key}-${year}-${stamp}.html`,
                    );
                    setMessage(`${item.label} HTML을 저장했습니다 (${item.pages}쪽).`);
                  }}
                  className="touch-target rounded-full border border-gold/40 px-3 py-2 text-xs text-gold"
                >
                  {item.key === "compat" ? "궁합 HTML" : `${item.key} HTML`} 저장
                </button>
              ))}
            </div>
          ) : null}
          <iframe
            title="관리자 전체 보고서"
            srcDoc={reportHtml}
            className={`w-full rounded-2xl border border-white/15 bg-white ${
              tallPreview ? "h-[min(92vh,2200px)] min-h-[80vh]" : "h-[70vh]"
            }`}
          />
        </div>
      ) : null}

      <AdminOrdersPanel authed={authed} />
      <AdminReviewsPanel authed={authed} />
    </section>
  );
}
