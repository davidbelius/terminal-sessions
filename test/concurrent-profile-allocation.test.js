'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { AsyncQueue } = require('../out/async-queue');

test('concurrent profile allocations reserve distinct sequential ids', async () => {
  const queue = new AsyncQueue();
  const reserved = [];

  async function allocate() {
    // This deliberately yields between reading and reserving, matching the
    // tmux list operation in provideTerminalProfile.
    const next = Math.max(9, ...reserved) + 1;
    await new Promise(resolve => setImmediate(resolve));
    reserved.push(next);
    return next;
  }

  const ids = await Promise.all([
    queue.run(allocate),
    queue.run(allocate),
    queue.run(allocate),
  ]);

  assert.deepEqual(ids, [10, 11, 12]);
  assert.deepEqual(reserved, [10, 11, 12]);
});

test('a failed allocation does not block the queue', async () => {
  const queue = new AsyncQueue();
  await assert.rejects(queue.run(async () => { throw new Error('expected'); }));
  assert.equal(await queue.run(async () => 11), 11);
});
