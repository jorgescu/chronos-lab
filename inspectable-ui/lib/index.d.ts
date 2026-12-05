export interface InspectableEvent<T = unknown> {
  readonly schemaVersion: "1.0";
  readonly id: string;
  readonly clockDomain: string;
  readonly timestamp: number;
  readonly sequence: number;
  readonly type: string;
  readonly entityId?: string;
  readonly source: string;
  readonly severity?: "info" | "warning" | "critical";
  readonly causationId?: string;
  readonly correlationId?: string;
  readonly payload: T;
}
export interface Recording<T = unknown> {
  readonly events: readonly InspectableEvent<T>[];
  readonly counts: Readonly<Record<string, number>>;
  get(id: string): InspectableEvent<T> | undefined;
  related(id: string): InspectableEvent<T>[];
  filter(predicate: (e: InspectableEvent<T>) => boolean): InspectableEvent<T>[];
  reconstruct<S>(
    index: number,
    reduce: (s: S, e: InspectableEvent<T>) => S,
    initial: S,
  ): S;
}
export function event<T>(
  source: string,
  clockDomain: string,
  sequence: number,
  timestamp: number,
  type: string,
  entityId: string,
  payload: T,
  extra?: Partial<InspectableEvent<T>>,
): InspectableEvent<T>;
export function record<T>(rows: Iterable<InspectableEvent<T>>): Recording<T>;
export function transport<T>(
  r: Recording<T>,
  clock?: Pick<Window, "setTimeout" | "clearTimeout">,
): {
  readonly index: number;
  readonly direction: number;
  subscribe(
    f: (u: {
      index: number;
      direction: number;
      event: InspectableEvent<T> | undefined;
      kind: string;
    }) => void,
  ): () => void;
  seek(i: number, kind?: string): void;
  pause(): void;
  play(d?: -1 | 1, hz?: number): void;
  dispose(): void;
};
export type Family = "arrival" | "waiting" | "success" | "activity" | "alert";
export interface Settings {
  volume: number;
  mutedTypes: string[];
  preset: "Contour" | "Level";
  channels: Record<Family, number | null>;
}
export const families: Family[];
export function family(e: InspectableEvent): Family;
export function defaults(): Settings;
export function mapping(
  e: InspectableEvent,
  settings: Settings,
): {
  group: Family;
  voice: string;
  hz: number;
  to: number;
  ms: number;
  attack: number;
  cut: number;
  pan: number;
  gain: number;
};
export function sound(): {
  readonly active: boolean;
  readonly voices: number;
  readonly scope: AnalyserNode | undefined;
  readonly suppressed: number;
  enable(): Promise<boolean>;
  play(e: InspectableEvent, s: Settings): boolean;
  stop(): void;
  close(): void;
};
export function wav(
  events: readonly InspectableEvent[],
  settings: Settings,
  hz: number,
): Promise<Blob>;
export interface SchedulerState {
  cpu: string | null;
  owner: string | null;
  lastJob: string | null;
  ready: Set<string>;
  blocked: Set<string>;
  busy: number;
  time: number;
  switches: number;
  misses: number;
}
export function schedulerState(): SchedulerState;
export function schedulerStep(
  s: SchedulerState,
  e: InspectableEvent,
): SchedulerState;
export interface ScheduleRow {
  time: number;
  event: string;
  taskId: string | null;
  seq: number | null;
  reason: string;
}
export function chronos<
  R extends { events: ScheduleRow[] },
  S extends { unit: string; policy: string; protocol?: string },
>(
  result: R,
  scenario: S,
): {
  trace: Recording<ScheduleRow>;
  scenario: S;
  result: R;
  unit: string;
  state(i: number): SchedulerState;
};
export function journal(run: {
  fault: string;
  events: { seq: number; at: string; kind: string; token: number }[];
}): Recording;
export function agentTrace(run: {
  fixture: string;
  provider: "fake";
  schema: 1;
  events: {
    seq: number;
    code: string;
    stage: string;
    state: string;
    parent: number | null;
    tool: string | null;
    calls: number;
    tokens: number;
    hash: string;
  }[];
}): Recording;
export function scienceTrace<
  T extends { seq: number; stage: string; code: string; parent: number | null },
>(
  trace: { schema: "science-trace/1"; events: T[]; input: string },
  study: string,
): Recording<T>;
export function spatial<
  T extends {
    subject: string;
    decision: string;
    distance_mm: number;
    penetrating: boolean;
  },
>(rows: T[]): Recording<T>;
export function ruler(
  box: HTMLElement,
  seek: (index: number) => void,
): (e: InspectableEvent, last: number) => void;
export function meter(
  box: HTMLElement,
  label: string,
  used: number,
  max: number,
  count?: number,
): void;
export function audioPanel(
  box: HTMLElement,
  onUpdate: () => void,
  options?: { scope?: boolean; staticMode?: () => boolean },
): {
  settings: Settings;
  engine: ReturnType<typeof sound>;
  play(e: InspectableEvent): void;
  close(): void;
  dispose(): void;
  set(e: InspectableEvent): void;
};
export function inspector(
  box: HTMLElement,
  seek: (index: number) => void,
): <T>(
  data: {
    trace: Recording<T>;
    unit: string;
    encoding: string;
    limit: string;
    details(e: InspectableEvent<T>): Record<string, unknown>;
    explain?(e: InspectableEvent<T>): string;
  },
  i: number,
  audio: ReturnType<typeof audioPanel>,
  playing?: boolean,
) => void;
export function mountChronos(
  box: HTMLElement,
  result: { events: ScheduleRow[]; busy: number; end: number; jobs: object[] },
  scenario: {
    tasks: object[];
    unit: string;
    policy: string;
    protocol?: string;
  },
  player: {
    getSnapshot(): { index: number; playing: boolean };
    dispatch(action: { type: "pause" } | { type: "seek"; index: number }): void;
    subscribe(fn: () => void): () => void;
  },
): () => void;
