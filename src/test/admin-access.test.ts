import { describe,it,expect } from 'vitest';
import { adminAccess, orderCode, mayReply } from '@/lib/admin-access';
describe('administrator and bot boundaries',()=>{
  it('limited administrator has only dashboard and orders',()=>expect(adminAccess(false,true)).toEqual({orders:true,dashboard:true,products:false,finance:false,credit:false,users:false}));
  it('full administrator controls all sections',()=>expect(Object.values(adminAccess(true,false)).every(Boolean)).toBe(true));
  it('unrelated chats have no order code',()=>expect(orderCode('مرحبا كيف حالك')).toBeNull());
  it('recognizes a real order code',()=>expect(orderCode('حالة as-1234')).toBe('AS-1234'));
  it('never reveals an order to another phone',()=>expect(mayReply('734370578','967777000000')).toBe(false));
  it('operator receives merchant alerts',()=>expect(mayReply('734370578','967736520627')).toBe(true));
});