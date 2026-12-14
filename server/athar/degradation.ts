import type { ReportStatus, Severity } from "../../shared/athar";
import { severityScore } from "./rules";
export type DegradationRow={id?:string;parentId:string|null;status:ReportStatus;severity:Severity;createdAt:Date|string;duplicateCount?:number};
/** Experimental workload proxy, not scientific degradation or reports per square metre. */
export function degradationIndexFor(rows:DegradationRow[],stamp=Date.now()):number|null {
  if (!rows.length) return null;
  const active=rows.filter(r=>!r.parentId && r.status!=="resolved" && r.status!=="rejected");
  if (!active.length) return 0;
  const meanSeverity=active.reduce((s,r)=>s+severityScore[r.severity],0)/active.length;
  const tasks=Math.min(active.length/10,1)*100;
  const duplicates=active.reduce((s,r)=>s+(r.id ? rows.filter(c=>c.parentId===r.id).length : (r.duplicateCount ?? 0)),0);
  const recurrence=Math.min(duplicates/5,1)*100;
  const waiting=active.reduce((s,r)=>s+Math.min(72,Math.max(0,(stamp-new Date(r.createdAt).getTime())/3_600_000)),0)/active.length/72*100;
  const density=active.length/rows.length*100;
  return Math.max(0,Math.min(100,Math.round(meanSeverity*.45+tasks*.15+recurrence*.15+waiting*.15+density*.10)));
}
