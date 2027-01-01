/**
 * 고객용 유료 PDF 최종 출력 전 명식·시각·지역 일관성.
 * 계산 공식을 바꾸지 않고, 입력과 출력의 모순만 막는다.
 */

import { reportNatalContext } from "./natalChartBoard.js";
import { resolveBirthPlace } from "./birthPlaces.js";

function westernPlaceImprecise(reading) {
  const place = reading?.western?.place || {};
  const label = String(reading?.notices?.birthPlaceLabel || place.label || "");
  return Boolean(place.imprecise || reading?.western?.placeImprecise || /상세 시·군|미확인/.test(label));
}

function strip(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fail(message) {
  const err = new Error(message);
  err.code = "REPORT_INTEGRITY";
  throw err;
}

function hourPillar(chart) {
  return (chart?.pillars || []).find((p) => p.label === "시주");
}

export function assertPaidReportIntegrity(reading, html) {
  const chart = reading?.chart;
  if (!chart) fail("명식 계산 결과가 없습니다. PDF를 만들지 않습니다.");
  const text = strip(html);
  const natal = reportNatalContext(chart);
  const hour = hourPillar(chart);

  if (chart.hourUnknown) {
    if (/출생시간\s*0?\d{1,2}:\d{2}/.test(text)) {
      fail("출생 시각이 미입력인데 PDF에 시각이 적혀 있습니다. 관리자에서 시·분을 확인하세요.");
    }
    if (
      hour?.gz &&
      new RegExp(`시주[^\\s]{0,8}${hour.gz}`).test(text.replace(/\s+/g, "")) &&
      !/시주미상|시주\(미상\)|시주는 미상/.test(html)
    ) {
      fail("출생 시각 미입력인데 시주 글자가 실제처럼 출력되었습니다. PDF를 차단합니다.");
    }
    if (hour?.gzKo && new RegExp(`네 기둥[^\\n]{0,80}${hour.gzKo}`).test(text)) {
      fail("출생 시각 미입력인데 정오 시주를 네 기둥처럼 적었습니다. PDF를 차단합니다.");
    }
    if (reading?.dangSaju && reading.dangSaju.hourUnknown !== true) {
      fail("당사주 시성이 시각 미입력과 맞지 않습니다. PDF를 차단합니다.");
    }
  } else {
    if (/출생시간 미입력|시각 미입력|시주미상/.test(text)) {
      fail("출생 시각이 있는데 PDF가 미입력으로 적혀 있습니다. 관리자에서 시·분을 확인하세요.");
    }
    const clock = String(chart.clock || "");
    if (!/^\d{2}:\d{2}$/.test(clock)) {
      fail("출생 시각이 있는데 명식 시각 형식이 올바르지 않습니다. PDF를 차단합니다.");
    }
    if (!text.includes(`출생시간 ${clock}`) && !text.includes(clock)) {
      fail("출생 시각이 PDF 표지에 반영되지 않았습니다. PDF를 차단합니다.");
    }
    if (reading?.dangSaju?.hourUnknown) {
      fail("출생 시각이 있는데 당사주 시성을 계산하지 않았습니다. PDF를 차단합니다.");
    }
  }

  const count = natal.count || chart.count || {};
  const sum = ["목", "화", "토", "금", "수"].reduce((n, k) => n + Number(count[k] || 0), 0);
  if (chart.hourUnknown && sum !== 6) {
    fail(`출생 시각 미입력인데 오행 합계가 ${sum}입니다. 연·월·일 여섯 글자만 세야 합니다.`);
  }
  if (!chart.hourUnknown && sum !== 8) {
    fail(`출생 시각이 있는데 오행 합계가 ${sum}입니다. 여덟 글자를 세야 합니다.`);
  }
  const countLine = text.match(/오행 개수 목\s*(\d+)[·,]\s*화\s*(\d+)[·,]\s*토\s*(\d+)[·,]\s*금\s*(\d+)[·,]\s*수\s*(\d+)/);
  if (countLine) {
    const shown = [1, 2, 3, 4, 5].reduce((n, i) => n + Number(countLine[i] || 0), 0);
    if (shown !== sum) fail("명식표 오행 개수와 본문 오행 개수가 다릅니다. PDF를 차단합니다.");
  }
  if (westernPlaceImprecise(reading) && /상승궁·하우스는 입력하신 출생지/.test(text) && /기준으로 계산했습니다/.test(text)) {
    fail("도 단위 출생지인데 상승궁·하우스를 계산한 것처럼 안내했습니다. PDF를 차단합니다.");
  }
  if (westernPlaceImprecise(reading) && /라 상세 시·군이 없습니다/.test(text)) {
    fail("도 단위 출생지 안내 문장이 어색합니다. PDF를 차단합니다.");
  }

  const label = natal.strengthLabel;
  if (label === "신강" && natal.strength?.strong === false) {
    fail("신강·신약 표시가 같은 기준에서 서로 다릅니다. PDF를 차단합니다.");
  }
  if (label === "신약" && natal.strength?.strong === true) {
    fail("신강·신약 표시가 같은 기준에서 서로 다릅니다. PDF를 차단합니다.");
  }

  const placeId = reading?.birthPlaceId || "";
  const place = resolveBirthPlace(placeId);
  if (/전남|전라남/.test(placeId) || place.id === "jeonnam") {
    if (/출생지 전주(?![\s·]*(상세|미확인))?/.test(text) && !/전남/.test(text)) {
      fail("전남을 전주로 바꿔 출력했습니다. PDF를 차단합니다.");
    }
  }
  if (place.imprecise && /전주\(경도/.test(text)) {
    fail("상세 시·군이 없는 전남 등을 전주 좌표로 출력했습니다. PDF를 차단합니다.");
  }

  const year = Number(reading?.yearFortune?.defaultYear || reading?.analysisYear || 2027);
  if (year === 2027) {
    const missingMonths = [];
    for (let m = 1; m <= 12; m += 1) {
      if (!new RegExp(`(^|[^0-9])${m}월`).test(text)) missingMonths.push(m);
    }
    if (missingMonths.length) {
      fail(`2027년 ${missingMonths.join("·")}월이 본문에 없습니다. PDF를 차단합니다.`);
    }
  }
}
