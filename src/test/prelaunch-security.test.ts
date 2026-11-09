import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const sql = readFileSync('drizzle/migrations/0008_prelaunch_credit_limit_review.sql','utf8');
const fn = (name: string) => sql.split(`FUNCTION public.${name}(`)[1]?.split('END $$;')[0] || '';
describe('Platform credit approval boundary', () => {
  it('merchant proposals do not directly change the approved ceiling', () => {
    const request = fn('request_credit');
    expect(request).toContain('VALUES(p_user,0,p_limit,auth.uid())');
    expect(request.split('ON CONFLICT')[1]).not.toContain('credit_limit=');
    expect(request).toContain('requested_limit=excluded.requested_limit');
  });
  it('changing an approved ceiling requires platform administration', () => {
    const limit = fn('set_credit_limit');
    expect(limit).toContain('IF NOT public.is_platform_admin()');
    expect(limit).not.toContain("has_role(auth.uid(),'admin')");
  });
  it('platform review rejects a ceiling below existing debt', () => {
    expect(fn('review_credit')).toContain('v_limit<a.balance');
  });
});