import {describe,it,expect} from "vitest";
import {degradationIndexFor,type DegradationRow} from "./degradation";
const stamp=Date.now();
const active:DegradationRow={id:"a",parentId:null,status:"new",severity:"high",createdAt:new Date(stamp)};
describe("experimental degradation workload index",()=>{
  it("returns null without reports and zero without active tasks",()=>{
    expect(degradationIndexFor([],stamp)).toBeNull();
    expect(degradationIndexFor([{...active,status:"resolved"}],stamp)).toBe(0);
    expect(degradationIndexFor([{...active,status:"rejected"}],stamp)).toBe(0);
  });
  it("combines severity, active tasks, repetition, waiting and logical density",()=>{
    expect(degradationIndexFor([active],stamp)).toBe(57);
    expect(degradationIndexFor([{...active,severity:"low"}],stamp)).toBe(23);
    expect(degradationIndexFor([{...active,createdAt:new Date(stamp-72*3_600_000)}],stamp)).toBe(72);
    const linked={...active,id:"b",parentId:"a"};
    expect(degradationIndexFor([active,linked],stamp)).toBe(55);
    expect(degradationIndexFor([active,{...active,id:"b",status:"resolved"}],stamp)).toBe(52);
    expect(degradationIndexFor(Array.from({length:10},(_,i)=>({...active,id:String(i)})),stamp)).toBe(70);
  });
  it("saturates components and never exceeds 100",()=>{
    const old=Array.from({length:20},(_,i)=>({...active,id:String(i),createdAt:new Date(stamp-1000*3_600_000)}));
    const children=Array.from({length:40},(_,i)=>({...active,id:`child${i}`,parentId:"0"}));
    expect(degradationIndexFor([...old,...children],stamp)).toBeLessThanOrEqual(100);
    expect(degradationIndexFor([...old,...children],stamp)).toBeGreaterThan(85);
  });
});
