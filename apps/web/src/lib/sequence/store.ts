// A build's step state on the client and the queue that saves it (build-sequence: Step
// State Persistence, Step Notes, Step Save Failures; step-technical-record: Technical
// Record Autosave).
//
// The view is the server-confirmed state with every queued change applied on top, then
// the drafts: the text being typed in each field. Changes are sent one at a time, in
// order, through update_build_step, so a completion sent after notes always lands after
// them. A draft is saved a moment after typing stops in its field, and immediately before
// any other change to the same step, when the step is left or when the page is hidden.
import type { StepChange, StepEntry, StepRecord } from "@gb/db";
import {
  compactRecord,
  EMPTY_RECORD,
  type StepState,
  type StepStates,
  stepState,
  toStepState,
} from "./state";
import type { StepKey } from "./template";

/** Delay after the last keystroke in a field before it is saved, ms. */
export const DRAFT_SAVE_DELAY_MS = 500;

function withRecord(state: StepState, change: (record: StepRecord) => StepRecord): StepState {
  const { record = EMPTY_RECORD, ...rest } = state;
  const next = compactRecord(change(record));
  return next ? { ...rest, record: next } : rest;
}

/** One step's state after a change, as update_build_step computes it. */
export function applyStepChange(state: StepState, change: StepChange): StepState {
  switch (change.op) {
    case "set_completed":
      return { ...state, completed: change.completed };
    case "set_notes":
      return { ...state, notes: change.notes };
    case "add_photos":
      return { ...state, photos: [...state.photos, ...change.photos] };
    case "remove_photo":
      return { ...state, photos: state.photos.filter((photo) => photo.name !== change.name) };
    case "add_measurement":
      return {
        ...state,
        measurements: [
          ...state.measurements,
          { ...change.measurement, description: change.measurement.description.trim() },
        ],
      };
    case "set_measurement_description":
      return {
        ...state,
        measurements: state.measurements.map((measurement) =>
          measurement.id === change.id
            ? { ...measurement, description: change.description.trim() }
            : measurement,
        ),
      };
    case "remove_measurement":
      return {
        ...state,
        measurements: state.measurements.filter((measurement) => measurement.id !== change.id),
      };
    case "set_record_value":
      return withRecord(state, (record) => {
        const { [change.field]: _, ...values } = record.values;
        if (change.value === null) return { ...record, values };
        const value = typeof change.value === "string" ? change.value.trim() : change.value;
        return { ...record, values: { ...record.values, [change.field]: value } };
      });
    case "put_record_other":
      return withRecord(state, (record) => {
        const known = record.others.some((other) => other.id === change.other.id);
        return {
          ...record,
          others: known
            ? record.others.map((other) => (other.id === change.other.id ? change.other : other))
            : [...record.others, change.other],
        };
      });
    case "remove_record_other":
      return withRecord(state, (record) => ({
        ...record,
        others: record.others.filter((other) => other.id !== change.id),
      }));
    case "set_record_remarks":
      return withRecord(state, (record) => ({ ...record, remarks: change.remarks }));
  }
}

/** A change typed into a field: saved once typing stops. */
export type TypedChange = Extract<
  StepChange,
  { op: "set_notes" | "set_record_value" | "set_record_remarks" }
>;

interface Draft {
  key: StepKey;
  change: TypedChange;
}

/** Identifies the field a typed change belongs to, so each field has its own draft. */
function draftId(key: StepKey, change: TypedChange): string {
  return change.op === "set_record_value"
    ? `${key} ${change.op} ${change.field}`
    : `${key} ${change.op}`;
}

interface QueuedChange {
  key: StepKey;
  change: StepChange;
  /** Report a failure without the generic "Failed to save changes" message. */
  silent: boolean;
  settle: (saved: boolean) => void;
}

