/** One page of a list. A `for await` goes through this page, then asks for the next ones. */
export class Page<T> implements AsyncIterable<T> {
  constructor(
    /** The items of this page only. */
    readonly items: T[],
    /** The number of items in all the pages. */
    readonly totalItems: number,
    private readonly loadNext?: () => Promise<Page<T>>,
  ) {}

  async next(): Promise<Page<T> | undefined> {
    return this.loadNext?.();
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    for (let page: Page<T> | undefined = this; page; page = await page.next()) {
      yield* page.items;
    }
  }
}
