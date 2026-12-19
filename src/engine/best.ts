/**
 * Keeps the N items with the highest score among any number of them, in a binary min-heap:
 * the worst of the kept ones sits at the root, so each new item costs one comparison, plus
 * log N steps only when it gets in. Sorting everything would hold millions of Schedules.
 */
export class Best<T extends { readonly score: number }> {
  private readonly heap: T[] = [];

  constructor(private readonly limit: number) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new RangeError(`Cannot keep ${limit} items`);
    }
  }

  admits(score: number): boolean {
    return this.heap.length < this.limit || score > this.heap[0].score;
  }

  add(item: T): void {
    if (!this.admits(item.score)) return;
    if (this.heap.length < this.limit) {
      this.heap.push(item);
      this.rise(this.heap.length - 1);
    } else {
      this.heap[0] = item;
      this.sink(0);
    }
  }

  sorted(): T[] {
    return [...this.heap].sort((a, b) => b.score - a.score);
  }

  private rise(child: number): void {
    const parent = (child - 1) >> 1;
    if (child === 0 || this.heap[parent].score <= this.heap[child].score) {
      return;
    }
    this.swap(parent, child);
    this.rise(parent);
  }

  private sink(parent: number): void {
    const left = 2 * parent + 1;
    const right = left + 1;
    let worst = parent;
    for (const child of [left, right]) {
      if (
        child < this.heap.length &&
        this.heap[child].score < this.heap[worst].score
      ) {
        worst = child;
      }
    }
    if (worst === parent) return;
    this.swap(parent, worst);
    this.sink(worst);
  }

  private swap(a: number, b: number): void {
    [this.heap[a], this.heap[b]] = [this.heap[b], this.heap[a]];
  }
}
