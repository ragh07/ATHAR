// Explicit opt-in integration check. Exactly one invokeLLM call; not part of Vitest.
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { invokeVisualAnalysis, VISION_MODEL } from "./vision";
const image = await sharp(await readFile("client/public/images/raghadan-trail.jpg")).resize({ width: 512, height: 512, fit: "inside" }).jpeg({quality: 65}).toBuffer();
try {
  const analysis = await invokeVisualAnalysis(`data:image/jpeg;base64,${image.toString("base64")}`);
  console.log(JSON.stringify({model: VISION_MODEL, image:"raghadan-trail.jpg", bytes:image.length, success:true, analysis},null,2));
} catch (error) {
  console.log(JSON.stringify({model: VISION_MODEL, image:"raghadan-trail.jpg", bytes:image.length, success:false, error:error instanceof Error ? error.message : String(error)},null,2));
  process.exitCode = 1;
}
