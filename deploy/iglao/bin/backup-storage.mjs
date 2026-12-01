#!/usr/bin/env node
// Tamurt Jobs — writes every file of the Supabase Storage buckets (CVs, verification documents,
// logos) as a tar archive on standard output, for backup-files.sh to encrypt on the fly: no clear
// copy of these personal data is ever written to the server's disk. No dependency (Node 22).
//
//   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SECRET_KEY=… node backup-storage.mjs > files.tar
//   BACKUP_BUCKETS=resumes,verification-documents,company-logos   (default)
//
// The summary (file counts per bucket) goes to standard error; names and contents are never logged.

const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.SUPABASE_SECRET_KEY ?? "";
const buckets = (process.env.BACKUP_BUCKETS ?? "resumes,verification-documents,company-logos").split(",").filter(Boolean);
if (!base || !key) {
  console.error("backup-storage: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required.");
  process.exit(2);
}
if (process.stdout.isTTY) {
  console.error("backup-storage: refusing to write an archive to a terminal; pipe it to age.");
  process.exit(2);
}
const headers = { apikey: key, Authorization: `Bearer ${key}` };

/** Objects and folders directly under `prefix` (Supabase lists one level at a time). */
async function list(bucket, prefix) {
  const items = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${base}/storage/v1/object/list/${bucket}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!res.ok) throw new Error(`listing of bucket ${bucket} failed: HTTP ${res.status}`);
    const page = await res.json();
    items.push(...page);
    if (page.length < 1000) return items;
  }
}

async function walk(bucket, prefix, found) {
  for (const item of await list(bucket, prefix)) {
    const name = prefix ? `${prefix}/${item.name}` : item.name;
    if (item.id === null) await walk(bucket, name, found);
    else found.push(name);
  }
  return found;
}

// --- Minimal tar (ustar) writer -------------------------------------------------------------
function octal(value, width) {
  return value.toString(8).padStart(width - 1, "0") + "\0";
}
function splitName(fullName) {
  if (Buffer.byteLength(fullName) <= 100) return { name: fullName, prefix: "" };
  for (let i = fullName.length - 1; i > 0; i--) {
    if (fullName[i] !== "/") continue;
    const prefix = fullName.slice(0, i);
    const name = fullName.slice(i + 1);
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100) return { name, prefix };
  }
  throw new Error("object name too long for a tar archive");
}
function header(fullName, size) {
  const block = Buffer.alloc(512, 0);
  const { name, prefix } = splitName(fullName);
  block.write(name, 0, 100, "utf8");
  block.write(octal(0o600, 8), 100, 8, "ascii");
  block.write(octal(0, 8), 108, 8, "ascii");
  block.write(octal(0, 8), 116, 8, "ascii");
  block.write(octal(size, 12), 124, 12, "ascii");
  block.write(octal(Math.floor(Date.now() / 1000), 12), 136, 12, "ascii");
  block.write("        ", 148, 8, "ascii");
  block.write("0", 156, 1, "ascii");
  block.write("ustar\0", 257, 6, "ascii");
  block.write("00", 263, 2, "ascii");
  block.write(prefix, 345, 155, "utf8");
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8, "ascii");
  return block;
}
function write(chunk) {
  return new Promise((resolve, reject) => {
    if (process.stdout.write(chunk)) resolve();
    else process.stdout.once("drain", resolve);
    process.stdout.once("error", reject);
  });
}

let total = 0;
for (const bucket of buckets) {
  const names = await walk(bucket, "", []);
  for (const name of names) {
    const res = await fetch(`${base}/storage/v1/object/authenticated/${bucket}/${name.split("/").map(encodeURIComponent).join("/")}`, { headers });
    if (!res.ok) throw new Error(`download from bucket ${bucket} failed: HTTP ${res.status}`);
    const data = Buffer.from(await res.arrayBuffer());
    const entry = `${bucket}/${name}`;
    if (entry.split("/").some((part) => part === ".." || part === "")) throw new Error(`unexpected object name in bucket ${bucket}`);
    await write(header(entry, data.length));
    await write(data);
    const padding = (512 - (data.length % 512)) % 512;
    if (padding) await write(Buffer.alloc(padding, 0));
  }
  total += names.length;
  console.error(`backup-storage: ${bucket}: ${names.length} file(s)`);
}
await write(Buffer.alloc(1024, 0));
console.error(`backup-storage: ${total} file(s) in total`);
