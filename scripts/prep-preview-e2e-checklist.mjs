/**
 * Preview 배포 후 수동 E2E 점검 체크리스트 출력.
 * 비밀값·운영 데이터를 읽거나 변경하지 않음.
 */
import {
  BLOB_ROOT_PRODUCTION,
  BLOB_ROOT_PREVIEW,
  resolveBlobStoreRoot,
  persistenceHint,
} from "../server/jsonBlobStore.mjs";

const expectedBusinessKeys = [
  "VITE_BUSINESS_TRADE_NAME",
  "VITE_BUSINESS_REPRESENTATIVE",
  "VITE_BUSINESS_REGISTRATION_NUMBER",
  "VITE_BUSINESS_ADDRESS",
  "VITE_BUSINESS_CONTACT",
];

const adminKeysPreview = ["ADMIN_PASSWORD", "ADMIN_SESSION_SECRET"];

console.log(
  JSON.stringify(
    {
      ok: true,
      blobRoots: {
        production: BLOB_ROOT_PRODUCTION,
        preview: BLOB_ROOT_PREVIEW,
        note: "운영 경로 이동·삭제·덮어쓰기 금지. Preview는 별도 경로만 사용.",
      },
      localResolveSample: (() => {
        delete process.env.VERCEL;
        delete process.env.VERCEL_ENV;
        return { resolve: resolveBlobStoreRoot(), hint: persistenceHint() };
      })(),
      beforePreviewDeploy: [
        "Vercel → Project → Settings → Environment Variables",
        "Preview 전용 ADMIN_PASSWORD 추가 (Production 값 변경 금지, Preview만 새 값)",
        "Preview 전용 ADMIN_SESSION_SECRET 추가 (Production과 다른 긴 난수)",
        "Preview: PREVIEW_BLOB_* 만 사용 (운영 BLOB_* 폴백 금지)",
        "Preview에 남은 운영 BLOB_* 는 Production만 남기고 Preview 범위 제거",
        "Vercel Deployment Protection: Preview Standard Protection 유지",
        "Production Deployment Protection/ADMIN/BLOB 값은 건드리지 않음",
      ],
      afterPreviewDeployTests: [
        "푸터 #business 에 사업자 5항목 표시 확인",
        "고객 신청 → 주문번호 자동 발급",
        "관리자 로그인(Preview ADMIN) → 주문 목록",
        "주문조회(주문번호+본인확인)",
        "후기 저장·공개 목록",
        "동시 신청 2건 → 충돌 없이 저장",
        "Redeploy 후 동일 주문번호 조회 유지 (dalbit-preview-store)",
        "Production 주문/후기가 Preview에 보이지 않는지 확인",
      ],
      businessEnvNames: expectedBusinessKeys,
      previewAdminEnvNames: adminKeysPreview,
      doNot: ["git push 승인 전", "Production 배포", "운영 Blob dalbit-store 삭제/이동", "운영 ADMIN 변경", "비밀값 로그 출력"],
    },
    null,
    2,
  ),
);
