/**
 * 홈페이지 푸터 사업자·정책 정보.
 * 확인되지 않은 상호·대표·등록번호·주소는 임의로 채우지 않음(null).
 * 확인된 항목만 verified / VITE_BUSINESS_* 환경변수로 넣는다.
 *
 * Vite 환경변수(빌드 시, 공개 표기용 — 비밀값 넣지 말 것):
 *   VITE_BUSINESS_TRADE_NAME
 *   VITE_BUSINESS_REPRESENTATIVE
 *   VITE_BUSINESS_REGISTRATION_NUMBER
 *   VITE_BUSINESS_ADDRESS
 *   VITE_BUSINESS_CONTACT
 */
function envOrNull(key) {
  try {
    const v = import.meta.env?.[key];
    const s = String(v || "").trim();
    return s || null;
  } catch {
    return null;
  }
}

const fromEnv = {
  tradeName: envOrNull("VITE_BUSINESS_TRADE_NAME"),
  representative: envOrNull("VITE_BUSINESS_REPRESENTATIVE"),
  registrationNumber: envOrNull("VITE_BUSINESS_REGISTRATION_NUMBER"),
  address: envOrNull("VITE_BUSINESS_ADDRESS"),
  contact: envOrNull("VITE_BUSINESS_CONTACT"),
};

export const BUSINESS_INFO = {
  brandName: "천기노트",
  /** 확인된 사업자 등록 정보만. 코드 기본값은 null, 확인본은 env로 주입 */
  verified: {
    tradeName: fromEnv.tradeName,
    representative: fromEnv.representative,
    registrationNumber: fromEnv.registrationNumber,
    address: fromEnv.address,
    contact: fromEnv.contact,
  },
  /** 서비스 안내(사실 확인된 운영 정책 문구) */
  pdfDeliveryNotice: "입금(결제) 확인 후 통상 24시간 이내에 맞춤 PDF를 전달합니다.",
  inquiryChannels: "문의는 당근 채팅 또는 크몽 메시지 등 이용 중이신 주문 채널로 남겨 주세요.",
  unverifiedNotice:
    "사업자등록번호·대표자·사업장 주소 등 법정 고지 항목은 확인된 내용만 표시합니다. 확인 전 항목은 기재하지 않습니다. 확인본이 있으면 VITE_BUSINESS_* 환경변수로만 입력하세요.",
};

export function verifiedBusinessRows() {
  const { verified } = BUSINESS_INFO;
  const rows = [
    { key: "tradeName", label: "상호", value: verified.tradeName },
    { key: "representative", label: "대표자", value: verified.representative },
    { key: "registrationNumber", label: "사업자등록번호", value: verified.registrationNumber },
    { key: "address", label: "사업장 주소", value: verified.address },
    { key: "contact", label: "고객 문의처", value: verified.contact },
  ];
  return rows.filter((row) => Boolean(row.value));
}