export interface StepStoreOptions {
  initial: StepStates;
  /** Sends one change; resolves with the step's saved entry, rejects on failure. */
  save: (key: StepKey, change: StepChange) => Promise<StepEntry>;
  /** Called when a change could not be saved (unless it was queued as silent). */
  onSaveFailed: () => void;
  /** Called after each change the server saved. */
  onSaved?: () => void;
  draftDelayMs?: number;
  /** Timer functions, replaceable in tests. */
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export class StepStore {
  private confirmed: StepStates;
  private readonly queue: QueuedChange[] = [];
  private readonly drafts = new Map<string, Draft>();
  private readonly timers = new Map<string, unknown>();
  private readonly listeners = new Set<() => void>();
  private sending = false;
  private snapshot: StepStates;
  private readonly options: Required<
    Pick<StepStoreOptions, "draftDelayMs" | "setTimer" | "clearTimer">
  > &
    StepStoreOptions;

  constructor(options: StepStoreOptions) {
    this.options = {
      draftDelayMs: DRAFT_SAVE_DELAY_MS,
      setTimer: (callback, ms) => setTimeout(callback, ms),
      clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      ...options,
    };
    this.confirmed = { ...options.initial };
    this.snapshot = this.compute();
  }

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The state to display: confirmed, plus queued changes, plus drafts. */
  getSnapshot = (): StepStates => this.snapshot;

  /** Whether changes are waiting to be saved. */
  get busy(): boolean {
    return this.sending || this.queue.length > 0 || this.timers.size > 0;
  }

  /**
   * Queues a change to one step. Resolves true once saved, or false when it failed, in
   * which case the change is no longer shown.
   */
  change(key: StepKey, change: StepChange, { silent = false } = {}): Promise<boolean> {
    this.flushDrafts(key);
    return this.enqueue(key, change, silent);
  }

  /** Shows typed notes at once and saves them shortly after typing stops. */
  setNotes(key: StepKey, notes: string): void {
    this.type(key, { op: "set_notes", notes });
  }

  /** Shows what is typed in a field at once and saves it shortly after typing stops. */
  type(key: StepKey, change: TypedChange): void {
    const id = draftId(key, change);
    this.drafts.set(id, { key, change });
    this.stopTimer(id);
    this.timers.set(
      id,
      this.options.setTimer(() => this.saveDraft(id), this.options.draftDelayMs),
    );
    this.emit();
  }

  /** Forgets what was typed in a suggested value's field and is not being saved yet. */
  discardValue(key: StepKey, field: string): void {
    const id = draftId(key, { op: "set_record_value", field, value: null });
    this.stopTimer(id);
    if (this.drafts.delete(id)) this.emit();
  }

  /** Saves pending drafts now: of one step, or of every step. */
  flushDrafts(key?: StepKey): void {
    for (const id of [...this.timers.keys()]) {
      if (!key || this.drafts.get(id)?.key === key) this.saveDraft(id);
    }
  }

  private stopTimer(id: string): void {
    const timer = this.timers.get(id);
    if (timer !== undefined) this.options.clearTimer(timer);
    this.timers.delete(id);
  }

  private saveDraft(id: string): void {
    const draft = this.drafts.get(id);
    this.stopTimer(id);
    if (!draft) return;
    this.drafts.delete(id);
    void this.enqueue(draft.key, draft.change, false).then((saved) => {
      // Keep text that could not be saved in the field; the next edit sends it again.
      if (!saved && !this.drafts.has(id)) {
        this.drafts.set(id, draft);
        this.emit();
      }
    });
  }

  private enqueue(key: StepKey, change: StepChange, silent: boolean): Promise<boolean> {
    return new Promise<boolean>((settle) => {
      this.queue.push({ key, change, silent, settle });
      this.emit();
      void this.pump();
    });
  }

  private async pump(): Promise<void> {
    if (this.sending) return;
    this.sending = true;
    while (this.queue.length > 0) {
      const next = this.queue[0] as QueuedChange;
      let saved = false;
      try {
        const entry = await this.options.save(next.key, next.change);
        this.confirmed = { ...this.confirmed, [next.key]: toStepState(entry) };
        saved = true;
      } catch {
        saved = false;
      }
      this.queue.shift();
      this.emit();
      if (saved) this.options.onSaved?.();
      if (!saved && !next.silent) this.options.onSaveFailed();
      next.settle(saved);
    }
    this.sending = false;
  }

  private compute(): StepStates {
    const view: StepStates = { ...this.confirmed };
    for (const queued of this.queue) {
      view[queued.key] = applyStepChange(stepState(view, queued.key), queued.change);
    }
    for (const { key, change } of this.drafts.values()) {
      view[key] = applyStepChange(stepState(view, key), change);
    }
    return view;
  }

  private emit(): void {
    this.snapshot = this.compute();
    for (const listener of this.listeners) listener();
  }
}
