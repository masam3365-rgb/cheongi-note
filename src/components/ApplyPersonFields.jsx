import { hangulOnly } from "../lib/hanjaSuggest";
import { BIRTH_PLACES } from "../lib/birthPlaces";
import { ROLE_OPTIONS, STATUS_OPTIONS } from "../lib/profile.js";

const FIELD =
  "mt-1.5 w-full min-h-12 rounded-xl border border-white/15 bg-night/50 px-3 py-3 text-base text-cream outline-none transition focus-visible:border-gold/70";

function keepHanja(value) {
  return [...String(value || "")]
    .filter((ch) => /\p{Script=Han}/u.test(ch))
    .join("")
    .slice(0, 6);
}

export default function ApplyPersonFields({
  title,
  value,
  onChange,
  showHanja = false,
  showBirthPlace = false,
  showStatus = false,
  showRole = false,
}) {
  function setField(key, next) {
    onChange({ ...value, [key]: next });
  }

  function changeHangul(key, raw) {
    onChange({ ...value, [key]: hangulOnly(raw).slice(0, 5) });
  }

  const unknownTime = Boolean(value.unknownTime);

  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="font-serif text-xl text-gold">{title}</legend>

      <div className="space-y-3">
        <p className="text-xs tracking-[0.18em] text-gold">필수정보</p>
        <label className="block text-sm text-mist">
          한글 성
          <input
            className={FIELD}
            value={value.surname}
            autoComplete="family-name"
            lang="ko"
            onChange={(event) => changeHangul("surname", event.target.value)}
          />
        </label>
        <label className="block text-sm text-mist">
          한글 이름
          <input
            className={FIELD}
            value={value.given}
            autoComplete="given-name"
            lang="ko"
            onChange={(event) => changeHangul("given", event.target.value)}
          />
        </label>

        <div>
          <p className="text-sm text-mist">양력 또는 음력</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[
              ["solar", "양력"],
              ["lunar", "음력"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={value.calendar === id}
                className={`touch-target min-h-12 rounded-full px-4 py-3 text-sm ${
                  value.calendar === id ? "bg-gold text-night" : "border border-white/15 text-mist"
                }`}
                onClick={() => onChange({ ...value, calendar: id, leap: id === "solar" ? false : value.leap })}
              >
                {label}
              </button>
            ))}
          </div>
          {value.calendar === "lunar" ? (
            <label className="mt-2 flex min-h-12 items-center gap-3 text-sm text-mist">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={Boolean(value.leap)}
                onChange={(event) => setField("leap", event.target.checked)}
              />
              윤달
            </label>
          ) : null}
        </div>

        <label className="block text-sm text-mist">
          출생 연도
          <input
            className={FIELD}
            inputMode="numeric"
            value={value.year}
            onChange={(event) => setField("year", event.target.value)}
          />
        </label>
        <label className="block text-sm text-mist">
          출생 월
          <input
            className={FIELD}
            inputMode="numeric"
            value={value.month}
            onChange={(event) => setField("month", event.target.value)}
          />
        </label>
        <label className="block text-sm text-mist">
          출생 일
          <input
            className={FIELD}
            inputMode="numeric"
            value={value.day}
            onChange={(event) => setField("day", event.target.value)}
          />
        </label>

        <label className="flex min-h-12 items-start gap-3 text-sm leading-6 text-mist">
          <input
            type="checkbox"
            className="mt-1 h-5 w-5"
            checked={unknownTime}
            onChange={(event) =>
              onChange({
                ...value,
                unknownTime: event.target.checked,
                hour: event.target.checked ? "" : value.hour,
                minute: event.target.checked ? "" : value.minute,
              })
            }
          />
          <span>출생시간을 모릅니다. 시간대별 세부 풀이는 참고용으로 안내됩니다.</span>
        </label>
        {!unknownTime ? (
          <>
            <label className="block text-sm text-mist">
              출생 시
              <input
                className={FIELD}
                inputMode="numeric"
                value={value.hour}
                onChange={(event) => onChange({ ...value, hour: event.target.value, unknownTime: false })}
              />
            </label>
            <label className="block text-sm text-mist">
              출생 분
              <input
                className={FIELD}
                inputMode="numeric"
                value={value.minute}
                onChange={(event) => setField("minute", event.target.value)}
              />
            </label>
            {String(value.hour) === "23" || String(value.hour) === "0" ? (
              <label className="flex min-h-12 items-start gap-3 text-sm leading-6 text-mist">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  checked={Boolean(value.yaja)}
                  onChange={(event) => setField("yaja", event.target.checked)}
                />
                <span>야자시 적용. 밤 11시부터 자정 전까지의 일주를 다음 날로 넘깁니다.</span>
              </label>
            ) : null}
          </>
        ) : null}

        <label className="block text-sm text-mist">
          성별
          <select className={FIELD} value={value.gender} onChange={(event) => setField("gender", event.target.value)}>
            <option value="">선택</option>
            <option value="female">여성</option>
            <option value="male">남성</option>
          </select>
        </label>
      </div>

      {showHanja || showBirthPlace || showStatus || showRole ? (
        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs tracking-[0.18em] text-gold">선택정보</p>
          {showHanja ? (
            <>
              <p className="text-xs leading-5 text-mist break-keep">
                성명학 풀이에는 한자 이름이 있으면 획수·오행을 더 정확히 봅니다. 비워 두면 한글 이름만으로 풀이합니다.
              </p>
              <label className="block text-sm text-mist">
                한자 성
                <input
                  className={FIELD}
                  value={value.surnameHanja}
                  lang="zh"
                  onChange={(event) => setField("surnameHanja", keepHanja(event.target.value))}
                />
              </label>
              <label className="block text-sm text-mist">
                한자 이름
                <input
                  className={FIELD}
                  value={value.givenHanja}
                  lang="zh"
                  onChange={(event) => setField("givenHanja", keepHanja(event.target.value))}
                />
              </label>
            </>
          ) : null}
          {showBirthPlace ? (
            <>
              <p className="text-xs leading-5 text-mist break-keep">
                출생지는 서양 점성학의 상승궁·하우스 참고 계산에 쓰입니다. 비워 두면 서울 기준으로 안내합니다.
              </p>
              <label className="block text-sm text-mist">
                출생지
                <select
                  className={FIELD}
                  value={value.birthPlaceId || ""}
                  onChange={(event) => setField("birthPlaceId", event.target.value)}
                >
                  <option value="">미선택 · 서울 근사(참고)</option>
                  {BIRTH_PLACES.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : null}
          {showStatus ? (
            <label className="block text-sm text-mist">
              결혼 여부
              <select className={FIELD} value={value.status || ""} onChange={(event) => setField("status", event.target.value)}>
                <option value="">선택 안 함</option>
                {STATUS_OPTIONS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {showRole ? (
            <label className="block text-sm text-mist">
              직업 상태
              <select className={FIELD} value={value.role || ""} onChange={(event) => setField("role", event.target.value)}>
                {ROLE_OPTIONS.map(([id, label]) => (
                  <option key={id || "general"} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
    </fieldset>
  );
}
