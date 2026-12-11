import { useEffect, useMemo, useState } from "react";
import AdminReportPanel from "./components/AdminReportPanel";
import OrderLookup from "./components/OrderLookup";
import ProductCompareTable from "./components/ProductCompareTable";
import ReadingBoard from "./components/ReadingBoard";
import ReadingForm from "./components/ReadingForm";
import ReviewsSection from "./components/ReviewsSection";
import SamplePreviewGallery from "./components/SamplePreviewGallery";
import YeonhwaGuideVideo from "./components/YeonhwaGuideVideo";
import { BUSINESS_INFO, verifiedBusinessRows } from "./lib/businessInfo.js";
import {
  clearBirthMemory,
  formFromBirthMemory,
  hasBirthMemory,
  loadBirthMemory,
  personFieldsFromBirthMemory,
  saveBirthMemory,
  storageCautionMessage,
} from "./lib/birthMemory.js";
import { createReading } from "./lib/reading";

const SCHOOLS = [
  ["사주명리", "일간과 십신, 신강신약, 대운"],
  ["자미두수", "명궁과 재백·관록·부처궁"],
  ["주역", "매화역수의 본괘와 지괘"],
  ["육효", "동효와 세·응"],
  ["기문둔갑", "절기 국수와 시반 구궁"],
  ["육임", "월장과 삼전"],
  ["풍수지리", "생문·개문·사문의 배치"],
  ["성명학", "한글·한자 오격과 81수리"],
  ["토정비결", "음력 세수·월·일의 괘"],
];

/** 첫 화면 안내 항목 — 보장 표현 없이 제공 범위만 안내 */
const SERVICE_OFFERS = [
  ["평생 종합운세", "초년·중년·말년의 인생 흐름을 한 권으로", "#reading", "shop"],
  ["2027년 신년운세", "한 해 핵심과 월별 흐름을 먼저 살펴보기", "#year-fortune", "year"],
  ["앞으로 10년간의 운세", "세운의 온도로 준비할 시기 참고", "#reading", "ten"],
  ["재물운과 사업운", "모으고 쓰는 리듬·사업 페이스 안내", "#reading", "shop"],
  ["직업과 적성", "일의 성향과 맞는 환경 요약", "#reading", "career"],
  ["결혼운과 배우자운", "인연·결혼 성향과 생활 리듬", "#reading", "shop"],
  ["가족과 자녀운", "부모·형제·자녀와의 관계 성향", "#reading", "shop"],
  ["개인 맞춤 심층 풀이", "궁금한 한 가지를 중심으로 깊게", "#reading", null],
  ["두 사람의 종합운세와 궁합", "각자 풀이 + 정밀 궁합 구성", "#reading", "shop"],
];

const LEGACY_STORAGE_KEY = "dalbit-sajugwan-form";

/** 공개 고객 화면에는 관리자 UI를 두지 않음. 판매자만 #admin 으로 진입 */
function isAdminGateOpen() {
  if (typeof window === "undefined") return false;
  const hash = String(window.location.hash || "").toLowerCase();
  return hash === "#admin" || hash.startsWith("#admin-");
}

function purgeLegacyStoredForm() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* ignore quota / private mode */
  }
}

purgeLegacyStoredForm();

