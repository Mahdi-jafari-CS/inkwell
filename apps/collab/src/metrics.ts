/**
 * Tiny Prometheus text exporter. The server only needs a few gauges and
 * counters, so this avoids pulling in a metrics library.
 */
export class Metrics {
  private counters = new Map<string, number>()

  inc(name: string, by = 1) {
    this.counters.set(name, (this.counters.get(name) ?? 0) + by)
  }

  get(name: string) {
    return this.counters.get(name) ?? 0
  }

  render(gauges: Record<string, number>): string {
    const lines: string[] = []
    for (const [name, value] of Object.entries(gauges)) {
      lines.push(`# TYPE ${name} gauge`, `${name} ${value}`)
    }
    for (const [name, value] of this.counters) {
      lines.push(`# TYPE ${name} counter`, `${name} ${value}`)
    }
    return lines.join("\n") + "\n"
  }
}
