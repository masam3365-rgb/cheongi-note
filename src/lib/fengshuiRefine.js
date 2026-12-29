/**
 * 풍수 개선형 — 주소·향 없으면 현장 풍수 확정 금지.
 * 운영 reading.fengshuiEngine 미변경.
 */

const NEED_SITE = ["주소 또는 대지 위치", "좌향(패철·실측)", "건물 층·주변 형세", "실내 평면"];

export function buildFengshuiRefine(chart, options = {}) {
  const house = options.house || null;
  const doors = options.qimenDoors || null;
  const hasFacing = Boolean(house?.facing);
  const hasAddress = Boolean(house?.address);
  const hasPlan = Boolean(house?.plan);
  const siteOk = hasFacing && hasAddress;

  const scopes = {
    xingshi: {
      label: "형세풍수",
      implemented: false,
      need: ["주변 산·물·도로 형세", "현장 사진 또는 답사"],
      note: "주소만으로는 형세를 확정하지 않음.",
    },
    liqi: {
      label: "이기풍수",
      implemented: false,
      need: ["패철 좌향", "층·문 위치"],
      note: "팔택·현공 전표 미수록. 임의 길방 생성 금지.",
    },
  };

  const modernLife = {
    label: "생활환경 참고(풍수 길흉·재물 보장 아님)",
    lines: [
      "현관은 신발이 막지 않게, 들어오는 빛은 가리지 않게 둡니다.",
      "침실은 머리맡에 큰 거울·강한 조명을 두지 않는 편이 편합니다.",
      "책상은 등이 출입구를 바로 보지 않게 두고, 창의 눈부심을 피합니다.",
    ],
  };

  if (!siteOk) {
    return {
      id: "fengshuiRefine",
      precise: false,
      kind: "no-site",
      xingshi: scopes.xingshi,
      liqi: scopes.liqi,
      needInput: NEED_SITE,
      note: "주소·좌향 없음. 현장 풍수 결과를 확정하지 않습니다. 사주 오행 소재 조언은 풍수 분석이 아닙니다.",
      saJuEnvironment: {
        used: false,
        note: "사주 용신 색·소재를 집 길흉으로 바꾸지 않음.",
      },
      qimenDoors: doors
        ? { usedAs: "동선 참고만", doors, wealthGuarantee: false }
        : null,
      facing: null,
      address: null,
      noGuarantee: "방위·색상·가구 배치는 재물·건강을 보장하지 않습니다.",
      modernLife,
      implemented: [],
      missing: ["형세 답사", "이기 좌향 패철", "실내 평면"],
    };
  }

  return {
    id: "fengshuiRefine",
    precise: false,
    kind: "facing-recorded",
    xingshi: scopes.xingshi,
    liqi: { ...scopes.liqi, recordedFacing: house.facing },
    needInput: hasPlan ? [] : ["실내 평면", "현장 답사"],
    note: "향·주소는 기록만. 패철 이기·형세 결론으로 바꾸지 않음.",
    facing: house.facing,
    address: house.address,
    saJuEnvironment: { used: false, note: "사주 오행과 집 방위를 맞추지 않음." },
    noGuarantee: "방위·색상·가구 배치는 재물·건강을 보장하지 않습니다.",
    modernLife: {
      ...modernLife,
      lines: [`입력 향 ${house.facing}은 기록입니다. 길방이라고 단정하지 않습니다.`, ...modernLife.lines],
    },
    implemented: ["좌향 기록"],
    missing: ["형세 답사", "현공·팔택 전표", "평면 분석"],
  };
}
