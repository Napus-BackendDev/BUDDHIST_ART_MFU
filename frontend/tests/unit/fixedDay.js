// Pages shuffle artworks with today's date, so a test that expects one order needs one fixed day.
export default function useFixedDay(day = '2026-12-24T03:00:00Z') {
  const RealDate = Date
  beforeAll(() => {
    global.Date = class extends RealDate {
      constructor(...parts) { parts.length ? super(...parts) : super(day) }
      static now() { return new RealDate(day).getTime() }
    }
  })
  afterAll(() => { global.Date = RealDate })
}
