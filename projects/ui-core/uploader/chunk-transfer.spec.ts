import { ChunkTransfer } from './chunk-transfer';
import { vi } from 'vitest';
it('resumes at the last acknowledged offset after a transport failure', async () => {
  const offsets: number[] = [];
  const done = vi.fn();
  const t = new ChunkTransfer(
    new File(['hello'], 'a'),
    2,
    async (part) => {
      offsets.push(part.offset);
      if (offsets.length === 2) throw Error();
    },
    done,
  );
  await t.resume();
  expect(t.state()).toEqual({ status: 'error', progress: 40 });
  await t.resume();
  expect(offsets).toEqual([0, 2, 2, 4]);
  expect(done).toHaveBeenCalledOnce();
  expect(t.state().status).toBe('success');
});
it('discards stale acknowledgements when a paused transfer restarts', async () => {
  const done = vi.fn();
  let release!: () => void;
  const wait = new Promise<void>((r) => (release = r));
  let attempt = 0;
  const t = new ChunkTransfer(
    new File(['hello'], 'a'),
    5,
    async () => {
      if (!attempt++) await wait;
    },
    done,
  );
  const old = t.resume();
  t.pause();
  expect(t.state().status).toBe('paused');
  await t.resume();
  release();
  await old;
  expect(done).toHaveBeenCalledOnce();
  expect(t.state().progress).toBe(100);
});
