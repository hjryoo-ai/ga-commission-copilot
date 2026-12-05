// 공통 조각: 금액은 라벨과 함께만(상위 §6.2 — 라벨 없는 금액은 타입 오류), 상단 칩, 배지, 불러오기.
import { type DependencyList, type ReactNode, useEffect, useState } from "react";
import { type AsOf, type Me, NotFound, questionsLeft, Unauthenticated } from "./api";
import { DISCLAIMER } from "./disclaimer";
import { mmdd, won } from "./format";
import { navigate, paths } from "./router";

export function Amount({ value, label, big = false }: { value: number; label: string; big?: boolean }) {
  return (
    <span className={big ? "amount big" : "amount"}>
      <span className="num">{won(value)}</span> <span className="tag">{label}</span>
    </span>
  );
}

export function Badge({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "warn" | "crit" | "muted" }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

/** 검증 상태 배지(설계서 §8 화면 2) — Phase 2는 설명이 없다(explanation null). */
export const NoExplanation = () => <Badge tone="muted">설명 없음</Badge>;

/**
 * 상단 칩 자리 모양(설계서 §8 공통 — 레이아웃 밀림 방지). 칩마다 올 값과 같은 꼴(같은 글자 수 · 같은 종류의 글자, 흔한 값 중 가장 긴 것)을
 * data-ghost로 품고 CSS(::after — visibility: hidden · 높이 0)가 그 폭만큼 자리를 잡는다. 값이 오기 전 · 뒤 칩 폭이 글꼴과 무관하게 같아
 * 줄바꿈 위치가 바뀌지 않는다(CI 러너 한글 대체 글꼴에서 화면 1 밀림 0.2918 — 재푸시 런 47475837777). 숨긴 꼴은 보조 기술에 읽히지 않는다
 * (visibility: hidden), textContent에도 없다(가상 요소).
 */
export const CHIP_GHOST = {
  data: "기준 데이터 00-00 생성",
  agent: " · 데모 설계사 0",
  budget: "오늘 남은 질문 00회",
  prompt: "프롬프트 answer=v00",
} as const;

/**
 * 상단 칩 3개(설계서 §8 공통): 기준 데이터 · 오늘 남은 질문(v0.1.27 — /me budget) · 프롬프트 answer 버전. /me가 없으면(설계사 선택·불러오는 중) 뒤 두 칸은 자리만.
 * agent: 설계사 화면(Shell)이면 true — 값(asOf)이 오기 전부터 첫 칩이 " · 데모 설계사 N" 자리까지 잡는다.
 */
export function Chips({ asOf, generatedAt, me, agent = false }: { asOf?: AsOf; generatedAt?: string; me?: Me; agent?: boolean }) {
  const at = asOf?.generatedAt ?? generatedAt;
  const dataGhost = agent || asOf ? CHIP_GHOST.data + CHIP_GHOST.agent : CHIP_GHOST.data;
  return (
    <ul className="chips status" aria-label="데이터 상태">
      <li className="chip" data-testid="chip-data" data-ghost={dataGhost}>
        {at ? `기준 데이터 ${mmdd(at)} 생성` : "기준 데이터 확인 중"}
        {asOf ? ` · 데모 설계사 ${asOf.demoNo}` : ""}
      </li>
      {me?.budget ? (
        <li className={questionsLeft(me.budget) === 0 ? "chip warn" : "chip"} data-testid="chip-budget" data-ghost={CHIP_GHOST.budget}>
          오늘 남은 질문 {questionsLeft(me.budget)}회
        </li>
      ) : (
        <li className="chip placeholder" aria-disabled="true" data-ghost={CHIP_GHOST.budget}>
          오늘 남은 질문 —
        </li>
      )}
      {me?.promptVersions?.answer ? (
        <li className="chip" data-testid="chip-prompt" data-ghost={CHIP_GHOST.prompt}>
          프롬프트 answer={me.promptVersions.answer}
        </li>
      ) : (
        <li className="chip placeholder" aria-disabled="true" data-ghost={CHIP_GHOST.prompt}>
          프롬프트 —
        </li>
      )}
    </ul>
  );
}

export const Footer = () => <footer>{DISCLAIMER}</footer>;

export type Load<T> = { state: "loading" } | { state: "ok"; data: T } | { state: "notFound" } | { state: "error" };

/** 불러오기. 401이면 설계사 선택으로 보낸다(세션 없음·스트림 교체). */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList): Load<T> {
  const [s, setS] = useState<Load<T>>({ state: "loading" });
  useEffect(() => {
    let live = true;
    setS({ state: "loading" });
    load().then(
      (data) => live && setS({ state: "ok", data }),
      (e: unknown) => {
        if (!live) return;
        if (e instanceof Unauthenticated) navigate(paths.select(), true);
        else setS({ state: e instanceof NotFound ? "notFound" : "error" });
      },
    );
    return () => {
      live = false;
    };
  }, deps);
  return s;
}

export function Status({ s, empty = "찾을 수 없습니다" }: { s: Load<unknown>; empty?: string }) {
  if (s.state === "loading") return <p className="muted">불러오는 중…</p>;
  if (s.state === "notFound") return <p className="muted">{empty}</p>;
  if (s.state === "error") return <p className="muted">잠시 후 다시 시도하세요</p>;
  return null;
}
