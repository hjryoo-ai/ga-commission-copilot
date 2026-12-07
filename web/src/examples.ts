// 화면 4 예시 질문 칩 6개(설계서 §8-4 v0.1.59 "선택한 데모 설계사의 골든 질문에서 추출" — 유형마다 하나 + 활성 answer 버전의 60문항 런 전부에서 통과한 문항 위주). 목록은 손으로 적지 않는다 —
// web/scripts/examples.mjs가 골든(evals/cases.jsonl)과 참조 런 통과 목록(web/scripts/examples.reference.json)에서 뽑아 쓴 examples.json을 읽는다. 시험(test/examples.test.ts)이
// "칩 ⊂ 골든 · 그 케이스의 설계사 = 칩을 보여 주는 설계사(규정 문항은 공통) · 설계사마다 6개 · 거부 기대·오답 유도 제외 · 산출물 = 지금 골든 + 참조 파일"을 본다.
// 이름 있는 가져오기 — Vite가 JSON의 다른 키($comment 등)를 번들에서 뺀다
import { agents } from "./examples.json";

export interface Example {
  id: string;
  question: string;
}

/** 데모 설계사 번호 → 칩 6개(골든 순서). */
export function examplesFor(demoNo: 1 | 2 | 3): readonly Example[] {
  return (agents as Record<string, { items: Example[] } | undefined>)[String(demoNo)]?.items ?? [];
}