export default function App() {
  const [reading, setReading] = useState(null);
  const [lastForm, setLastForm] = useState(null);
  const [requestedTab, setRequestedTab] = useState("home");
  const [requestId, setRequestId] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [hint, setHint] = useState("");
  const [memoryNotice, setMemoryNotice] = useState("");
  const [memoryTick, setMemoryTick] = useState(0);
  const [adminGate, setAdminGate] = useState(isAdminGateOpen);

  const rememberedSelf = useMemo(() => personFieldsFromBirthMemory(loadBirthMemory()), [memoryTick, formKey]);
  const canQuickToday = Boolean(rememberedSelf) || hasBirthMemory();

  useEffect(() => {
    const sync = () => setAdminGate(isAdminGateOpen());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (!reading) return;
    // 관리자 패널이 열려 있으면 보고서 생성으로, 아니면 무료 요약 보드로 이동
    const adminTarget = adminGate ? document.getElementById("admin-panel") : null;
    const preferAdmin = Boolean(adminTarget?.querySelector('[aria-label="보고서 구성"]'));
    const target = preferAdmin ? adminTarget : document.getElementById("reading-sheet");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [reading, adminGate]);

  function submit(form) {
    purgeLegacyStoredForm();
    const { rememberBirth, ...readingForm } = form;
    setHint("");
    if (rememberBirth) {
      const saved = saveBirthMemory(readingForm);
      setMemoryNotice(saved.message || "");
      setMemoryTick((value) => value + 1);
    } else {
      clearBirthMemory();
      setMemoryNotice("");
      setMemoryTick((value) => value + 1);
    }
    setLastForm(readingForm);
    setRequestedTab("shop");
    setRequestId((value) => value + 1);
    setReading(createReading(readingForm));
  }

  function updatePartner(partner) {
    if (!lastForm) throw new Error("본인 명식을 먼저 풀어 주세요.");
    const next = { ...lastForm, partner };
    setLastForm(next);
    setReading(createReading(next));
    setRequestedTab("shop");
    setRequestId((value) => value + 1);
  }

  function clearPrivacy() {
    purgeLegacyStoredForm();
    clearBirthMemory();
    setReading(null);
    setLastForm(null);
    setRequestedTab("home");
    setFormKey((value) => value + 1);
    setMemoryTick((value) => value + 1);
    setMemoryNotice("");
    setHint("입력하신 사주 정보와 풀이 결과, 이 기기에 기억해 둔 성명·출생정보를 모두 지웠습니다. 서버에는 저장되지 않습니다.");
    document.getElementById("reading")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleForgetMemory() {
    setMemoryTick((value) => value + 1);
    setMemoryNotice("이 기기에 저장된 개인정보(성명·출생정보)를 삭제했습니다.");
  }

  function openTab(event, tab, emptyHint) {
    event.preventDefault();
    if (!reading) {
      setHint(emptyHint);
      document.getElementById("reading")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setRequestedTab(tab);
    setRequestId((value) => value + 1);
    document.getElementById("reading-sheet")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function openToday(event) {
    openTab(
      event,
      "today",
      "생년월일을 입력해 풀면 오늘의 운세가 열립니다. 동의한 경우에만 이 기기에 성명·출생정보를 기억합니다.",
    );
  }

  function openQuickToday(event) {
    event.preventDefault();
    const memory = loadBirthMemory();
    const form = formFromBirthMemory(memory, lastForm || {});
    if (!form) {
      setHint("저장된 정보가 없습니다. 명식을 입력한 뒤 ‘이 기기에 내 정보 기억하기’에 동의해 주세요.");
      const caution = storageCautionMessage();
      if (caution) setMemoryNotice(caution);
      document.getElementById("reading")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    try {
      // 날짜별 운세는 캐시하지 않고 createReading → buildToday로 매번 새로 계산
      const nextReading = createReading({ ...form, partner: null });
      setLastForm({ ...form, partner: null });
      setReading(nextReading);
      setRequestedTab("today");
      setRequestId((value) => value + 1);
      setHint("");
      setMemoryNotice("저장해 둔 성명·출생정보로 오늘의 운세를 새로 계산했습니다. 서버에는 저장되지 않습니다.");
    } catch (cause) {
      setHint(cause instanceof Error ? cause.message : "저장된 정보로 오늘의 운세를 열지 못했습니다. 명식을 다시 확인해 주세요.");
      document.getElementById("reading")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function openYear(event) {
    openTab(event, "year", "생년월일을 먼저 풀면, 원하는 연도의 세운과 월별 운세가 바로 열립니다.");
  }

  function openTen(event) {
    openTab(event, "ten", "생년월일을 먼저 풀면, 올해부터 앞으로 10년 세운이 열립니다.");
  }

  function openShop(event) {
    openTab(event, "shop", "생년월일을 먼저 풀면, 맞춤형 운세 선택과 요금제가 열립니다.");
  }

  function openCareerGuide(event) {
    openTab(event, "careerGuide", "생년월일을 먼저 풀면, 진로 방향 무료 요약이 열립니다. 직종 상세는 유료 PDF입니다.");
  }

  function openAptitudeCareer(event) {
    openTab(event, "career", "생년월일을 먼저 풀면, 적성·직업 무료 요약이 열립니다.");
  }

  function handleOfferClick(event, tab) {
    if (!tab) return;
    if (tab === "year") openYear(event);
    else if (tab === "ten") openTen(event);
    else if (tab === "shop") openShop(event);
    else if (tab === "career") openAptitudeCareer(event);
    else if (tab === "today") openToday(event);
  }

  return (
    <div id="top" className="stars has-mobile-cta min-h-svh">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-night/80 backdrop-blur-md">
        <div className="safe-px mx-auto flex max-w-6xl min-w-0 flex-col gap-2 py-3 sm:py-4">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <a href="#top" className="min-w-0 shrink font-serif text-base tracking-wide text-cream sm:text-lg">
              천기노트
            </a>
            <div className="flex shrink-0 gap-2">
              <a
                href="#today"
                onClick={openToday}
                className="touch-target inline-flex items-center rounded-full border border-gold/40 px-3 py-2 text-xs text-gold sm:px-4 sm:text-sm"
              >
                오늘
              </a>
              <a
                href="#year-fortune"
                onClick={openYear}
                className="touch-target hidden items-center rounded-full border border-gold/40 px-4 py-2 text-sm text-gold sm:inline-flex"
              >
                연도·월별
              </a>
              <a
                href="#reading"
                className="touch-target inline-flex items-center rounded-full bg-gold px-3 py-2 text-xs font-medium text-night sm:px-4 sm:text-sm"
              >
                무료 요약
              </a>
            </div>
          </div>
          <nav
            className="tab-scroll flex min-w-0 gap-2 overflow-x-auto pb-0.5 text-xs sm:text-sm"
            aria-label="주요 메뉴"
          >
            {[
              ["#details", "상세정보"],
              ["#compare", "상품비교"],
              ["#samples", "견본"],
              ["#reading", "신청하기"],
              ["#reviews", "이용후기"],
              ["#orders", "주문조회"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="nav-chip touch-target inline-flex shrink-0 items-center rounded-full border border-white/15 bg-white/5 px-3.5 py-2 text-mist transition hover:border-gold/40 hover:text-gold"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main className="page-shell mx-auto flex max-w-6xl min-w-0 flex-col gap-10 px-4 py-8 sm:gap-14 sm:px-5 sm:py-12">
        <section className="grid min-w-0 items-center gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-10">
          <div className="min-w-0">
            <p className="text-xs tracking-[0.32em] text-gold">CHEONGI NOTE · 연화 선생</p>
            <h1 className="mt-4 break-words-tight font-serif text-[2.15rem] leading-tight text-cream sm:text-5xl lg:text-6xl">
              천기노트
            </h1>
            <p className="lead-copy mt-5 max-w-xl text-base leading-8 text-cream sm:mt-6 sm:text-lg sm:leading-9">
              당신의 인생을 이해하고 앞으로의 방향을 찾아가는 평생 인생 지침서
            </p>
            <p className="section-copy mt-4 max-w-xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
              동양 9대 역학과 서양 점성술을 바탕으로 재물, 직업, 인연, 가족, 건강관리, 인생의 흐름을 알기 쉽게
              풀어드립니다. 참고용 안내이며 특정 결과나 미래를 보장하지 않습니다.
            </p>
            <ul className="mt-6 max-w-xl space-y-3 text-sm leading-7 text-cream/90 sm:text-[0.95rem] sm:leading-8">
              <li>
                <span className="text-gold">· 보름달 · 금빛 연꽃</span> — 차분한 남색·금색·아이보리 톤으로 흐름을
                기록합니다
              </li>
              <li>
                <span className="text-gold">· 무료 요약 + 유료 심층 PDF</span> — 화면에서 먼저 살펴보고, 상세는 마켓
                주문 후 전달됩니다
              </li>
              <li>
                <span className="text-gold">· 생활 중심 풀이</span> — 어려운 용어보다 일정·관계·돈·습관으로 이어지는
                점검 포인트를 남깁니다
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="#reading"
                className="inline-flex touch-target items-center rounded-full bg-gold px-6 py-3 text-sm font-medium text-night sm:text-base"
              >
                무료운세 보기
              </a>
              <a
                href="#reading"
                className="inline-flex touch-target items-center rounded-full border border-gold/45 bg-gold/10 px-6 py-3 text-sm text-gold transition hover:border-gold hover:bg-gold/15 sm:text-base"
              >
                맞춤운세 신청하기
              </a>
              <button
                type="button"
                onClick={openQuickToday}
                className="inline-flex touch-target items-center rounded-full border border-white/20 px-5 py-3 text-sm text-mist transition hover:border-gold/40 hover:text-gold"
              >
                오늘의 운세 바로 보기
              </button>
              <YeonhwaGuideVideo videoId="welcome" />
            </div>
            {canQuickToday ? (
              <p className="mt-3 max-w-xl text-xs leading-5 text-mist/80 break-keep sm:text-sm sm:leading-6">
                이 기기에 기억해 둔 성명·출생정보가 있으면 재입력 없이 당일 운세를 새로 계산합니다. 서버에는
                저장되지 않습니다.
              </p>
            ) : null}
          </div>
          <div className="moon-drift relative mx-auto grid h-48 w-48 place-items-center sm:h-64 sm:w-64">
            <span className="absolute inset-6 rounded-full bg-gold/20 blur-2xl" />
            <span className="relative h-32 w-32 rounded-full bg-gradient-to-br from-cream via-gold to-gold-deep shadow-[0_0_80px_rgba(230,203,140,0.35)] sm:h-40 sm:w-40" />
            <span className="pointer-events-none absolute -bottom-1 text-[0.65rem] tracking-[0.2em] text-gold/80 sm:text-xs">
              보름달 · 금빛
            </span>
          </div>
        </section>

        <section id="details" className="scroll-mt-28" aria-label="제공 운세 안내">
          <p className="text-xs tracking-[0.28em] text-gold">천기노트가 다루는 흐름</p>
          <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">쉽게 확인하는 운세 구성</h2>
          <p className="section-copy mt-3 max-w-3xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
            아래에서 관심 있는 항목을 고르면 무료 입력·요약으로 이어집니다. 상세 심층 PDF는 결제·주문 후
            전달되며, 운세가 실제 미래나 특정 결과를 보장한다는 뜻은 아닙니다.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICE_OFFERS.map(([name, copy, href, tab]) => (
              <a
                key={name}
                href={href}
                onClick={(event) => handleOfferClick(event, tab)}
                className="offer-card rounded-2xl border border-gold/30 bg-gold/10 px-4 py-4 transition hover:border-gold"
              >
                <h2 className="font-serif text-lg text-gold">{name}</h2>
                <p className="mt-1 text-sm text-mist">{copy}</p>
              </a>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="무료 바로가기">
          {[
            ["오늘의 운세", "한국 표준시 기준 일진", "#today", openToday],
            ["연도·월별 운세", "원하는 해의 무료 요약", "#year-fortune", openYear],
            ["10년 세운", "무료 흐름 요약", "#reading", openTen],
            ["맞춤 요금제", "8,000·19,000·29,000·55,000원", "#reading", openShop],
          ].map(([name, copy, href, handler]) => (
            <a
              key={name}
              href={href}
              onClick={handler || undefined}
              className="offer-card rounded-2xl border border-white/10 bg-white/5 px-4 py-4 transition hover:border-gold/40"
            >
              <h2 className="font-serif text-lg text-gold">{name}</h2>
              <p className="mt-1 text-sm text-mist">{copy}</p>
            </a>
          ))}
        </section>

        <section id="year-fortune" className="scroll-mt-24 rounded-3xl border border-gold/30 bg-white/5 p-5 sm:p-7">
          <p className="text-xs tracking-[0.28em] text-gold">이런 분께 꼭 필요합니다</p>
          <h2 className="mt-2 font-serif text-3xl text-cream">고민을 고르면, 그해의 답이 열립니다</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-mist">
            원하는 연도를 고르면 한 해 핵심과 월별 한 줄 요약을 무료로 보여 드립니다. 월별 상세 풀이는 유료 맞춤 PDF(당근·크몽
            주문)에서 확인하세요. 어려운 한자 용어는 숨기고 생활 문장으로 풀어 드립니다.
          </p>
          <div className="mt-5 grid gap-3 lg:grid-cols-2">
            {[
              ["올해 이직이나 창업을 고민 중이신가요?", "일이 움직이기 쉬운 달과 속도를 늦출 달을 바로 보여 드립니다."],
              ["묶인 자금이 언제 풀릴지 답답하신가요?", "청구·정산·회수에 맞는 달을 쉬운 말로 짚어 드립니다."],
              ["사람 문제로 마음이 무거운가요?", "소개·대화·관계 정리가 수월한 달을 골라 드립니다."],
              ["몸과 일정이 자꾸 겹쳐 지치시나요?", "주의할 날짜와 쉬는 개운법을 달마다 적어 드립니다."],
            ].map(([question, preview]) => (
              <article key={question} className="rounded-2xl border border-white/10 bg-night/40 p-4">
                <p className="font-serif text-lg leading-7 text-cream">{question}</p>
                <p className="mt-2 text-sm leading-6 text-mist">{preview}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href="#reading" className="rounded-full border border-gold/40 px-4 py-2 text-sm text-gold">
                    미리보기
                  </a>
                  <button type="button" onClick={openYear} className="rounded-full bg-gold px-4 py-2 text-sm text-night">
                    운세 확인하기
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SCHOOLS.map(([name, copy]) => (
            <article key={name} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4">
              <h2 className="font-serif text-lg text-gold">{name}</h2>
              <p className="mt-1 text-sm text-mist">{copy}</p>
            </article>
          ))}
        </section>

        <ProductCompareTable />
        <SamplePreviewGallery />

        {hint ? <p className="rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold break-keep">{hint}</p> : null}
        <ReadingForm
          key={formKey}
          onSubmit={submit}
          onClear={clearPrivacy}
          initialSelf={rememberedSelf}
          initialRemember={Boolean(rememberedSelf)}
          onForgetMemory={handleForgetMemory}
          memoryNotice={memoryNotice}
        />
        {adminGate ? <AdminReportPanel form={lastForm} reading={reading} /> : null}
        {reading ? (
          <ReadingBoard
            key={`${reading.displayName}-${reading.chart.solarText}-${reading.chart.clock}-${reading.chart.yaja}-${reading.profile.status}-${reading.profile.role}`}
            reading={reading}
            requestedTab={requestedTab}
            requestId={requestId}
            onPartnerSubmit={updatePartner}
          />
        ) : null}
        {reading ? (
          <section
            id="thanks-guide"
            className="scroll-mt-24 rounded-3xl border border-gold/30 bg-gold/5 p-5 sm:p-6"
            aria-label="이용 감사 안내"
          >
            <p className="text-xs tracking-[0.22em] text-gold">연화 선생 · 마무리</p>
            <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">이용해 주셔서 감사합니다</h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-mist">
              무료 요약과 맞춤 구성 안내를 마치셨다면, 연화 선생의 감사 인사로 짧게 마무리해 보세요. 필요하면 언제든 다시
              명식을 입력해 흐름을 살펴보실 수 있습니다.
            </p>
            <div className="mt-4">
              <YeonhwaGuideVideo videoId="thanks" />
            </div>
          </section>
        ) : null}

        <ReviewsSection />

        <OrderLookup />
      </main>

      <div className="mobile-cta-bar no-print" role="navigation" aria-label="모바일 바로가기">
        <a
          href="#reading"
          className="inline-flex items-center justify-center rounded-full border border-gold/45 bg-gold/10 px-3 text-gold"
        >
          무료운세 보기
        </a>
        <a
          href="#reading"
          className="inline-flex items-center justify-center rounded-full bg-gold px-3 text-night"
        >
          맞춤운세 신청하기
        </a>
      </div>

      <footer className="border-t border-white/10 px-5 py-8 text-center text-xs leading-6 text-mist safe-pb">
        <p className="font-serif text-sm tracking-[0.18em] text-gold/90">{BUSINESS_INFO.brandName}</p>
        <p className="mt-2">본 서비스의 풀이는 참고용 안내이며, 의료·투자·법률 판단을 대신하지 않습니다.</p>
        <p className="mt-2 text-cream/85">{BUSINESS_INFO.pdfDeliveryNotice}</p>
        <nav className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-gold/90" aria-label="정책 안내">
          <a href="#terms" className="hover:text-gold">
            이용약관
          </a>
          <span aria-hidden="true">·</span>
          <a href="#privacy" className="hover:text-gold">
            개인정보처리방침
          </a>
          <span aria-hidden="true">·</span>
          <a href="#refund" className="hover:text-gold">
            환불 안내
          </a>
          <span aria-hidden="true">·</span>
          <a href="#contact" className="hover:text-gold">
            고객 문의처
          </a>
          <span aria-hidden="true">·</span>
          <a href="#business" className="hover:text-gold">
            사업자 정보
          </a>
        </nav>
        <div className="mx-auto mt-6 max-w-2xl space-y-4 text-left text-mist/90">
          <section id="business" className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <h2 className="text-sm text-gold">사업자 정보</h2>
            {verifiedBusinessRows().length > 0 ? (
              <dl className="mt-2 space-y-1">
                {verifiedBusinessRows().map((row) => (
                  <div key={row.key} className="flex flex-wrap gap-x-2">
                    <dt className="text-mist/70">{row.label}</dt>
                    <dd className="text-cream/90">{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-2 break-keep">{BUSINESS_INFO.unverifiedNotice}</p>
            )}
            <p className="mt-2 break-keep">{BUSINESS_INFO.inquiryChannels}</p>
          </section>
          <section id="terms" className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <h2 className="text-sm text-gold">이용약관</h2>
            <p className="mt-2">천기노트의 풀이와 리포트는 참고용 명리 안내이며, 특정 결과나 이익을 보장하지 않습니다.</p>
          </section>
          <section id="privacy" className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <h2 className="text-sm text-gold">개인정보처리방침</h2>
            <p className="mt-2 break-keep">
              입력하신 정보는 기본적으로 브라우저 화면에만 사용되며 서버에 자동 저장하지 않습니다. 고객이 ‘이 기기에 내
              정보 기억하기’에 동의한 경우에만, 한글·한자 성명과 출생정보(생년월일·생시·성별·생활환경 등)를 이 기기
              브라우저(localStorage)에 저장하며, 오늘·1년·10년 운세에서 같은 본인 정보로 불러옵니다. 성명·한자는
              서버로 전송·저장하지 않습니다. ‘가장 궁금한 한 가지’ 고민 문구와 무료 사주 PDF 내용은 자동 저장하지
              않습니다. 카카오톡·당근 등 인앱 브라우저에서도 저장을 시도할 수 있으나, 앱 종료·정책에 따라 유지되지
              않거나 삭제될 수 있습니다. 동의 철회·저장정보 삭제·모두 지우기로 언제든 지울 수 있습니다. 유료 심층
              PDF는 관리자 인증 후에만 생성되며, 공개 화면의 무료 요약·무료 PDF와 내용·분량이 다릅니다. 주문조회용
              본인 확인 값은 해시로만 저장되며, 조회 API는 본인 주문만 반환합니다.
            </p>
          </section>
          <section id="refund" className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <h2 className="text-sm text-gold">환불 안내</h2>
            <p className="mt-2">
              이 사이트에서는 카드·간편결제로 유료 PDF를 판매하지 않습니다. 크몽·당근 등 마켓에서 주문·결제한 경우의
              환불·취소는 해당 플랫폼 정책과 상품 안내를 따릅니다. 디지털 콘텐츠 특성상 단순 변심 환불이 제한될 수
              있으니 구매 전 상품 설명을 확인해 주세요.
            </p>
          </section>
          <section id="contact" className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <h2 className="text-sm text-gold">고객 문의처</h2>
            <p className="mt-2">{BUSINESS_INFO.inquiryChannels}</p>
            <p className="mt-2">{BUSINESS_INFO.pdfDeliveryNotice}</p>
          </section>
        </div>
      </footer>
    </div>
  );
}
