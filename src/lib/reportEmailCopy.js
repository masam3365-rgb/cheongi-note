/** 관리자가 PDF를 직접 보낼 때 복사하는 제목·본문. 이 화면에서 메일을 발송하지 않는다. */
export const REPORT_EMAIL_SUBJECT = "[천기노트] 신청하신 맞춤 운세 보고서를 보내드립니다";

export function reviewWriteUrl() {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/#orders`;
  }
  return "https://dalbit-sajugwan.vercel.app/#orders";
}

export function reportEmailBody({ customerName, orderNumber, productLabel, reviewUrl = reviewWriteUrl() } = {}) {
  const name = String(customerName || "고객").trim() || "고객";
  const number = String(orderNumber || "").trim();
  const product = String(productLabel || "").trim();
  return [
    `${name}님, 안녕하세요.`,
    "신청하신 맞춤 운세 보고서를 보내드립니다.",
    "",
    `주문번호: ${number}`,
    `상품: ${product}`,
    "",
    "첨부된 PDF를 확인해 주세요.",
    "이용 후기는 결제와 PDF를 받은 뒤 아래 주소에서 주문번호와 본인 확인 정보로 작성할 수 있습니다.",
    reviewUrl,
    "",
    "문의: maeum25@naver.com",
    "천기노트 · 마음가는 마켓",
  ].join("\n");
}
