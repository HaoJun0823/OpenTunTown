/**
 * 实体序列化布局：0x14FC1–0x150CD（读）、0x151A5–0x15259（写）。
 * 先是 N 个 u32，再是 N 个 22-byte record。真实地图对照尚未完成。
 * 字段含义未经证实者保留 offset 命名；不从 IDA 猜测剧情/战斗规则。
 */
export const ENTITY_RECORD_SIZE = 22;

export interface EntityRecord {
  field00: number;
  field02: number;
  signed04: number;
  signed05: number;
  field06: number;
  field08: number;
  field09: number;
  field10: number;
  field11: number;
  field12: number;
  field14: number;
  field16: number;
  field18: number;
  field20: number;
}

export interface EntitySection {
  prefixValues: number[];
  records: EntityRecord[];
  nextOffset: number;
}

/** 原版把 +11 字节复制到低/高字节；此处保留磁盘值，按需展开。 */
export function expandEntityByte(value: number): number {
  if (!Number.isInteger(value) || value < 0 || value > 255) throw new RangeError('Expected u8');
  return value * 0x101;
}

export function readEntitySection(bytes: Uint8Array, offset: number, count: number): EntitySection {
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > bytes.length ||
      !Number.isSafeInteger(count) || count < 0 ||
      count > Math.floor((bytes.length - offset) / (4 + ENTITY_RECORD_SIZE))) {
    throw new RangeError('Truncated or invalid entity section');
  }
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const prefixValues: number[] = [];
  for (let i = 0; i < count; i++) prefixValues.push(v.getUint32(offset + 4 * i, true));
  let p = offset + 4 * count;
  const records: EntityRecord[] = [];
  for (let i = 0; i < count; i++, p += ENTITY_RECORD_SIZE) {
    const word = (n: number) => v.getUint16(p + n, true);
    const byte = (n: number) => v.getUint8(p + n);
    records.push({
      field00: word(0), field02: word(2), signed04: v.getInt8(p + 4), signed05: v.getInt8(p + 5),
      field06: word(6), field08: byte(8), field09: byte(9), field10: byte(10), field11: byte(11),
      field12: word(12), field14: word(14), field16: word(16), field18: word(18), field20: word(20),
    });
  }
  return { prefixValues, records, nextOffset: p };
}

function assertInteger(value: number, min: number, max: number, field: string): void {
  if (!Number.isInteger(value) || value < min || value > max) throw new RangeError(`Invalid ${field}`);
}

/**
 * 原版 pack：非零的运行时覆盖值先替换 prefixValues，再写回记录。
 * 这里通过显式参数表达该行为，不直接修改调用者的数据。
 */
export function writeEntitySection(section: Pick<EntitySection, 'prefixValues' | 'records'>,
                                   overrides?: readonly number[]): Uint8Array {
  const count = section.records.length;
  if (section.prefixValues.length !== count || (overrides && overrides.length !== count)) {
    throw new Error('Entity prefix/record count mismatch');
  }
  const bytes = new Uint8Array(count * (4 + ENTITY_RECORD_SIZE));
  const v = new DataView(bytes.buffer);
  for (let i = 0; i < count; i++) {
    const original = section.prefixValues[i];
    const override = overrides?.[i] ?? 0;
    assertInteger(original, 0, 0xffffffff, 'prefix');
    assertInteger(override, 0, 0xffffffff, 'override');
    v.setUint32(4 * i, override || original, true);
  }
  let p = 4 * count;
  for (const record of section.records) {
    function word(n: number, value: number): void {
      assertInteger(value, 0, 65535, `field${n}`); v.setUint16(p + n, value, true);
    }
    function byte(n: number, value: number): void {
      assertInteger(value, 0, 255, `field${n}`); v.setUint8(p + n, value);
    }
    word(0, record.field00); word(2, record.field02);
    assertInteger(record.signed04, -128, 127, 'signed04');
    assertInteger(record.signed05, -128, 127, 'signed05');
    v.setInt8(p + 4, record.signed04); v.setInt8(p + 5, record.signed05);
    word(6, record.field06);
    byte(8, record.field08); byte(9, record.field09); byte(10, record.field10); byte(11, record.field11);
    word(12, record.field12); word(14, record.field14); word(16, record.field16);
    word(18, record.field18); word(20, record.field20);
    p += ENTITY_RECORD_SIZE;
  }
  return bytes;
}
