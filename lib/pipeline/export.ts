import JSZip from "jszip";
import type { UploadedPhoto } from "@/lib/types";

export async function createZip(
  photos: UploadedPhoto[],
  zipName: string,
): Promise<void> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const photo of photos) {
    let name = photo.name;
    if (usedNames.has(name)) {
      const dot = name.lastIndexOf(".");
      const base = dot > 0 ? name.slice(0, dot) : name;
      const ext = dot > 0 ? name.slice(dot) : "";
      let counter = 1;
      while (usedNames.has(name)) {
        name = `${base} (${counter})${ext}`;
        counter++;
      }
    }
    usedNames.add(name);

    const data = await photo.file.arrayBuffer();
    zip.file(name, data);
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName;
  a.click();
  URL.revokeObjectURL(url);
}
