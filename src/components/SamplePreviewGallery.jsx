import { useMemo, useState } from "react";
import { SAMPLE_TOPICS } from "../lib/sampleCatalog.js";

const ZOOM_STEPS = [100, 125, 150, 175, 200];

/**
 * 실제 풀이 HTML 견본 — 모바일 확대·주제 전환.
 */
export default function SamplePreviewGallery() {
  const [topicId, setTopicId] = useState(SAMPLE_TOPICS[0].id);
  const [zoom, setZoom] = useState(100);
  const topic = useMemo(
    () => SAMPLE_TOPICS.find((item) => item.id === topicId) || SAMPLE_TOPICS[0],
    [topicId],
  );
  const scale = zoom / 100;

  return (
    <section
      id="samples"
      className="scroll-mt-28 rounded-3xl border border-gold/30 bg-white/5 p-5 sm:p-7"
      aria-label="PDF 풀이 견본"
    >
      <p className="text-xs tracking-[0.28em] text-gold">결제 전 미리보기</p>
      <h2 className="mt-2 font-serif text-2xl text-cream sm:text-3xl">실제 풀이 견본</h2>
      <p className="section-copy mt-3 max-w-3xl text-sm leading-7 text-mist sm:text-base sm:leading-8">
        가상 인물(김서연 샘플)로 생성한 결과입니다. 실제 고객 개인정보는 포함되지 않습니다. 스마트폰에서는 확대
        버튼을 눌러 글자를 키운 뒤 좌우·상하로 밀어 읽으세요.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {SAMPLE_TOPICS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={topicId === item.id}
            onClick={() => setTopicId(item.id)}
            className={`touch-target rounded-full px-3.5 py-2 text-sm ${
              topicId === item.id
                ? "bg-gold text-night"
                : "border border-white/15 text-mist hover:border-gold/40 hover:text-gold"
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-xl text-cream">{topic.title}</h3>
          <p className="mt-1 text-sm leading-6 text-mist">{topic.blurb}</p>
          <p className="mt-1 text-xs text-gold/80">{topic.note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="확대">
          <button
            type="button"
            className="touch-target rounded-full border border-gold/40 px-3 py-2 text-sm text-gold"
            onClick={() => setZoom((z) => Math.max(100, z - 25))}
          >
            축소
          </button>
          <span className="min-w-[3.5rem] text-center text-sm text-cream">{zoom}%</span>
          <button
            type="button"
            className="touch-target rounded-full border border-gold/40 px-3 py-2 text-sm text-gold"
            onClick={() => setZoom((z) => Math.min(200, z + 25))}
          >
            확대
          </button>
          <div className="flex flex-wrap gap-1">
            {ZOOM_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => setZoom(step)}
                className={`rounded-full px-2.5 py-1.5 text-xs ${
                  zoom === step ? "bg-gold/20 text-gold" : "text-mist/80 hover:text-gold"
                }`}
              >
                {step}%
              </button>
            ))}
          </div>
          <a
            href={topic.href}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target inline-flex items-center rounded-full bg-gold px-4 py-2 text-sm font-medium text-night"
          >
            새 탭에서 열기
          </a>
        </div>
      </div>

      <div className="mt-4 overflow-auto rounded-2xl border border-gold/25 bg-[#f7f1e6] shadow-inner">
        <div
          className="origin-top-left"
          style={{
            width: `${100 / scale}%`,
            height: `${Math.round(70 / scale)}vh`,
            minHeight: `${Math.round(520 / scale)}px`,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <iframe
            key={topic.href}
            title={`${topic.title} 견본`}
            src={topic.href}
            className="h-full w-full border-0 bg-[#f7f1e6]"
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}
