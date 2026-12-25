import {
  KAKAO_CONSULT_HOURS,
  KAKAO_CONSULT_HOURS_NOTE,
  KAKAO_CONSULT_LEAD,
  PUBLIC_BUSINESS,
} from "../lib/publicBusiness.js";

function KakaoBubbleIcon({ className = "h-5 w-5" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M12 3.2C6.92 3.2 2.8 6.54 2.8 10.64c0 2.58 1.68 4.84 4.22 6.18-.13.48-.84 3.12-.87 3.32 0 0-.02.16.08.22.1.06.22.02.22.02.29-.04 3.36-2.2 3.89-2.57.54.08 1.1.12 1.66.12 5.08 0 9.2-3.34 9.2-7.44S17.08 3.2 12 3.2Z"
      />
    </svg>
  );
}

export function KakaoConsultHero() {
  return (
    <div className="mt-3 max-w-xl">
      <a
        href={PUBLIC_BUSINESS.kakaoChatUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="touch-target inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FEE500] px-4 py-3 text-sm font-medium text-black break-keep sm:px-5"
      >
        <KakaoBubbleIcon className="h-5 w-5 text-black" />
        카카오톡 상담하기
      </a>
      <p className="mt-2 text-xs leading-5 text-mist/90 break-keep">{KAKAO_CONSULT_LEAD}</p>
      <p className="mt-1 text-xs leading-5 text-mist/80 break-keep">
        상담시간 {KAKAO_CONSULT_HOURS}. {KAKAO_CONSULT_HOURS_NOTE}
      </p>
    </div>
  );
}

export function KakaoConsultFab() {
  return (
    <a
      href={PUBLIC_BUSINESS.kakaoChatUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="kakao-fab touch-target inline-flex items-center gap-2 rounded-full bg-[#FEE500] px-3 py-2.5 text-sm font-medium text-black shadow-lg shadow-black/40"
      aria-label={`카카오톡 상담하기. 상담시간 ${KAKAO_CONSULT_HOURS}. ${KAKAO_CONSULT_HOURS_NOTE}`}
    >
      <KakaoBubbleIcon className="h-5 w-5 shrink-0 text-black" />
      <span className="hidden sm:inline">카카오톡 상담</span>
      <span className="sm:hidden">상담</span>
    </a>
  );
}

export function KakaoConsultHours() {
  return (
    <p className="text-xs leading-5 text-mist/80 break-keep">
      상담시간 {KAKAO_CONSULT_HOURS}. {KAKAO_CONSULT_HOURS_NOTE}
    </p>
  );
}

export { KakaoBubbleIcon };
