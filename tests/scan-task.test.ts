import assert from "node:assert/strict";
import test from "node:test";
import { ScanTaskController, type ScanTaskWorker } from "../src/shared/scan-task";

function fakeWorker() {
  let terminated = 0;
  const worker: ScanTaskWorker = { terminate: () => { terminated += 1; } };
  return { worker, get terminated() { return terminated; } };
}

test("starting a new scan invalidates and terminates the prior worker", () => {
  const controller = new ScanTaskController();
  const first = controller.begin();
  const oldWorker = fakeWorker();
  assert.equal(controller.attach(first, oldWorker.worker), true);

  const second = controller.begin();
  assert.equal(controller.isCurrent(first), false);
  assert.equal(controller.isCurrent(second), true);
  assert.equal(oldWorker.terminated, 1);
  assert.equal(controller.finish(first), null);
});

test("a worker resolving after cancellation is terminated without becoming current", () => {
  const controller = new ScanTaskController();
  const token = controller.begin();
  controller.invalidate(token);
  const lateWorker = fakeWorker();

  assert.equal(controller.attach(token, lateWorker.worker), false);
  assert.equal(controller.isCurrent(token), false);
  assert.equal(lateWorker.terminated, 1);
});

test("finishing an old task cannot release or terminate a newer worker", () => {
  const controller = new ScanTaskController();
  const oldToken = controller.begin();
  const currentToken = controller.begin();
  const currentWorker = fakeWorker();
  assert.equal(controller.attach(currentToken, currentWorker.worker), true);

  assert.equal(controller.finish(oldToken), null);
  assert.equal(controller.isCurrent(currentToken), true);
  assert.equal(currentWorker.terminated, 0);
  assert.equal(controller.finish(currentToken), currentWorker.worker);
});

test("invalidation is idempotent and terminates an owned worker once", () => {
  const controller = new ScanTaskController();
  const token = controller.begin();
  const worker = fakeWorker();
  controller.attach(token, worker.worker);

  assert.equal(controller.invalidate(token), true);
  assert.equal(controller.invalidate(token), false);
  assert.equal(worker.terminated, 1);
});
