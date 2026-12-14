import "dotenv/config";
import { randomBytes, createHash } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { installBootstrap } from "./bootstrap";

const file="/home/ubuntu/athar-admin-setup.txt";
const code=randomBytes(32).toString("hex");
const expiresAt=new Date(Date.now()+7*86_400_000);
let created=false;
try {
  await writeFile(file,[
    "تهيئة مسؤول أثر — ملف سري للمالك فقط",
    "",
    "افتح موقع أثر ثم المسار /setup من الرابط الأساسي نفسه.",
    "سجّل الدخول بحساب Manus الشخصي الذي تريد منحه إدارة المنصة.",
    "إذا كنت في وضع العرض التجريبي فاخرج منه أولًا، ثم سجّل الدخول الحقيقي.",
    "ألصق الرمز التالي في حقل رمز التهيئة؛ لا تضعه في رابط URL ولا تشاركه علنًا:",
    code,
    "",
    `صالح حتى: ${expiresAt.toISOString()}`,
    "يُستخدم مرة واحدة فقط، ولا يعمل إن كان هناك مسؤول مُفعّل بالفعل.",
    "بعد النجاح افتح /dashboard. احذف هذا الملف السري بعد الاستخدام.",
    "من يحصل على هذا الملف ويملك حساب Manus يستطيع استهلاك التهيئة؛ احتفظ به خاصًا.",
    "",
  ].join("\n"),{encoding:"utf8",mode:0o600,flag:"wx"});
  created=true;
  await installBootstrap(createHash("sha256").update(code).digest("hex"),expiresAt);
  console.log(JSON.stringify({created:true,file,expiresAt:expiresAt.toISOString(),plaintextLogged:false,databaseStoresHashOnly:true}));
  process.exit(0);
} catch(error) {
  if(created) await unlink(file).catch(()=>{});
  console.error(error instanceof Error && error.name==="ApiError" ? error.message : "لم تُنشأ التهيئة؛ تحقق من الترحيلات وعدم وجود ملف تهيئة سابق أو مسؤول قائم");
  process.exit(1);
}
