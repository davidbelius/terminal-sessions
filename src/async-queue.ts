/** Serialize asynchronous allocations whose reservation becomes visible only
 * near the end of the operation. A rejection must not poison later work. */
export class AsyncQueue {
  private tail: Promise<void> = Promise.resolve();

  run<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.tail.then(operation, operation);
    this.tail = result.then(() => undefined, () => undefined);
    return result;
  }
}
