import { describe, expect, it, vi, beforeEach } from "vitest";
import sharp from "sharp";
import { ApiError, assertReportable, canWrite, csvCell, defaultSettings, hamming, isDuplicate, priorityFor, requireRole, settingsSchema, sortReports, validateTransition } from "./rules";
import { sanitizeImage } from "./media";
import { invokeLLM } from "../_core/llm";
import { analyzeImage, invokeVisualAnalysis } from "./vision";
import type { Analysis, StaffSession } from "../../shared/athar";
vi.mock("../_core/llm",()=>({invokeLLM:vi.fn()}));
const analysis: Analysis={category:"waste",severity:"medium",confidence:"متوسطة",description:"مخلفات ظاهرة",visualReasons:"أكياس على الأرض",suggestedAction:"جمع المخلفات",needsHumanReview:false,activeFire:false,imageClear:true};
const session=(role:StaffSession["role"]):StaffSession=>({id:1,name:"test",role});

describe("environmental priority and duplication",()=>{
  it("normalizes severity, duplicates and waiting with configurable weights",()=>{
    const time=Date.now();
    expect(priorityFor({severity:"high",duplicateCount:5,createdAt:new Date(time-72*3_600_000)},defaultSettings,time)).toBe(100);
    expect(priorityFor({severity:"low",duplicateCount:0,createdAt:new Date(time)},defaultSettings,time)).toBe(15);
    expect(priorityFor({severity:"medium",duplicateCount:2,createdAt:new Date(time-36*3_600_000)},defaultSettings,time)).toBe(53.5);
    expect(priorityFor({severity:"high",duplicateCount:99,createdAt:new Date(time-1000*3_600_000),status:"resolved"})).toBe(0);
    expect(priorityFor({severity:"low",duplicateCount:-5,createdAt:new Date(time+10000)},defaultSettings,time)).toBe(15);
  });
  it("sorts severity before numeric priority",()=>{
    const rows=[{severity:"low" as const,priority:100,createdAt:new Date()},{severity:"high" as const,priority:60,createdAt:new Date()}];
    expect(sortReports(rows)[0].severity).toBe("high");
  });
  it("requires matching location, zone, category, recent time and perceptual similarity",()=>{
    const a={parkId:"raghdan",zone:"الجلسات",category:"waste",imageHash:"0000000000000000",createdAt:new Date()};
    expect(isDuplicate(a,{...a,imageHash:"000000000000000f"})).toBe(true);
    expect(isDuplicate(a,{...a,zone:"الأشجار"})).toBe(false);
    expect(isDuplicate(a,{...a,parkId:"khairah"})).toBe(false);
    expect(isDuplicate(a,{...a,category:"fire"})).toBe(false);
    expect(isDuplicate(a,{...a,createdAt:new Date(a.createdAt.getTime()-86_400_000)})).toBe(false);
    expect(isDuplicate(a,{...a,imageHash:"ffffffffffffffff"})).toBe(false);
    expect(isDuplicate({...a,category:"none"},{...a,category:"none"})).toBe(false);
    expect(hamming("0000000000000000","ffffffffffffffff")).toBe(64);
    expect(hamming("bad","bad")).toBe(64);
  });
  it("rejects invalid weights, out of range thresholds and unknown fields",()=>{
    expect(settingsSchema.safeParse({...defaultSettings,weights:{severity:.7,duplicate:.25,waiting:.15}}).success).toBe(false);
    expect(settingsSchema.safeParse({...defaultSettings,degradationThreshold:101}).success).toBe(false);
    expect(settingsSchema.safeParse({...defaultSettings,extra:true}).success).toBe(false);
  });
});
describe("permissions and workflow",()=>{
  it("permits only actual staff and admins to modify",()=>{
    expect(canWrite(null)).toBe(false); expect(canWrite(session("demo"))).toBe(false);
    expect(()=>requireRole(session("demo"))).toThrow(ApiError);
    expect(()=>requireRole(session("staff"),true)).toThrow(ApiError);
    expect(()=>requireRole(null)).toThrow(ApiError);
    expect(()=>requireRole(session("staff"))).not.toThrow();
    expect(()=>requireRole(session("admin"),true)).not.toThrow();
  });
  it("requires a completion image and rejection reason, and rejects skipped steps",()=>{
    expect(()=>validateTransition("processing","resolved",false)).toThrow("صورة");
    expect(()=>validateTransition("processing","resolved",true)).not.toThrow();
    expect(()=>validateTransition("new","resolved",true)).toThrow("انتقال");
    expect(()=>validateTransition("review","rejected",false," ")).toThrow("سبب");
    expect(()=>validateTransition("review","rejected",false,"بلاغ غير بيئي")).not.toThrow();
    expect(()=>validateTransition("resolved","review",true)).not.toThrow();
  });
  it("does not create clean-image tasks without explicit human review",()=>{
    expect(()=>assertReportable({...analysis,category:"none"})).toThrow();
    expect(()=>assertReportable({...analysis,category:"none"},true)).not.toThrow();
    expect(()=>assertReportable({...analysis,imageClear:false},true)).toThrow("غير واضحة");
  });
  it("neutralizes CSV formulas including whitespace prefixes and quotes",()=>{
    expect(csvCell("  =HYPERLINK(\"bad\")")).toBe('"\'  =HYPERLINK(""bad"")"');
    expect(csvCell("+cmd")).toBe('"\'+cmd"');
    expect(csvCell("a,b")).toBe('"a,b"');
  });
});
describe("upload validation and EXIF removal",()=>{
  it("rejects false MIME, undersized and oversized images",async()=>{
    await expect(sanitizeImage("data:image/png;base64,"+Buffer.from("not an image").toString("base64"))).rejects.toThrow();
    const small=await sharp({create:{width:200,height:220,channels:3,background:"green"}}).png().toBuffer();
    await expect(sanitizeImage("data:image/png;base64,"+small.toString("base64"))).rejects.toThrow("200");
    await expect(sanitizeImage("x".repeat(11_200_001))).rejects.toThrow("8");
  });
  it("re-encodes supported pixels and strips metadata including orientation",async()=>{
    const image=await sharp({create:{width:320,height:260,channels:3,background:"green"}}).withMetadata({orientation:6}).jpeg().toBuffer();
    const result=await sanitizeImage("data:image/jpeg;base64,"+image.toString("base64"));
    const meta=await sharp(result.bytes).metadata();
    expect(meta.exif).toBeUndefined(); expect(meta.orientation).toBeUndefined();
    expect(result.hash).toMatch(/^[a-f0-9]{16}$/); expect(meta.width).toBe(260); expect(meta.height).toBe(320);
  });
});
describe("genuine model response handling",()=>{
  beforeEach(()=>vi.mocked(invokeLLM).mockReset());
  it("sends an explicit multimodal model with strict schema and low reasoning",async()=>{
    vi.mocked(invokeLLM).mockResolvedValue({choices:[{message:{content:JSON.stringify(analysis)}}]} as never);
    expect(await invokeVisualAnalysis("https://private.test/signed")).toEqual(analysis);
    const call=vi.mocked(invokeLLM).mock.calls[0][0];
    expect(call.model).toBe("gemini-3-flash-preview"); expect(call.max_tokens).toBe(1000);
    expect(call.reasoning).toEqual({effort:"low"});
    expect(call.response_format?.type).toBe("json_schema");
    expect(JSON.stringify(call.messages)).toContain("image_url");
  });
  it("fails honestly on absent vision, empty content or invalid output without fallback or retry",async()=>{
    for (const value of [{error:{message:"vision unsupported"}},{choices:[{message:{content:null}}]},{choices:[{message:{content:'{"category":"made-up"}'}}]}]) {
      vi.mocked(invokeLLM).mockResolvedValue(value as never);
      await expect(analyzeImage("data:image/jpeg;base64,abc")).rejects.toMatchObject({status:503});
    }
    expect(invokeLLM).toHaveBeenCalledTimes(3);
  });
});
