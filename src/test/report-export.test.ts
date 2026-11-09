import { expect, it } from 'vitest';
import { csvCell } from '@/lib/report-export';
it('neutralizes spreadsheet formula injection', () => {
  expect(csvCell('=HYPERLINK("https://example.com")')).toBe('"\'=HYPERLINK(""https://example.com"")"');
  expect(csvCell(1000)).toBe('"1000"');
});