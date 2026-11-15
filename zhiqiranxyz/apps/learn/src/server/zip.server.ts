import { DataError } from "./platform/database.server";

// ZIP32 STORE, streaming data descriptors, UTF-8 names; bounded to 16 files / 64 MiB.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function updateCrc(crc: number, data: Buffer) {
  for (const byte of data) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return crc;
}
export async function* zipEntries(
  entries: AsyncIterable<{ name: string; bytes: AsyncIterable<Buffer> }>,
  limits = { entries: 17, dataBytes: 68157440 },
) {
  const central: Buffer[] = [];
  let offset = 0,
    count = 0;
  for await (const entry of entries) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(entry.name) || ++count > limits.entries)
      throw new DataError("PACKAGE_LIMIT");
    const name = Buffer.from(entry.name),
      start = offset,
      header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x808, 6);
    header.writeUInt16LE(33, 12);
    header.writeUInt16LE(name.length, 26);
    yield header;
    yield name;
    offset += header.length + name.length;
    let crc = 0xffffffff,
      size = 0;
    for await (const data of entry.bytes) {
      size += data.length;
      offset += data.length;
      if (offset > limits.dataBytes) throw new DataError("PACKAGE_LIMIT");
      crc = updateCrc(crc, data);
      yield data;
    }
    crc = (crc ^ 0xffffffff) >>> 0;
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50);
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(size, 8);
    descriptor.writeUInt32LE(size, 12);
    yield descriptor;
    offset += 16;
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x808, 8);
    c.writeUInt16LE(33, 14);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(size, 20);
    c.writeUInt32LE(size, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(start, 42);
    central.push(c, name);
  }
  const start = offset;
  for (const b of central) {
    yield b;
    offset += b.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(offset - start, 12);
  end.writeUInt32LE(start, 16);
  yield end;
}
