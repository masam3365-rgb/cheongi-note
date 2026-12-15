import { PUBLIC_BUSINESS } from "../lib/publicBusiness.js";

const linkClass = "break-all text-gold underline-offset-2 hover:underline";

export function EmailLink({ className = linkClass }) {
  return (
    <a href={PUBLIC_BUSINESS.mailHref} className={className}>
      {PUBLIC_BUSINESS.contactEmail}
    </a>
  );
}

export function PhoneLink({ className = linkClass }) {
  return (
    <a href={PUBLIC_BUSINESS.phoneHref} className={className}>
      {PUBLIC_BUSINESS.phone}
    </a>
  );
}

export default function BusinessFooter() {
  const business = PUBLIC_BUSINESS;
  return (
    <section id="business" className="mx-auto mt-6 max-w-2xl text-left" aria-label="사업자 정보">
      <p className="text-xs tracking-[0.22em] text-gold">{business.serviceName}</p>
      <h2 className="mt-1 font-serif text-lg text-cream">사업자 정보</h2>
      <p className="mt-2 text-sm text-cream">
        서비스명 {business.serviceName}
        <span className="text-mist"> · </span>
        상호 {business.tradeName}
      </p>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">대표자</dt>
          <dd className="mt-0.5 text-cream">{business.representative}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">개인정보 보호책임자</dt>
          <dd className="mt-0.5 text-cream">{business.privacyOfficer}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">사업자등록번호</dt>
          <dd className="mt-0.5 text-cream">{business.registrationNumber}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">통신판매업 신고번호</dt>
          <dd className="mt-0.5 break-keep text-cream">{business.mailOrderNumber}</dd>
        </div>
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs text-mist/70">사업장 주소</dt>
          <dd className="mt-0.5 break-keep text-cream">{business.address}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">전화</dt>
          <dd className="mt-0.5">
            <PhoneLink />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-mist/70">이메일</dt>
          <dd className="mt-0.5">
            <EmailLink />
          </dd>
        </div>
        <div className="min-w-0 sm:col-span-2">
          <dt className="text-xs text-mist/70">개인정보 보호 문의</dt>
          <dd className="mt-0.5">
            <EmailLink />
          </dd>
        </div>
      </dl>
    </section>
  );
}
