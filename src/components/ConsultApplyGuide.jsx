import { EmailLink, PhoneLink } from "./BusinessFooter";
import { KakaoConsultButton, openKakaoConsult } from "./KakaoConsult";
import { DAANGN_PAYMENT_NOTICE, HOMEPAGE_PAYMENT_NOTICE } from "../lib/paymentPolicy.js";
import {
  KAKAO_CONSULT_HOURS,
  KAKAO_CONSULT_HOURS_NOTE,
  KAKAO_CONSULT_LEAD,
  PDF_DELIVERY_NOTICE,
  PUBLIC_BUSINESS,
} from "../lib/publicBusiness.js";

const DAANGN_STEPS = [
  "당근 채팅으로 ‘사주신청’을 보냅니다.",
  "원하는 상품을 고릅니다.",
  "당근에서 허용하는 결제 방법을 안내받습니다.",
  "사주 분석에 필요한 신청정보를 전달합니다.",
  "관리자가 주문을 등록하고 결제를 확인합니다.",
  "기존 분석 프로그램으로 사주를 분석합니다.",
  "맞춤 운세 PDF를 만듭니다.",
  "결제와 필수 신청정보 접수 후 24시간 이내에 이메일로 PDF를 보냅니다.",
];

export default function ConsultApplyGuide() {
  return (
    <section id="consult" className="scroll-mt-24 min-w-0 rounded-3xl border border-gold/30 bg-white/5 p-4 sm:p-7">
      <p className="text-xs tracking-[0.22em] text-gold">상담 및 신청 문의</p>
      <h2 className="mt-2 break-keep font-serif text-2xl text-cream sm:text-3xl">전화·이메일·당근 채팅으로 문의하세요</h2>
      <p className="mt-3 max-w-3xl text-sm leading-7 text-mist break-keep">
        홈페이지 신청이 어렵거나 당근에서 보신 고객은 아래 방법으로 상담을 시작할 수 있습니다. 회원가입은 필요하지
        않습니다.
      </p>
      <ul className="mt-4 space-y-1 text-sm text-cream">
        <li>
          전화: <PhoneLink />
        </li>
        <li>
          이메일: <EmailLink />
        </li>
        <li>
          카카오톡:{" "}
          <a
            href={PUBLIC_BUSINESS.kakaoChatUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={openKakaoConsult}
            className="text-gold underline-offset-2 hover:underline"
          >
            공식 상담 채널
          </a>
          <span className="text-mist"> · 검색 아이디 {PUBLIC_BUSINESS.kakaoSearchId}</span>
        </li>
      </ul>

      <div className="mt-5 rounded-2xl border border-[#FEE500]/40 bg-[#FEE500]/10 p-4">
        <h3 className="font-serif text-lg text-cream">카카오톡 상담</h3>
        <p className="mt-2 text-sm leading-7 text-mist break-keep">{KAKAO_CONSULT_LEAD}</p>
        <p className="mt-2 text-sm leading-7 text-cream break-keep">
          상담시간 {KAKAO_CONSULT_HOURS}. {KAKAO_CONSULT_HOURS_NOTE}
        </p>
        <p className="mt-2 text-sm leading-7 text-mist break-keep">
          PC에서는 카카오 로그인이 필요할 수 있습니다. 카카오 안내에 따라 로그인한 뒤 상담을 이어가 주세요. 연결이
          어려우면 카카오톡에서 ‘{PUBLIC_BUSINESS.kakaoSearchId}’를 검색해 주세요.
        </p>
        <KakaoConsultButton className="mt-3" />
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 bg-night/30 p-4">
        <h3 className="font-serif text-lg text-gold">당근 채팅 신청</h3>
        <p className="mt-2 text-sm leading-7 text-mist break-keep">
          당근 채팅으로 <strong className="text-cream">사주신청</strong>이라고 보내 주시면 상담을 시작합니다. 홈페이지
          회원가입이나 같은 정보의 반복 입력을 요구하지 않습니다.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-7 text-cream">
          {DAANGN_STEPS.map((step) => (
            <li key={step} className="break-keep">
              {step}
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm leading-7 text-gold break-keep">{DAANGN_PAYMENT_NOTICE}</p>
      </div>

      <p className="mt-4 text-sm leading-7 text-mist break-keep">{HOMEPAGE_PAYMENT_NOTICE}</p>
      <p className="mt-2 text-sm leading-7 text-gold break-keep">{PDF_DELIVERY_NOTICE}</p>
    </section>
  );
}
