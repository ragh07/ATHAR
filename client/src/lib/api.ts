export async function api<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  let token: string | null = null;
  try {
    const raw = sessionStorage.getItem("manus-cookie");
    const pair = raw
      ?.split(";")
      .find(part => part.trim().startsWith("webdev_app_session="));
    token = pair?.trim().slice("webdev_app_session=".length) || null;
  } catch {}
  const response = await fetch("/api/athar" + path, {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await response
    .json()
    .catch(() => ({ error: "تعذر الاتصال بالخادم، حاول مرة أخرى." }));
  if (!response.ok) throw new Error(body.error || "حدث خطأ غير متوقع.");
  return body;
}
export async function readImage(file: File): Promise<string> {
  if (!["image/jpeg", "image/png"].includes(file.type))
    throw new Error("يرجى اختيار صورة بصيغة JPG أو PNG.");
  if (file.size > 8 * 1024 * 1024)
    throw new Error("يجب ألا يتجاوز حجم الصورة 8 ميغابايت.");
  const image = await createImageBitmap(file);
  if (image.width < 200 || image.height < 200) {
    image.close();
    throw new Error(
      "الصورة صغيرة جدًا. استخدم صورة لا تقل أبعادها عن 200 × 200."
    );
  }
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 1800 / Math.max(image.width, image.height));
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.88);
}
