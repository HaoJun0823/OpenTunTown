import { describe, expect, it } from 'vitest';
import { LskArchive } from '../src/core/resource/LskArchive.js';
import { decodeYj2Experimental, parseYj2Payload } from '../src/core/resource/Yj2Decode.js';
import { decodeRaw, decodeYj3, parseYjHeader, type YjBlock } from '../src/core/YjDecode.js';
import { readEntitySection, writeEntitySection, expandEntityByte, type EntityRecord } from '../src/core/scene/EntityRecords.js';
import { tickClock } from '../src/core/time/GameClock.js';

function bytes(...values: number[]): Uint8Array { return Uint8Array.from(values); }
function yj(magic: string, rawSize: number, payload: Uint8Array): Uint8Array {
  const result = new Uint8Array(12 + payload.length);
  result.set(Array.from(magic, c => c.charCodeAt(0)));
  const view = new DataView(result.buffer);
  view.setUint32(4, rawSize, true);
  view.setUint32(8, result.length, true);
  result.set(payload, 12);
  return result;
}
function archive(...blocks: Uint8Array[]): Uint8Array {
  const result = new Uint8Array((blocks.length + 1) * 4 + blocks.reduce((n, b) => n + b.length, 0));
  const v = new DataView(result.buffer);
  let p = (blocks.length + 1) * 4;
  blocks.forEach((b, i) => { v.setUint32(i * 4, p, true); result.set(b, p); p += b.length; });
  v.setUint32(blocks.length * 4, p, true);
  return result;
}
function block(magic: string, rawSize: number, payload: Uint8Array): YjBlock {
  return { magic, rawSize, packedSize: payload.length + 12, payload };
}

// 合成数据：三个表组各 1 项，根的两个槽均为叶子。
// 这里只验证代码结构与静态汇编推导，不能代替真实 WSK/SMMAP 验证。
function yj2Payload(bitString: string, literalCount: number, refLength = 3): Uint8Array {
  const control = new Uint8Array(4);
  new DataView(control.buffer).setUint32(0, ((1 << 29) | (1 << 17) | (1 << 11)) >>> 0, true);
  const word = new Uint8Array(4);
  new DataView(word.buffer).setUint32(0, Number.parseInt(bitString.padEnd(32, '0'), 2), true);
  return bytes(...control, literalCount, 0, refLength, 0, 0, // 组 0、4、6
    1, 0xff, 65, 66, 67, 68, 69, 70, 71, 72, ...word);
}

describe('LSK container', () => {
  it('locates blocks, retains raw formats, and unwraps raw YJ', () => {
    const file = new LskArchive(archive(bytes(82, 73, 70, 70), yj('YJ_2', 3, bytes(7, 8, 9))));
    expect(file.count).toBe(2);
    expect([...file.decode(0)]).toEqual([82, 73, 70, 70]);
    expect([...file.decode(1)]).toEqual([7, 8, 9]);
    expect(file.header(1)?.packedSize).toBe(15);
  });
  it('supports empty blocks and excludes the final EOF offset', () => {
    const file = new LskArchive(archive(bytes(), bytes(1,2), bytes()));
    expect(file.count).toBe(3);
    expect(file.block(0).length).toBe(0);
    expect([...file.decode(1)]).toEqual([1,2]);
    expect(file.block(2).length).toBe(0);
    expect(() => file.block(3)).toThrow();
  });
  it('strips one byte of container padding from a YJ block', () => {
    const file = new LskArchive(archive(bytes(...yj('YJ_2', 2, bytes(5,6)), 0)));
    expect(file.header(0)?.payload.length).toBe(2);
    expect([...file.decode(0)]).toEqual([5,6]);
  });
  it('rejects non-monotonic and out-of-range offsets', () => {
    expect(() => new LskArchive(bytes(8, 0, 0, 0, 8, 0, 0, 0, 1))).toThrow();
    expect(() => new LskArchive(bytes(8, 0, 0, 0, 20, 0, 0, 0, 1))).toThrow();
  });
  it('rejects mismatched block sizes and invalid indices', () => {
    const packed = yj('YJ_2', 2, bytes(7, 8));
    new DataView(packed.buffer).setUint32(8, 99, true);
    const file = new LskArchive(archive(packed));
    expect(() => file.decode(0)).toThrow();
    expect(() => file.block(-1)).toThrow();
  });
  it('allows explicitly disabling compressed YJ_2', () => {
    const file = new LskArchive(archive(yj('YJ_2', 100, bytes(1, 2, 3))));
    expect(() => file.decode(0, { experimentalYj2: false })).toThrow(/unverified/);
  });
});

describe('YJ safety and RLE', () => {
  it('reads headers from a subarray without losing byteOffset', () => {
    const data = bytes(0, ...yj('YJ_3', 3, bytes(1, 2, 3)), 0).subarray(1);
    expect(parseYjHeader(data, 0, data.length - 1)?.rawSize).toBe(3);
  });
  it('rejects truncated raw blocks', () => {
    expect(() => decodeRaw(block('YJ_2', 4, bytes(1, 2)))).toThrow();
  });
  it('decodes escape, small count, u16 and u32 count', () => {
    const input = bytes(0xaa, 0x42, 0xaa, 1, 0xaa, 4, 7, 0xaa, 3, 3, 0, 8,
      0xaa, 2, 2, 0, 0, 0, 9, 0xaa, 0);
    expect([...decodeYj3(block('YJ_3', 11, input))]).toEqual([0x42, 0xaa, 7, 7, 7, 7, 8, 8, 8, 9, 9]);
  });
  it('rejects incomplete, overflowing and early-ended commands', () => {
    expect(() => decodeYj3(block('YJ_3', 3, bytes(0xaa, 0xaa, 2, 1)))).toThrow();
    expect(() => decodeYj3(block('YJ_3', 3, bytes(0xaa, 0xaa, 4, 1)))).toThrow();
    expect(() => decodeYj3(block('YJ_3', 3, bytes(0xaa, 0xaa, 0)))).toThrow();
  });
  it('honors output limits', () => {
    expect(() => decodeYj3(block('YJ_3', 100, bytes(0xaa)), 10)).toThrow();
  });
});

