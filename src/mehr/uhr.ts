/** src/mehr/uhr.ts: Wie viel geht die Uhr des anderen vor? Aus Ping und Antwort; es gilt die Messung mit der kürzesten Laufzeit. */
const PROBEN = 16;

export class Uhr {
  private readonly lauf = new Float64Array(PROBEN).fill(Infinity);
  private readonly versatz = new Float64Array(PROBEN);
  private n = 0;
  /** Unbeantwortete Pings: Nur auf sie darf geantwortet werden. */
  private readonly offen: number[] = [];

  ping(t0: number): void {
    this.offen.push(t0);
    if (this.offen.length > 8) this.offen.shift();
  }
  /** t0 = wann ich gefragt habe (meine Uhr), t1 = seine Uhr bei der Antwort, jetzt = meine Uhr beim Eintreffen. */
  pong(t0: number, t1: number, jetzt: number): boolean {
    const i = this.offen.indexOf(t0);
    if (i < 0) return false;
    this.offen.splice(i, 1);
    const l = jetzt - t0;
    if (!(l >= 0 && l < 10_000)) return false;
    this.lauf[this.n % PROBEN] = l;
    this.versatz[this.n % PROBEN] = t1 - (t0 + jetzt) / 2;
    this.n++;
    return true;
  }
  leere(): void { this.lauf.fill(Infinity); this.n = 0; this.offen.length = 0; }
  private get beste(): number { let b = 0; for (let i = 1; i < PROBEN; i++) if (this.lauf[i]! < this.lauf[b]!) b = i; return b; }
  get bereit(): boolean { return this.n >= 3; }
  /** Laufzeit hin und zurück, ms. */
  get laufzeit(): number { const l = this.lauf[this.beste]!; return Number.isFinite(l) ? l : 0; }
  /** Seine Uhrzeit in meine umrechnen. */
  meine(seine: number): number { return this.n ? seine - this.versatz[this.beste]! : seine; }
}
