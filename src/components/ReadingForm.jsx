import { useEffect, useRef, useState } from "react";
import { BIRTH_PLACES } from "../lib/birthPlaces";
import {
  clearBirthMemory,
  isStorageReliable,
  loadBirthMemory,
  storageCautionMessage,
} from "../lib/birthMemory.js";
import { ROLE_OPTIONS, STATUS_OPTIONS } from "../lib/profile.js";
import { optionalHanjaPair } from "../lib/publicPerson.js";
import PersonFields from "./PersonFields";
import YeonhwaGuideVideo from "./YeonhwaGuideVideo";

export function emptyPerson() {
  return {
    surname: "",
    given: "",
    surnameHanja: "",
    givenHanja: "",
    calendar: "solar",
    leap: false,
    year: "",
    month: "",
    day: "",
    hour: "",
    minute: "",
    gender: "",
    yaja: false,
    status: "",
    role: "",
    birthPlaceId: "",
  };
}

export default function ReadingForm({
  onSubmit,
  onClear,
  initialSelf = null,
  initialRemember = false,
  onForgetMemory,
  memoryNotice = "",
  focusYear = null,
  onDraftChange = null,
}) {
  const [self, setSelf] = useState(() => ({ ...emptyPerson(), ...(initialSelf || {}) }));
  const [withPartner, setWithPartner] = useState(false);
  const [partner, setPartner] = useState(emptyPerson);
  const [concern, setConcern] = useState("");
  const [remember, setRemember] = useState(Boolean(initialRemember));
  const [error, setError] = useState("");
  const [localNotice, setLocalNotice] = useState("");
  const caution = storageCautionMessage();
  const hasMemory = Boolean(loadBirthMemory());
  // 저장 메모리로 초기 시드만 하고, 이후 사용자 편집을 initialSelf로 덮어쓰지 않음
  const seededFromMemory = useRef(Boolean(initialSelf));

  useEffect(() => {
    if (!initialSelf || seededFromMemory.current) return;
    setSelf({ ...emptyPerson(), ...initialSelf });
    seededFromMemory.current = true;
  }, [initialSelf]);

  useEffect(() => {
    setRemember(Boolean(initialRemember));
  }, [initialRemember]);

  useEffect(() => {
    onDraftChange?.({
      ...self,
      concern: concern.trim().slice(0, 500),
      partner: withPartner ? partner : null,
    });
  }, [self, partner, concern, withPartner, onDraftChange]);

  function submit(event) {
    event.preventDefault();
    setError("");
    setLocalNotice("");
    try {
      const selfHanja = optionalHanjaPair(self.surname, self.given, self.surnameHanja, self.givenHanja);
      const partnerHanja = optionalHanjaPair(
        partner.surname,
        partner.given,
        partner.surnameHanja,
        partner.givenHanja,
      );
      const payload = {
        ...self,
        ...selfHanja,
        minute: self.minute === "" ? "0" : self.minute,
        concern: concern.trim().slice(0, 500),
        partner: withPartner
          ? { ...partner, ...partnerHanja, minute: partner.minute === "" ? "0" : partner.minute }
          : null,
        rememberBirth: remember,
      };
      onSubmit(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "명식을 풀지 못했습니다.");
    }
  }

  function clearAll() {
    setSelf(emptyPerson());
    setPartner(emptyPerson());
    setWithPartner(false);
    setConcern("");
    setRemember(false);
    setError("");
    setLocalNotice("");
    onClear?.();
  }

  function forgetSaved() {
    const result = clearBirthMemory();
    setRemember(false);
    setLocalNotice(result.ok ? "이 기기에 저장된 개인정보(성명·출생정보)를 삭제했습니다." : result.message || "삭제에 실패했습니다.");
    onForgetMemory?.();
  }

  return (
    <form id="reading" onSubmit={submit} className="min-w-0 scroll-mt-24 rounded-3xl border border-white/10 bg-ink/80 p-4 shadow-2xl shadow-black/30 sm:p-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs tracking-[0.28em] text-gold/80">출생 정보 입력</p>
          <h2 className="mt-2 break-words-tight font-serif text-2xl text-cream sm:text-3xl">생년월일시 입력</h2>
          <div className="mt-3">
            <YeonhwaGuideVideo videoId="input" />
          </div>
        </div>
        <p className="max-w-sm text-sm leading-6 text-mist break-keep">
          정확한 사주와 운세 풀이를 위해 아래 정보를 입력해 주세요. 값을 바꾼 뒤 다시 풀면 사주명식·오행·십성·대운·세운이
          새 출생정보에 맞게 다시 계산됩니다. 이름·한자는 서버에 보내지 않으며, 동의한 경우에만 이 기기에 남깁니다.
        </p>
      </div>
      {focusYear ? (
        <p className="mb-5 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm leading-6 text-gold break-keep">
          생년월일·성별·생활환경을 입력하면 {focusYear}년 무료운세가 바로 열립니다. 이름은 비워도 됩니다.
        </p>
      ) : null}
      <PersonFields title="본인" nameOptional value={self} onChange={setSelf} />
      <details className="mt-5 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
        <summary className="cursor-pointer select-none text-sm text-gold">서양 점성술 옵션 · 출생지(선택)</summary>
        <p className="mt-3 text-xs leading-6 text-mist break-keep">
          상승궁·하우스 근사에만 쓰입니다. 비우면 <span className="text-cream">서울</span> 기준으로 참고 계산하며, 기본
          출생 정보 입력은 그대로입니다.
        </p>
        <label className="mt-3 block space-y-1.5 text-sm text-mist">
          태어난 지역
          <select
            className="w-full min-h-11 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-base text-cream sm:min-h-0 sm:py-2.5 sm:text-sm"
            value={self.birthPlaceId || ""}
            onChange={(event) => setSelf({ ...self, birthPlaceId: event.target.value })}
          >
            <option value="">미선택 · 서울 근사(참고)</option>
            {BIRTH_PLACES.map((place) => (
              <option key={place.id} value={place.id}>
                {place.name}
              </option>
            ))}
          </select>
        </label>
      </details>
      <fieldset className="mt-6 space-y-3">
        <legend className="text-sm text-gold">운세 보기 전, 지금의 자리</legend>
        <div className="flex flex-wrap gap-2">
          {STATUS_OPTIONS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={self.status === id}
              className={`touch-target rounded-full px-4 py-2.5 text-sm ${self.status === id ? "bg-gold text-night" : "border border-white/15 text-mist"}`}
              onClick={() => setSelf({ ...self, status: id })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {ROLE_OPTIONS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={self.role === id}
              className={`touch-target rounded-full px-4 py-2.5 text-sm ${self.role === id ? "bg-gold text-night" : "border border-white/15 text-mist"}`}
              onClick={() => setSelf({ ...self, role: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 block space-y-2 text-sm text-mist">
        <span className="text-gold">가장 궁금한 한 가지 <span className="text-mist/80">(선택 · 최대 500자)</span></span>
        <textarea
          className="min-h-[6.5rem] w-full rounded-2xl border border-white/10 bg-white/5 px-3 py-3 text-base text-cream sm:text-sm"
          maxLength={500}
          value={concern}
          onChange={(event) => setConcern(event.target.value.slice(0, 500))}
          placeholder="예: 올해 이직이 맞을지, 재물 흐름이 궁금합니다."
        />
        <span className="block text-xs leading-5 text-mist/80 break-keep">
          저장하지 않습니다. 기존 계산·주제와 맞으면 맞춤 조언만 보여 드리며, 맞지 않으면 임의 예언을 만들지 않습니다.
          {concern ? ` · ${concern.length}/500` : ""}
        </span>
      </label>

      <div className="mt-6 rounded-2xl border border-gold/25 bg-gold/5 px-4 py-4">
        <label className="flex items-start gap-3 text-sm leading-6 text-cream">
          <input
            type="checkbox"
            className="mt-1"
            checked={remember}
            onChange={(event) => {
              const next = event.target.checked;
              setRemember(next);
              if (!next && loadBirthMemory()) {
                const result = clearBirthMemory();
                setLocalNotice(
                  result.ok
                    ? "저장 동의를 철회해 저장된 개인정보를 모두 삭제했습니다."
                    : result.message || "삭제에 실패했습니다.",
                );
                onForgetMemory?.();
              }
            }}
          />
          <span className="break-keep">
            이 기기에 내 정보 기억하기
            <span className="mt-1 block text-xs text-mist">
              기본은 미선택입니다. 동의하면 한글·한자 성명과 생년월일·생시·성별·생활환경을 이 기기
              브라우저(localStorage)에만 저장합니다. 서버로는 전송·저장되지 않으며, 오늘·1년·10년 운세에 같은 본인
              정보로 불러옵니다.
            </span>
          </span>
        </label>
        {caution ? <p className="mt-3 text-xs leading-5 text-gold/90 break-keep">{caution}</p> : null}
        {!isStorageReliable() && remember ? (
          <p className="mt-2 text-xs leading-5 text-mist break-keep">
            지금 환경에서는 저장이 불안정할 수 있습니다. 체크해도 다음에 불러오지 못할 수 있습니다.
          </p>
        ) : null}
        {hasMemory ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={forgetSaved}
              className="touch-target rounded-full border border-white/20 px-4 py-2 text-xs text-mist hover:border-gold/40 hover:text-gold"
            >
              저장된 개인정보 삭제
            </button>
            <p className="self-center text-[11px] text-mist/80 break-keep">
              동의를 끄거나 삭제하면 저장된 성명·출생정보가 모두 지워집니다. 수정 후 다시 풀이하면서 기억하기를 켜 주세요.
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-8 border-t border-white/10 pt-6">
        <label className="flex items-center gap-3 text-sm text-cream">
          <input type="checkbox" checked={withPartner} onChange={(event) => setWithPartner(event.target.checked)} />
          궁합을 볼 상대가 있습니다
        </label>
        {withPartner ? (
          <div className="mt-5">
            <PersonFields title="상대" value={partner} onChange={setPartner} />
          </div>
        ) : null}
      </div>
      {error ? <p className="mt-5 rounded-2xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm text-rose break-keep">{error}</p> : null}
      {memoryNotice || localNotice ? (
        <p className="mt-5 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold break-keep">
          {localNotice || memoryNotice}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="submit" className="w-full rounded-full bg-gold px-6 py-3 font-medium text-night transition hover:bg-gold-deep sm:w-auto">
          {focusYear ? `${focusYear}년 무료운세 보기` : "내 흐름 무료 요약 보기"}
        </button>
        <button
          type="button"
          onClick={clearAll}
          className="w-full rounded-full border border-white/20 px-6 py-3 text-sm text-mist transition hover:border-gold/40 hover:text-gold sm:w-auto"
        >
          입력·결과 모두 지우기
        </button>
      </div>
      <p className="mt-3 text-xs leading-5 text-mist break-keep">
        동의하신 경우에만 성명·한자·출생정보가 이 기기 브라우저(localStorage)에 남으며, 서버에는 자동 저장하지
        않습니다. 동의 철회·삭제 시 저장된 개인정보는 모두 삭제됩니다.
      </p>
    </form>
  );
}
