import {
  ackOf,
  loadWarningAcks,
  rememberDesignAcks,
  saveWarningAcks,
  type AckItem,
  type WarningAcks,
} from '../services/app/warningAck';

export interface WarningAckSlice {
  /** Warnings the reader has acknowledged on the open design, by what each is about. Display only; not part of undo. */
  warningAcks: WarningAcks;
  acknowledgeWarning: (item: AckItem) => void;
  unacknowledgeWarning: (id: string) => void;
}

type Held = WarningAckSlice & { activeDesignId: string | null };

/** Kept in this browser as they change: the working set for a reload, and the saved design's own for a later return. */
export const createWarningAckSlice = (
  set: (patch: Partial<WarningAckSlice>) => void,
  get: () => Held,
): WarningAckSlice => {
  const keep = (warningAcks: WarningAcks) => {
    saveWarningAcks(warningAcks);
    const design = get().activeDesignId;
    if (design != null) rememberDesignAcks(design, warningAcks);
    set({ warningAcks });
  };
  return {
    warningAcks: loadWarningAcks(),
    acknowledgeWarning: (item) => keep({ ...get().warningAcks, [item.id]: ackOf(item) }),
    unacknowledgeWarning: (id) =>
      keep(Object.fromEntries(Object.entries(get().warningAcks).filter(([key]) => key !== id))),
  };
};
