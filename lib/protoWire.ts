/**
 * Zero-dependency pure-TypeScript Protocol Buffers wire-format codec.
 * Supports 64-bit integers via BigInt (safe for Tieba tid/pid/uid > 2^53)
 * and includes pure-JS UTF-8 encode/decode fallbacks for Hermes/older runtimes.
 */

export const WIRE_VARINT = 0;
export const WIRE_FIXED64 = 1;
export const WIRE_BYTES = 2;
export const WIRE_FIXED32 = 5;

const MASK_64 = (1n << 64n) - 1n;

function encodeUtf8(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let cp = str.charCodeAt(i);
    if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
      const low = str.charCodeAt(i + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (low - 0xdc00);
        i++;
      }
    }
    if (cp < 0x80) {
      out.push(cp);
    } else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(
        0xe0 | (cp >> 12),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return new Uint8Array(out);
}

const sharedDecoder =
  typeof TextDecoder !== 'undefined'
    ? new TextDecoder('utf-8', { fatal: false })
    : null;

function decodeUtf8(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  if (sharedDecoder) {
    return sharedDecoder.decode(bytes);
  }
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      if ((b1 & 0xc0) === 0x80) {
        out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      } else {
        out += '\ufffd';
      }
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      if ((b1 & 0xc0) === 0x80 && (b2 & 0xc0) === 0x80) {
        out += String.fromCharCode(
          ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)
        );
      } else {
        out += '\ufffd';
      }
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      if (
        (b1 & 0xc0) === 0x80 &&
        (b2 & 0xc0) === 0x80 &&
        (b3 & 0xc0) === 0x80
      ) {
        const cp =
          ((b0 & 0x07) << 18) |
          ((b1 & 0x3f) << 12) |
          ((b2 & 0x3f) << 6) |
          (b3 & 0x3f);
        if (cp <= 0xffff) {
          out += String.fromCharCode(cp);
        } else {
          const offset = cp - 0x10000;
          out += String.fromCharCode(
            0xd800 + (offset >> 10),
            0xdc00 + (offset & 0x3ff)
          );
        }
      } else {
        out += '\ufffd';
      }
    } else {
      out += '\ufffd';
    }
  }
  return out;
}

export class ProtoWireError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProtoWireError';
  }
}

export class ProtoWriter {
  private readonly chunks: Uint8Array[] = [];
  private byteLength = 0;

  private pushBytes(bytes: Uint8Array): void {
    if (bytes.length === 0) return;
    this.chunks.push(bytes);
    this.byteLength += bytes.length;
  }

  private pushVarint(value: bigint): void {
    let v = value & MASK_64;
    const buf: number[] = [];
    while (v >= 0x80n) {
      buf.push(Number((v & 0x7fn) | 0x80n));
      v >>= 7n;
    }
    buf.push(Number(v));
    this.pushBytes(new Uint8Array(buf));
  }

  private pushTag(field: number, wire: number): void {
    this.pushVarint((BigInt(field) << 3n) | BigInt(wire));
  }

  writeInt32(field: number, value: number): this {
    if (!Number.isFinite(value) || value === 0) return this;
    this.pushTag(field, WIRE_VARINT);
    this.pushVarint(BigInt(Math.trunc(value)));
    return this;
  }

  writeInt64(field: number, value: bigint | number | string): this {
    let big: bigint;
    if (typeof value === 'bigint') {
      big = value;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value) || value === 0) return this;
      big = BigInt(Math.trunc(value));
    } else {
      const cleaned = value.trim();
      if (!cleaned || !/^-?\d+$/.test(cleaned)) return this;
      big = BigInt(cleaned);
    }
    if (big === 0n) return this;
    this.pushTag(field, WIRE_VARINT);
    this.pushVarint(big);
    return this;
  }

  writeDouble(field: number, value: number): this {
    if (!Number.isFinite(value) || value === 0) return this;
    this.pushTag(field, WIRE_FIXED64);
    const buf = new ArrayBuffer(8);
    new DataView(buf).setFloat64(0, value, true);
    this.pushBytes(new Uint8Array(buf));
    return this;
  }

  writeBytes(field: number, bytes: Uint8Array, omitIfEmpty = false): this {
    if (omitIfEmpty && bytes.length === 0) return this;
    this.pushTag(field, WIRE_BYTES);
    this.pushVarint(BigInt(bytes.length));
    this.pushBytes(bytes);
    return this;
  }

  writeString(field: number, text: string): this {
    if (!text) return this;
    return this.writeBytes(field, encodeUtf8(text), true);
  }

  writeMessage(field: number, bytes: Uint8Array, omitIfEmpty = true): this {
    if (omitIfEmpty && bytes.length === 0) return this;
    return this.writeBytes(field, bytes, false);
  }

  toBytes(): Uint8Array {
    const out = new Uint8Array(this.byteLength);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }
}

export class ProtoReader {
  private readonly bytes: Uint8Array;
  private pos = 0;

  constructor(input: Uint8Array) {
    this.bytes = input;
  }

  get isAtEnd(): boolean {
    return this.pos >= this.bytes.length;
  }

  nextField(): { field: number; wire: number } | null {
    if (this.pos >= this.bytes.length) return null;
    const tag = this.readVarintBigInt();
    const field = Number(tag >> 3n);
    const wire = Number(tag & 0x7n);
    if (!Number.isInteger(field) || field <= 0) {
      throw new ProtoWireError(`Invalid protobuf field number: ${field}`);
    }
    return { field, wire };
  }

  readVarintBigInt(): bigint {
    let result = 0n;
    let shift = 0n;
    while (this.pos < this.bytes.length) {
      const byte = this.bytes[this.pos++];
      result |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) {
        return result & MASK_64;
      }
      shift += 7n;
      if (shift >= 70n) {
        throw new ProtoWireError('Protobuf varint overflow');
      }
    }
    throw new ProtoWireError('Unexpected end of protobuf varint');
  }

  readInt32(): number {
    return Number(BigInt.asIntN(32, this.readVarintBigInt()));
  }

  readUint32(): number {
    return Number(BigInt.asUintN(32, this.readVarintBigInt()));
  }

  readInt64String(): string {
    return BigInt.asIntN(64, this.readVarintBigInt()).toString();
  }

  readUint64String(): string {
    return BigInt.asUintN(64, this.readVarintBigInt()).toString();
  }

  readBytes(): Uint8Array {
    const lenBig = this.readVarintBigInt();
    if (lenBig > BigInt(this.bytes.length - this.pos)) {
      throw new ProtoWireError('Protobuf length-delimited field truncated');
    }
    const len = Number(lenBig);
    const slice = this.bytes.subarray(this.pos, this.pos + len);
    this.pos += len;
    return slice;
  }

  readString(): string {
    return decodeUtf8(this.readBytes());
  }

  skip(wire: number): void {
    switch (wire) {
      case WIRE_VARINT:
        this.readVarintBigInt();
        return;
      case WIRE_FIXED64:
        if (this.pos + 8 > this.bytes.length) {
          throw new ProtoWireError('Protobuf fixed64 field truncated');
        }
        this.pos += 8;
        return;
      case WIRE_BYTES:
        this.readBytes();
        return;
      case WIRE_FIXED32:
        if (this.pos + 4 > this.bytes.length) {
          throw new ProtoWireError('Protobuf fixed32 field truncated');
        }
        this.pos += 4;
        return;
      default:
        throw new ProtoWireError(`Unsupported protobuf wire type: ${wire}`);
    }
  }
}

export function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function asciiBytes(text: string): Uint8Array {
  return encodeUtf8(text);
}
