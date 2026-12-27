/**
 * El dinero que ya ganaste pero todavía viene volando en monedas: el contador lo resta hasta que llega.
 *
 * Cada moneda trae una parte (`monto / n`), y esas divisiones no son exactas: al final podía quedar un resto de
 * 0,00000000000000005 y el juego creía que faltaban monedas (el Crupier del tutorial esperaba para siempre). Por eso,
 * cuando lo que queda es solo redondeo, vuelve a 0.
 */
import Decimal from 'break_eternity.js';

/** Menos que esta parte de lo que llegó a haber en vuelo es redondeo, no dinero. */
const ROUNDING = 1e-10;

export class MoneyInFlight {
  private left = new Decimal(0);
  /** Lo más que hubo en vuelo desde la última vez que llegó todo. */
  private peak = new Decimal(0);

  get amount(): Decimal {
    return this.left;
  }

  /** ¿Ya llegó todo? */
  get settled(): boolean {
    return this.left.lte(0);
  }

  add(money: Decimal): void {
    this.left = this.left.add(money);
    this.peak = Decimal.max(this.peak, this.left);
  }

  /** Llegó una moneda con su parte. */
  land(part: Decimal): void {
    this.left = this.left.sub(part);
    if (this.left.lte(this.peak.mul(ROUNDING))) this.reset();
  }

  reset(): void {
    this.left = new Decimal(0);
    this.peak = new Decimal(0);
  }
}
