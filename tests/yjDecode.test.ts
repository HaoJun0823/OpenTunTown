import { describe, expect, it } from 'vitest';
import { parseYjHeader, isCompressed, decodeRaw, decodeYj3, type YjBlock } from '../src/core/YjDecode.js';

function hexBytes(s: string): Uint8Array {
  return new Uint8Array(s.match(/../g)!.map((b) => parseInt(b, 16)));
}

// 真实数据：WSK/WSK.LSK 第 238 块（rawSize=42 < packedSize=54，未压缩直通）
const REAL_RAW_BLOCK =
  '594a5f322a00000036000000' +
  '0800000026000000080008004d5408feff08feff08feff08feff08feff08feff08feff08feffffffffff';
const REAL_RAW_EXPECTED =
  '0800000026000000080008004d5408feff08feff08feff08feff08feff08feff08feff08feffffffffff';

// 真实数据：WSK/WSK.LSK 第 0 块（YJ_2 Huffman，raw=57 packed=52）
const REAL_YJ2_BLOCK0 =
  '594a5f323900000034000000' +
  '80248240110004000100240002020202020250fc';

describe('YJ 块头解析（字节证据：docs/formats/LSK.md）', () => {
  it('解析未压缩块头字段', () => {
    const buf = hexBytes(REAL_RAW_BLOCK);
    const b = parseYjHeader(buf, 0, buf.length);
    expect(b).not.toBeNull();
    expect(b!.magic).toBe('YJ_2');
    expect(b!.rawSize).toBe(42);
    expect(b!.packedSize).toBe(54);
  });

  it('解析 YJ_2 Huffman 块头字段', () => {
    const buf = hexBytes(REAL_YJ2_BLOCK0);
    const b = parseYjHeader(buf, 0, buf.length);
    expect(b!.magic).toBe('YJ_2');
    expect(b!.rawSize).toBe(57);
    expect(b!.packedSize).toBe(52);
  });

  it('非 YJ_ magic 返回 null', () => {
    expect(parseYjHeader(hexBytes('52494646'), 0, 4)).toBeNull();
  });

  it('长度不足返回 null', () => {
    expect(parseYjHeader(hexBytes('594a5f32'), 0, 4)).toBeNull();
  });
});

describe('压缩判定与未压缩直通', () => {
  it('rawSize < packedSize 判定为未压缩', () => {
    const buf = hexBytes(REAL_RAW_BLOCK);
    expect(isCompressed(parseYjHeader(buf, 0, buf.length)!)).toBe(false);
  });

  it('rawSize >= packedSize 判定为压缩', () => {
    const buf = hexBytes(REAL_YJ2_BLOCK0);
    expect(isCompressed(parseYjHeader(buf, 0, buf.length)!)).toBe(true);
  });

  it('未压缩块直通输出与真实字节一致', () => {
    const buf = hexBytes(REAL_RAW_BLOCK);
    const b = parseYjHeader(buf, 0, buf.length)!;
    const out = decodeRaw(b);
    expect(Array.from(out).map((x) => x.toString(16).padStart(2, '0')).join('')).toBe(REAL_RAW_EXPECTED);
    expect(out.length).toBe(42);
  });
});

describe('YJ_3 RLE（汇编还原；样本无此版本，合成向量验证逻辑）', () => {
  it('literal + 单字节填充（ctrl=1）', () => {
    // fill=0xAA, payload[1..]= 'B','C',0xAA,1 -> 输出 B,C,AA
    const block: YjBlock = {
      magic: 'YJ_3', rawSize: 3, packedSize: 6,
      payload: hexBytes('aa4243aa01'),
    };
    const out = decodeYj3(block);
    expect(Array.from(out)).toEqual([0x42, 0x43, 0xaa]);
  });

  it('重复填充（ctrl>=4，count=4）', () => {
    // fill=0xAA，扫描起点命中 fill，ctrl=0x04(count=4)，fill2=0x77 → 4×0x77
    // payload: [fill=AA][命中=AA][ctrl=04][fill2=77]
    const block: YjBlock = {
      magic: 'YJ_3', rawSize: 4, packedSize: 6,
      payload: hexBytes('aaaa0477'),
    };
    const out = decodeYj3(block);
    expect(Array.from(out)).toEqual([0x77, 0x77, 0x77, 0x77]);
  });
});
