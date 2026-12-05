import { vi } from "vitest";

/** console.log·info·warn·error·debug를 가로채 한 호출을 {수준, 인자들}로 모은다(운영 로그 시험 — 설계서 v0.1.51). vi.restoreAllMocks()로 푼다. */
export function captureConsole() {
  const calls: { level: string; args: unknown[] }[] = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void calls.push({ level, args }));
  return calls;
}

/** 모은 호출 중 이벤트 객체(인자 하나)만 — 그 밖의 호출이 있으면 그대로 남겨 시험이 본다. */
export const eventsOf = (calls: ReturnType<typeof captureConsole>, event?: string) =>
  calls.map((c) => c.args[0] as Record<string, unknown>).filter((l) => l && typeof l === "object" && (event === undefined || l.event === event));
