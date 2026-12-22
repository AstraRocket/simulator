// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { useWorkspaceStore } from '../../src/state/store';
import { loadWarningAcks, openDesignAcks, type AckItem } from '../../src/services/app/warningAck';

const item: AckItem = { id: 'design:thin:f', level: 1, value: null, margin: 0, text: 'Fins are thin' };
const store = () => useWorkspaceStore.getState();

describe('acknowledged warnings in the workspace', () => {
  beforeEach(() => {
    localStorage.clear();
    useWorkspaceStore.setState({ warningAcks: {}, activeDesignId: null });
  });

  it('are kept in this browser as they change', () => {
    store().acknowledgeWarning(item);
    expect(store().warningAcks[item.id]).toEqual({ level: 1, value: null, text: 'Fins are thin' });
    expect(loadWarningAcks()).toEqual(store().warningAcks);
    store().unacknowledgeWarning(item.id);
    expect(store().warningAcks).toEqual({});
    expect(loadWarningAcks()).toEqual({});
  });

  it('survive the same design coming back from the autosave', () => {
    store().acknowledgeWarning(item);
    const { tree, sims, configs, activeId, loadedMeta } = store();
    store().hydrate({ tree, sims, configs, activeId, loadedMeta });
    expect(store().warningAcks[item.id]).toBeDefined();
  });

  it('are not part of undo', () => {
    store().acknowledgeWarning(item);
    store().undo();
    expect(store().warningAcks[item.id]).toBeDefined();
  });

  it('start empty on a new design', () => {
    store().acknowledgeWarning(item);
    store().resetWorkspace();
    expect(store().warningAcks).toEqual({});
    expect(loadWarningAcks()).toEqual({});
  });

  it('are kept under the saved design, so leaving it and coming back finds them', () => {
    useWorkspaceStore.setState({ activeDesignId: 'a' });
    store().acknowledgeWarning(item);
    // A new design: nothing acknowledged on it, and nothing lost from the one left behind.
    store().resetWorkspace();
    expect(store().warningAcks).toEqual({});
    expect(openDesignAcks('a')).toEqual({ [item.id]: { level: 1, value: null, text: 'Fins are thin' } });
    expect(openDesignAcks('b')).toEqual({});
  });

  it('follow an un-acknowledge on the saved design too', () => {
    useWorkspaceStore.setState({ activeDesignId: 'a' });
    store().acknowledgeWarning(item);
    store().unacknowledgeWarning(item.id);
    expect(openDesignAcks('a')).toEqual({});
  });
});
