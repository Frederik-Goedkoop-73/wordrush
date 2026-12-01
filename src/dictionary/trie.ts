/**
 * Compact array-backed trie (first-child / next-sibling layout).
 *
 * Why not nested objects? ~150k nodes as JS objects cost noticeably more
 * memory and GC time on Hermes. Typed arrays keep the whole structure in a
 * handful of contiguous buffers and build in a single pass.
 *
 * Node 0 is the root. `-1` means "no node".
 */
export class Trie {
  private firstChild: Int32Array;
  private nextSibling: Int32Array;
  private charCode: Uint8Array;
  private terminal: Uint8Array;
  private count = 1;

  constructor(capacity = 1024) {
    this.firstChild = new Int32Array(capacity).fill(-1);
    this.nextSibling = new Int32Array(capacity).fill(-1);
    this.charCode = new Uint8Array(capacity);
    this.terminal = new Uint8Array(capacity);
  }

  static fromWords(words: Iterable<string>, capacityHint = 1024): Trie {
    const trie = new Trie(capacityHint);
    for (const w of words) trie.insert(w);
    return trie;
  }

  get nodeCount(): number {
    return this.count;
  }

  /** Child of `node` for lower-case char code `code`, or -1. */
  child(node: number, code: number): number {
    let c = this.firstChild[node] as number;
    while (c !== -1) {
      if (this.charCode[c] === code) return c;
      c = this.nextSibling[c] as number;
    }
    return -1;
  }

  isWord(node: number): boolean {
    return this.terminal[node] === 1;
  }

  /** Walk a string from `node`; returns -1 if the path does not exist. */
  walk(text: string, node = 0): number {
    let n = node;
    for (let i = 0; i < text.length && n !== -1; i++) n = this.child(n, text.charCodeAt(i));
    return n;
  }

  has(word: string): boolean {
    const n = this.walk(word);
    return n !== -1 && this.isWord(n);
  }

  hasPrefix(prefix: string): boolean {
    return this.walk(prefix) !== -1;
  }

  insert(word: string): void {
    let node = 0;
    for (let i = 0; i < word.length; i++) {
      const code = word.charCodeAt(i);
      let next = this.child(node, code);
      if (next === -1) {
        next = this.allocate(code);
        this.nextSibling[next] = this.firstChild[node] as number;
        this.firstChild[node] = next;
      }
      node = next;
    }
    this.terminal[node] = 1;
  }

  private allocate(code: number): number {
    if (this.count >= this.charCode.length) this.grow();
    const id = this.count++;
    this.charCode[id] = code;
    return id;
  }

  private grow(): void {
    const cap = this.charCode.length * 2;
    const fc = new Int32Array(cap).fill(-1);
    fc.set(this.firstChild);
    const ns = new Int32Array(cap).fill(-1);
    ns.set(this.nextSibling);
    const cc = new Uint8Array(cap);
    cc.set(this.charCode);
    const t = new Uint8Array(cap);
    t.set(this.terminal);
    this.firstChild = fc;
    this.nextSibling = ns;
    this.charCode = cc;
    this.terminal = t;
  }
}
