import { expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { convertDocument, DOCX, validateDocx } from "../src/server/document-converter.server";

it("F0501-DOCX-CONVERT actually rasterizes all DOCX pages in isolation and returns only PNG", async () => {
  const source = await readFile("content/fixtures/file-review/source.docx");
  const preview = await convertDocument({ mime: DOCX, bytes: source });
  expect(preview.pages).toHaveLength(2);
  for (const page of preview.pages) {
    expect(page.width).toBeGreaterThan(100);
    expect(page.height).toBeLessThanOrEqual(1400);
    expect(page.png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(page.png.equals(source)).toBe(false);
    expect(page.png.includes(Buffer.from("ORIGINAL_"))).toBe(false);
  }
}, 60000);
it("F0501-DOCX F0701-PAGEFIELD admits only static footer PAGE and rejects dynamic fields, external relationships, DDE, traversal and expansion bombs", async () => {
  expect(() => validateDocx(Buffer.alloc(100))).toThrow();
  const { deflateRawSync, crc32 } = await import("node:zlib");
  const zip = (entries: [string, string][]) => {
    let offset = 0;
    const local: Buffer[] = [],
      central: Buffer[] = [];
    for (const [name, text] of entries) {
      const n = Buffer.from(name),
        data = Buffer.from(text),
        packed = deflateRawSync(data),
        h = Buffer.alloc(30),
        c = Buffer.alloc(46);
      h.writeUInt32LE(0x04034b50);
      h.writeUInt16LE(8, 8);
      h.writeUInt32LE(crc32(data), 14);
      h.writeUInt32LE(packed.length, 18);
      h.writeUInt32LE(data.length, 22);
      h.writeUInt16LE(n.length, 26);
      c.writeUInt32LE(0x02014b50);
      c.writeUInt16LE(8, 10);
      c.writeUInt32LE(crc32(data), 16);
      c.writeUInt32LE(packed.length, 20);
      c.writeUInt32LE(data.length, 24);
      c.writeUInt16LE(n.length, 28);
      c.writeUInt32LE(offset, 42);
      local.push(h, n, packed);
      central.push(c, n);
      offset += h.length + n.length + packed.length;
    }
    const cd = Buffer.concat(central),
      e = Buffer.alloc(22);
    e.writeUInt32LE(0x06054b50);
    e.writeUInt16LE(entries.length, 8);
    e.writeUInt16LE(entries.length, 10);
    e.writeUInt32LE(cd.length, 12);
    e.writeUInt32LE(offset, 16);
    return Buffer.concat([...local, cd, e]);
  };
  const basic: [string, string][] = [
    ["[Content_Types].xml", "<Types/>"],
    ["word/document.xml", "<document/>"],
    ["_rels/.rels", "<Relationships/>"],
  ];
  expect(() => validateDocx(zip(basic))).not.toThrow();
  expect(() =>
    validateDocx(
      zip([...basic, ["word/footer1.xml", '<w:fldSimple w:instr="PAGE"/>']]),
    ),
  ).not.toThrow();
  for (const entry of [
    ["word/field.xml", '<w:fldSimple w:instr="PAGE"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="DATE"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="PAGE" w:dirty="true"/>'],
    [
      "word/footer1.xml",
      '<w:fldSimple w:instr="INCLUDETEXT file:///outside"/>',
    ],
    ["word/footer1.xml", '<w:fldSimple w:instr="DDEAUTO"/>'],
    ["word/footer1.xml", '<w:fldSimple w:instr="PAGE"><w:r/></w:fldSimple>'],
    [
      "word/_rels/document.xml.rels",
      '<Relationship TargetMode="Ex&#116;ernal" Target="file:///outside"/>',
    ],
    ["word/field.xml", "<w:instrText>DDEAUTO</w:instrText>"],
    ["../escape.xml", "<x/>"],
    ["word/bomb.xml", "A".repeat(300000)],
  ] as [string, string][])
    expect(() => validateDocx(zip([...basic, entry]))).toThrow();
});