describe('YJ_2', () => {
  it('parses group counts and decodes literal runs', () => {
    const input = yj2Payload('0000101', 4); // prefix 000, symbols A B A B
    const h = parseYj2Payload(input);
    expect(h.literalTable[0]).toBe(4);
    expect(h.lengthTable[0]).toBe(3);
    expect(h.distanceBits[0]).toBe(0);
    expect([...decodeYj2Experimental(block('YJ_2', 4, input))]).toEqual([65, 66, 65, 66]);
  });
  it('selects fixed single-reference mode from selector 2', () => {
    const input = yj2Payload('000000000', 1);
    input[1] |= 4; // control bits 10:9 = 2
    expect([...decodeYj2Experimental(block('YJ_2', 4, input))]).toEqual([65, 65, 65, 65]);
    input[1] |= 2; // selector 3 has no table entry
    expect(() => decodeYj2Experimental(block('YJ_2', 4, input))).toThrow(/selector/);
  });
  it('decodes one-bit and variable reference counts from selector', () => {
    for (const [selector, bit] of [[0, '1'], [1, '0']] as const) {
      const control = new Uint8Array(4);
      new DataView(control.buffer).setUint32(0, ((1 << 29) | (1 << 23) | (1 << 17) | (1 << 11) | (selector << 9)) >>> 0, true);
      const word = new Uint8Array(4);
      new DataView(word.buffer).setUint32(0, Number.parseInt(('0000' + bit + '00000').padEnd(32, '0'), 2), true);
      const input = bytes(...control, 1,0, 1,0, 3,0, 0, 1,0xff,65,66,67,68,69,70,71,72,...word);
      expect([...decodeYj2Experimental(block('YJ_2',4,input))]).toEqual([65,65,65,65]);
    }
  });
  it('preserves sequential internal node IDs through a mixed flag group', () => {
    // flags 0x7f: root left branch=1, root right=leaf A; node 1 left=leaf B.
    const input = bytes(0, 0, 0, 0x20, 1, 0, 1, 0x7f, 65, 66, 67, 68, 69, 70, 71,
      0, 0, 0, 0);
    expect([...decodeYj2Experimental(block('YJ_2', 1, input))]).toEqual([66]);
  });
  it('reads bitstream across 32-bit words', () => {
    const input = yj2Payload('000' + '1'.repeat(29), 35);
    const tail = bytes(0, 0, 0, 0xfc);
    const decoded = decodeYj2Experimental(block('YJ_2', 35, bytes(...input, ...tail)));
    expect([...decoded]).toEqual(Array(35).fill(66));
  });
});

const entity: EntityRecord = {
  field00: 0x1234, field02: 0xabcd, signed04: -128, signed05: -1,
  field06: 0x5678, field08: 3, field09: 0x18, field10: 9, field11: 0x45,
  field12: 1, field14: 2, field16: 3, field18: 4, field20: 5,
};
describe('entity section', () => {
  it('uses an independent u32 prefix followed by 22-byte records', () => {
    const encoded = writeEntitySection({ prefixValues: [0x12345678, 99], records: [entity, entity] });
    expect(encoded.length).toBe(52);
    expect([...encoded.slice(0, 12)]).toEqual([0x78, 0x56, 0x34, 0x12, 99, 0, 0, 0, 0x34, 0x12, 0xcd, 0xab]);
    const data = readEntitySection(bytes(0, ...encoded, 0), 1, 2);
    expect(data.records).toEqual([entity, entity]);
    expect(data.prefixValues).toEqual([0x12345678, 99]);
    expect(data.nextOffset).toBe(53);
    expect([...writeEntitySection(data)]).toEqual([...encoded]);
  });
  it('uses nonzero prefix overrides and duplicates the packed byte', () => {
    const section = { prefixValues: [10, 20], records: [entity, entity] };
    const data = readEntitySection(writeEntitySection(section, [0, 99]), 0, 2);
    expect(data.prefixValues).toEqual([10, 99]);
    expect(section.prefixValues).toEqual([10, 20]);
    expect(expandEntityByte(0x45)).toBe(0x4545);
  });
  it('rejects truncation and invalid fields', () => {
    expect(() => readEntitySection(new Uint8Array(25), 0, 1)).toThrow();
    expect(() => writeEntitySection({ prefixValues: [1], records: [{ ...entity, signed04: 128 }] })).toThrow();
  });
});

describe('clock', () => {
  it('carries centiseconds through hours without mutating the source', () => {
    const original = { hours: 1, minutes: 59, seconds: 59, centiseconds: 99 };
    expect(tickClock(original)).toEqual({ hours: 2, minutes: 0, seconds: 0, centiseconds: 0 });
    expect(original.hours).toBe(1);
  });
  it('saturates at the exact original maximum', () => {
    const end = { hours: 99, minutes: 59, seconds: 59, centiseconds: 99 };
    expect(tickClock(end)).toEqual(end);
  });
});
