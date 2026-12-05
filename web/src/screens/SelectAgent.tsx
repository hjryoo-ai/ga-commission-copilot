// 화면 1 설계사 선택(설계서 §8-1): 데모 설계사 3명 카드 + 한 줄 설명 + "이 데모가 하지 않는 것".
import { useState } from "react";
import { api, type DemoAgentCard } from "../api";
import { Link, navigate, paths } from "../router";
import { Chips, Footer, useLoad } from "../ui";

/** 데모 설계사 수(설계서 §8-1 — 카드 3장으로 고정). 응답 전 · 실패 때도 같은 자리를 차지해 아래 상자가 밀리지 않게 한다. */
const DEMO_COUNT = 3;
const BLANK = "\u00a0";

export function SelectAgent() {
  const s = useLoad(() => api.demoAgents(), []);
  const [busy, setBusy] = useState<number | null>(null);

  const pick = async (card: DemoAgentCard) => {
    setBusy(card.demoNo);
    try {
      await api.session(card.demoNo);
      navigate(paths.statement());
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <header>
        <Chips generatedAt={s.state === "ok" ? s.data.generatedAt : undefined} />
        <h1>GA 수수료 설명 코파일럿</h1>
        <p className="lead">가상 GA의 수수료 명세·한도 원장을 보고, 금액이 왜 그렇게 나왔는지 근거와 함께 읽는 데모입니다.</p>
      </header>
      <main>
        <h2>데모 설계사 선택</h2>
        {s.state !== "ok" && (
          // 자리 표시: 진짜 카드와 같은 마크업 · 클래스(줄 수 같음) — 응답 전 · 실패 때 레이아웃 밀림(CLS)을 막는다(Lighthouse 예비 측정 0.241)
          <ul className="cards" aria-busy={s.state === "loading"}>
            {Array.from({ length: DEMO_COUNT }, (_, i) => (
              <li key={i}>
                <button type="button" className="card agent placeholder" data-testid="demo-agent-placeholder" disabled>
                  <span className="demo-no">데모 설계사 {i + 1}</span>
                  <strong>{i > 0 ? BLANK : s.state === "loading" ? "불러오는 중…" : "잠시 후 다시 시도하세요"}</strong>
                  <span className="meta">{BLANK}</span>
                  <span className="case">{BLANK}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {s.state === "ok" && (
          <ul className="cards">
            {s.data.items.map((c) => (
              <li key={c.demoNo}>
                <button type="button" className="card agent" data-testid={`demo-agent-${c.demoNo}`} disabled={busy !== null} onClick={() => void pick(c)}>
                  <span className="demo-no">데모 설계사 {c.demoNo}</span>
                  <strong>{c.agentName ?? "이름 없음"}</strong>
                  <span className="meta">
                    {[c.grade, c.orgPath].filter(Boolean).join(" · ")} · 계약 {c.contractCount}건
                  </span>
                  <span className="case">{c.cardLabel}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <section className="note">
          <h2>이 데모가 하지 않는 것</h2>
          <ul>
            <li>수수료를 계산하지 않습니다 — 엔진이 낸 값을 그대로 보여 줍니다.</li>
            <li>고객에게 보여 줄 자료가 아닙니다 — 설계사 참고용입니다.</li>
            <li>실제 회사 규정을 판정하지 않습니다 — 가상 사규로만 설명합니다.</li>
          </ul>
        </section>
        <p>
          <Link to={paths.budget()}>예산·관측 — 오늘 질문 예산과 공급자별 사용</Link>
          <br />
          <Link to={paths.evals()}>평가 리포트 — 골든 60문항 4축 채점 결과와 추이</Link>
        </p>
      </main>
      <Footer />
    </>
  );
}
