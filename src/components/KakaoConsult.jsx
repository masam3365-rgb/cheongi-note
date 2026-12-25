import {
  KAKAO_CONSULT_HOURS,
  KAKAO_CONSULT_HOURS_NOTE,
  KAKAO_CONSULT_LEAD,
  KAKAO_CONSULT_PC_NOTE,
  KAKAO_CONSULT_SEARCH_NOTE,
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

function isMobileKakaoClient() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function androidKakaoIntent() {
  const fallback = encodeURIComponent(PUBLIC_BUSINESS.kakaoChatUrl);
  return `intent://plusfriend/chat/${PUBLIC_BUSINESS.kakaoChannelId}#Intent;scheme=kakaoplus;package=com.kakao.talk;S.browser_fallback_url=${fallback};end`;
}

/** 모바일은 카카오톡 앱 채팅방, 없으면 공식 웹 채팅 주소로 연결한다. PC는 카카오 웹 채팅을 연다. */
export function openKakaoConsult(event) {
  if (!isMobileKakaoClient()) return;
  event.preventDefault();
  if (/Android/i.test(navigator.userAgent)) {
    window.location.href = androidKakaoIntent();
    return;
  }
  window.location.href = PUBLIC_BUSINESS.kakaoAppChatUrl;
  window.setTimeout(() => {
    if (document.visibilityState === "visible") {
      window.location.href = PUBLIC_BUSINESS.kakaoChatUrl;
    }
  }, 1200);
}

export function KakaoConsultButton({ className = "" }) {
  return (
    <a
      href={PUBLIC_BUSINESS.kakaoChatUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={openKakaoConsult}
      className={`touch-target inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FEE500] px-4 py-3 text-sm font-medium text-black break-keep sm:px-5 ${className}`}
    >
      <KakaoBubbleIcon className="h-5 w-5 text-black" />
      카카오톡 상담하기
    </a>
  );
}

export function KakaoConsultNotes() {
  return (
    <>
      <p className="mt-2 text-xs leading-5 text-mist/90 break-keep">{KAKAO_CONSULT_LEAD}</p>
      <p className="mt-1 text-xs leading-5 text-mist/80 break-keep">
        상담시간 {KAKAO_CONSULT_HOURS}. {KAKAO_CONSULT_HOURS_NOTE}
      </p>
      <p className="mt-1 text-xs leading-5 text-mist/80 break-keep">{KAKAO_CONSULT_PC_NOTE}</p>
      <p className="mt-1 text-xs leading-5 text-mist/80 break-keep">
        {KAKAO_CONSULT_SEARCH_NOTE} 검색 아이디는{" "}
        <strong className="text-cream">{PUBLIC_BUSINESS.kakaoSearchId}</strong>입니다.
      </p>
    </>
  );
}

export function KakaoConsultHero() {
  return (
    <div className="min-w-0 w-full">
      <KakaoConsultButton />
      <KakaoConsultNotes />
    </div>
  );
}

export { KakaoBubbleIcon };
