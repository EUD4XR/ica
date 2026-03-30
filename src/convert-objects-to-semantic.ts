import fs from "fs";
import path from "path";

const INPUT_FILE = path.resolve("./Get_Real_and_Virtual_Objects-1770996645592.json");
const OUTPUT_DIR = path.resolve("./objects");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function clean(value: any): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function buildRealObjectText(name: string, obj: any): string {
  const entities = obj.entities.map((e: any) => `
Entity id: ${e.entity_id}
State: ${e.state}
Attributes:
${Object.entries(e.attributes || {})
      .map(([k, v]) => `  - ${k}: ${clean(v)}`)
      .join("\n")}
Services:
${(e.services || []).map((s: string) => `  - ${s}`).join("\n") || "  - none"}
`).join("\n");

  return `
Object type: real
Name: ${name}

Entities:
${entities}
`.trim();
}

function buildVirtualObjectText(obj: any): string {
  const components = (obj.components || []).map((c: string) => `- ${c}`).join("\n");

  const descriptions = Object.entries(obj.description || {})
      .map(([k, v]) => `- ${k}: ${clean(v)}`)
      .join("\n");

  const services = (obj.services || []).map((s: any) => `
Verb: ${s.verb}
Description: ${clean(s.description)}
Format:
${clean(s.format)}
Arg type: ${clean(s.arg_type)}
`).join("\n");

  const properties = (obj.properties || []).map((p: any) => `
Name: ${p.name}
Type: ${p.type}
Current value: ${clean(p["current value"])}
Description: ${clean(p.description)}
`).join("\n");

  return `
Object type: virtual
Name: ${obj.name}

Components:
${components || "None"}

Component descriptions:
${descriptions || "None"}

Properties:
${properties || "None"}

Services:
${services || "None"}
`.trim();
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w\-]/g, "_");
}

function generateFiles() {
  ensureDir(OUTPUT_DIR);

  const raw = fs.readFileSync(INPUT_FILE, "utf-8");
  const data = JSON.parse(raw);

  // REAL OBJECTS
  for (const [name, obj] of Object.entries<any>(data.real_objects)) {
    const content = buildRealObjectText(name, obj);
    const fileName = sanitizeFileName(name) + ".txt";

    fs.writeFileSync(path.join(OUTPUT_DIR, fileName), content);
    console.log("Created:", fileName);
  }

  // VIRTUAL OBJECTS
  for (const obj of data.virtual_objects) {
    const content = buildVirtualObjectText(obj);
    const fileName = sanitizeFileName(obj.name) + ".txt";

    fs.writeFileSync(path.join(OUTPUT_DIR, fileName), content);
    console.log("Created:", fileName);
  }

  console.log("All object files generated.");
}

generateFiles();
