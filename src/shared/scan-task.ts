export type ScanTaskToken = symbol;

export type ScanTaskWorker = {
  terminate: () => Promise<unknown> | unknown;
};

export class ScanTaskController {
  private activeToken: ScanTaskToken | null = null;
  private worker: ScanTaskWorker | null = null;

  begin(): ScanTaskToken {
    this.invalidate();
    const token = Symbol("receipt-scan");
    this.activeToken = token;
    return token;
  }

  isCurrent(token: ScanTaskToken): boolean {
    return this.activeToken === token;
  }

  attach(token: ScanTaskToken, worker: ScanTaskWorker): boolean {
    if (!this.isCurrent(token)) {
      terminate(worker);
      return false;
    }
    this.worker = worker;
    return true;
  }

  invalidate(token?: ScanTaskToken): boolean {
    if (token && !this.isCurrent(token)) return false;
    const worker = this.worker;
    this.activeToken = null;
    this.worker = null;
    if (worker) terminate(worker);
    return true;
  }

  finish(token: ScanTaskToken): ScanTaskWorker | null {
    if (!this.isCurrent(token)) return null;
    const worker = this.worker;
    this.activeToken = null;
    this.worker = null;
    return worker;
  }
}

function terminate(worker: ScanTaskWorker) {
  try {
    void Promise.resolve(worker.terminate()).catch(() => undefined);
  } catch {
    return;
  }
}
