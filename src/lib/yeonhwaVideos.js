/**
 * 연화 선생 안내 동영상 카탈로그.
 * 실제 파일은 public/videos/yeonhwa 에 두며, 모달을 열 때만 src를 연결한다.
 */
export const YEONHWA_VIDEOS = {
  welcome: {
    id: "welcome",
    src: "/videos/yeonhwa/welcome.mp4",
    title: "연화 선생 환영 인사",
    blurb: "천기노트에 오신 것을 환영합니다",
  },
  free: {
    id: "free",
    src: "/videos/yeonhwa/free.mp4",
    title: "무료 운세 이용 안내",
    blurb: "무료 요약 화면을 어떻게 보면 되는지 안내합니다",
  },
  premium: {
    id: "premium",
    src: "/videos/yeonhwa/premium.mp4",
    title: "유료 운세 상품 안내",
    blurb: "맞춤 구성과 요금제를 고르는 방법을 안내합니다",
  },
  input: {
    id: "input",
    src: "/videos/yeonhwa/input.mp4",
    title: "정보 입력 안내",
    blurb: "생년월일·사주 정보 입력 방법을 안내합니다",
  },
  payment: {
    id: "payment",
    src: "/videos/yeonhwa/payment.mp4",
    title: "결제·주문 안내",
    blurb: "마켓 주문과 결제 흐름을 안내합니다",
  },
  thanks: {
    id: "thanks",
    src: "/videos/yeonhwa/thanks.mp4",
    title: "마무리 감사 인사",
    blurb: "이용해 주셔서 감사합니다",
  },
};

export function getYeonhwaVideo(id) {
  return YEONHWA_VIDEOS[id] || null;
}
