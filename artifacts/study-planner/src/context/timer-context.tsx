import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type TimerMode = "focus" | "short" | "long";

export const TIMER_DURATIONS: Record<TimerMode, number> = {
  focus: 25 * 60,
  short: 5 * 60,
  long: 15 * 60,
};

type TimerStatus = "idle" | "running" | "paused" | "done";

interface TimerState {
  mode: TimerMode;
  status: TimerStatus;
  /** 正在计时时，本轮结束的墙钟时间戳（ms） */
  endAt: number | null;
  /** 非计时状态下剩余的秒数 */
  remaining: number;
  /** 本轮专注开始时间（ISO 字符串），保存学习记录时用 */
  startedAt: string | null;
  pomodoroCount: number;
  /** 最近一次计时完成的时间戳，页面据此弹保存框（只弹一次） */
  doneAt: number | null;
}

const STORAGE_KEY = "studyos-timer-v1";

const defaultState: TimerState = {
  mode: "focus",
  status: "idle",
  endAt: null,
  remaining: TIMER_DURATIONS.focus,
  startedAt: null,
  pomodoroCount: 0,
  doneAt: null,
};

function loadState(): TimerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const s: TimerState = { ...defaultState, ...JSON.parse(raw) };
    if (s.status === "running" && s.endAt) {
      const left = Math.round((s.endAt - Date.now()) / 1000);
      if (left <= 0) {
        // 离开期间已经计时结束
        return { ...s, status: "done", endAt: null, remaining: 0, doneAt: s.endAt };
      }
      s.remaining = left;
    }
    return s;
  } catch {
    return defaultState;
  }
}

interface TimerContextValue extends TimerState {
  secondsLeft: number;
  start: () => void;
  pause: () => void;
  toggle: () => void;
  reset: () => void;
  switchMode: (m: TimerMode) => void;
}

const TimerContext = createContext<TimerContextValue | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<TimerState>(loadState);
  const [now, setNow] = useState(() => Date.now());

  // 持久化：切页面、刷新、关浏览器都不丢
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* 忽略写入失败 */
    }
  }, [state]);

  // 计时中才需要滴答
  useEffect(() => {
    if (state.status !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [state.status, state.endAt]);

  const secondsLeft =
    state.status === "running" && state.endAt
      ? Math.max(0, Math.round((state.endAt - now) / 1000))
      : state.remaining;

  // 到点：转入 done，专注模式记一个番茄
  useEffect(() => {
    if (state.status === "running" && state.endAt && now >= state.endAt) {
      setState(s =>
        s.status !== "running"
          ? s
          : {
              ...s,
              status: "done",
              endAt: null,
              remaining: 0,
              doneAt: s.endAt ?? Date.now(),
              pomodoroCount:
                s.mode === "focus" ? s.pomodoroCount + 1 : s.pomodoroCount,
            },
      );
    }
  }, [now, state.status, state.endAt]);

  function start() {
    setState(s => {
      const remaining =
        s.status === "done" ? TIMER_DURATIONS[s.mode] : s.remaining;
      return {
        ...s,
        status: "running",
        endAt: Date.now() + remaining * 1000,
        remaining,
        startedAt:
          s.mode === "focus" && !s.startedAt
            ? new Date().toISOString()
            : s.startedAt,
      };
    });
  }

  function pause() {
    setState(s =>
      s.status !== "running" || !s.endAt
        ? s
        : {
            ...s,
            status: "paused",
            remaining: Math.max(0, Math.round((s.endAt - Date.now()) / 1000)),
            endAt: null,
          },
    );
  }

  function toggle() {
    if (state.status === "running") pause();
    else start();
  }

  function reset() {
    setState(s => ({
      ...s,
      status: "idle",
      endAt: null,
      remaining: TIMER_DURATIONS[s.mode],
      startedAt: null,
    }));
  }

  function switchMode(m: TimerMode) {
    setState(s => ({
      ...s,
      mode: m,
      status: "idle",
      endAt: null,
      remaining: TIMER_DURATIONS[m],
      startedAt: null,
    }));
  }

  return (
    <TimerContext.Provider
      value={{ ...state, secondsLeft, start, pause, toggle, reset, switchMode }}
    >
      {children}
    </TimerContext.Provider>
  );
}

export function useTimer(): TimerContextValue {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer 必须在 TimerProvider 内使用");
  return ctx;
}
