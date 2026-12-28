import {
  asciiBytes,
  concatBytes,
  ProtoReader,
  ProtoWriter,
  WIRE_BYTES,
  WIRE_VARINT,
} from '@/lib/protoWire';
import {
  buildPortraitUrl,
  formatRelativeTime,
  type LiveThreadResult,
  normHttpsUrl,
  TiebaApiError,
} from '@/services/tiebaApi';
import type { SubReply, ThreadFloor, TiebaMedia } from '@/types/tieba';

const PROTO_ENDPOINT =
  'https://tiebac.baidu.com/c/f/pb/page?cmd=302001&format=protobuf';
const MULTIPART_BOUNDARY = '--------7da3d81520810*';
const PB_CLIENT_VERSION = '22.9.1.0';
const PB_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/135.0.0.0 Mobile Safari/537.36 tieba/12.64.1.1';
const DEFAULT_RN = 30;

const AVATAR_COLORS = [
  '#2563EB',
  '#0D9488',
  '#7C3AED',
  '#D97706',
  '#DC2626',
  '#0284C7',
  '#4F46E5',
  '#059669',
];

function colorForText(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function normHttps(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.toLowerCase().startsWith('http://')) {
    return `https://${trimmed.slice(7)}`;
  }
  if (trimmed.toLowerCase().startsWith('https://')) return trimmed;
  return '';
}

function cleanText(raw: string): string {
  return raw.replace(/\uFFFD/g, '').trim();
}

let cachedCuid: string | null = null;
function getSessionCuid(): string {
  if (cachedCuid) return cachedCuid;
  const rand = Math.floor(Math.random() * 0xffffffff).toString(16);
  cachedCuid = `wappc_${Date.now()}_${rand}`;
  return cachedCuid;
}

function formatEventDay(date: Date): string {
  return `${date.getFullYear()}${date.getMonth() + 1}${date.getDate()}`;
}

function buildCommonRequest(cuid: string): Uint8Array {
  const now = BigInt(Date.now());
  const w = new ProtoWriter();
  w.writeInt32(1, 2); // _client_type: Android client proto channel
  w.writeString(2, PB_CLIENT_VERSION); // _client_version (>=22.9 keeps subpost image URLs)
  w.writeString(6, '1020031h'); // from
  w.writeString(7, cuid); // cuid
  w.writeInt64(8, now); // timestamp
  w.writeString(9, 'SM-G9910'); // model
  w.writeInt32(12, 1); // net_type
  w.writeString(24, '1.0.3'); // pversion
  w.writeString(25, '31'); // _os_version
  w.writeString(26, 'samsung'); // brand
  w.writeString(28, '3.0.0'); // lego_lib_version
  w.writeString(32, cuid); // cuid_galaxy2
  w.writeString(35, cuid); // c3_aid
  w.writeInt32(37, 1170); // scr_w
  w.writeInt32(38, 2532); // scr_h
  w.writeDouble(39, 3); // scr_dip
  w.writeString(42, '2.34.0'); // sdk_ver
  w.writeString(43, '3340042'); // framework_ver
  w.writeString(44, '1038000'); // naws_game_ver
  w.writeInt64(49, now); // active_timestamp
  w.writeInt64(50, now - 86_400_000n * 30n); // first_install_time
  w.writeInt64(51, now - 86_400_000n); // last_update_time
  w.writeString(53, formatEventDay(new Date())); // event_day
  w.writeInt32(55, 1); // cmode
  w.writeInt32(57, 1); // start_type
  w.writeString(62, `tieba/${PB_CLIENT_VERSION}`); // user_agent
  w.writeInt32(63, 1); // personalized_rec_switch
  return w.toBytes();
}

export interface PbPageOptions {
  tid: string;
  page?: number;
  onlyLZ?: boolean;
  /** 0 = 正序 (oldest first), 1 = 倒序, 2 = 热门 */
  sort?: 0 | 1 | 2;
  rn?: number;
  pid?: string;
}

function encodePbPageRequest(opts: PbPageOptions, cuid: string): Uint8Array {
  const cleanTid = opts.tid.replace(/[^\d]/g, '');
  const reqData = new ProtoWriter();
  reqData.writeInt64(4, cleanTid); // kz
  reqData.writeInt32(5, opts.onlyLZ ? 1 : 0); // lz
  reqData.writeInt32(6, opts.sort ?? 0); // r
  if (opts.pid && /^\d+$/.test(opts.pid)) {
    reqData.writeInt64(7, opts.pid); // pid
  }
  reqData.writeInt32(8, 1); // with_floor
  reqData.writeInt32(9, 4); // floor_rn
  reqData.writeInt32(13, opts.rn ?? DEFAULT_RN); // rn
  reqData.writeInt32(14, 1170); // scr_w
  reqData.writeInt32(15, 2532); // scr_h
  reqData.writeDouble(16, 3); // scr_dip
  reqData.writeInt32(17, 2); // q_type
  reqData.writeInt32(18, Math.max(1, opts.page ?? 1)); // pn
  reqData.writeMessage(25, buildCommonRequest(cuid)); // common
  reqData.writeString(52, '10'); // obj_param1
  reqData.writeInt32(74, 1); // floor_sort_type
  reqData.writeInt32(75, 2); // source_type

  const wrapper = new ProtoWriter();
  wrapper.writeMessage(1, reqData.toBytes()); // data
  return wrapper.toBytes();
}

function buildMultipartProtoBody(protoBytes: Uint8Array): Uint8Array {
  const prefix = asciiBytes(
    `--${MULTIPART_BOUNDARY}\r\nContent-Disposition: form-data; name="data"; filename="file"\r\n\r\n`
  );
  const suffix = asciiBytes(`\r\n--${MULTIPART_BOUNDARY}--\r\n`);
  return concatBytes([prefix, protoBytes, suffix]);
}

interface RawUser {
  id: string;
  name: string;
  nameShow: string;
  portrait: string;
  levelId: number;
  levelName: string;
  ip: string;
  ipAddress: string;
}

interface RawAgree {
  agreeNum: number;
  hasAgree: number;
}

interface RawMedia {
  bigPic: string;
  srcPic: string;
  originPic: string;
  dynamicPic: string;
  width: number;
  height: number;
}

interface RawContent {
  type: number;
  text: string;
  link: string;
  src: string;
  bsize: string;
  bigSrc: string;
  originSrc: string;
  cdnSrc: string;
  bigCdnSrc: string;
  cdnSrcActive: string;
  c: string;
  width: number;
  height: number;
  duringTime: number;
}

interface RawSubPost {
  id: string;
  content: RawContent[];
  time: number;
  authorId: string;
  author: RawUser | null;
  agree: RawAgree;
}

interface RawPost {
  id: string;
  floor: number;
  time: number;
  content: RawContent[];
  subPostNumber: number;
  subPosts: RawSubPost[];
  authorId: string;
  author: RawUser | null;
  agree: RawAgree;
}

interface RawForum {
  id: string;
  name: string;
  avatar: string;
}

interface RawPage {
  pageSize: number;
  offset: number;
  currentPage: number;
  totalCount: number;
  totalPage: number;
  hasMore: number;
  totalNum: number;
  lzTotalFloor: number;
}

interface RawThreadInfo {
  id: string;
  threadId: string;
  title: string;
  replyNum: number;
  viewNum: number;
  createTime: number;
  forumId: string;
  forumName: string;
  forumInfo: RawForum | null;
  authorId: string;
  author: RawUser | null;
  media: RawMedia[];
  firstPostContent: RawContent[];
}

function decodeError(bytes: Uint8Array): { code: number; msg: string } {
  const r = new ProtoReader(bytes);
  let code = 0;
  let msg = '';
  let userMsg = '';
  let f;
  while ((f = r.nextField())) {
    if (f.field === 1 && f.wire === WIRE_VARINT) {
      code = r.readInt32();
    } else if (f.field === 2 && f.wire === WIRE_BYTES) {
      msg = r.readString();
    } else if (f.field === 3 && f.wire === WIRE_BYTES) {
      userMsg = r.readString();
    } else {
      r.skip(f.wire);
    }
  }
  return { code, msg: (msg || userMsg).trim() };
}

function decodeAgree(bytes: Uint8Array): RawAgree {
  const r = new ProtoReader(bytes);
  let agreeNum = 0;
  let hasAgree = 0;
  let f;
  while ((f = r.nextField())) {
    if (f.field === 1 && f.wire === WIRE_VARINT) {
      agreeNum = Math.max(0, Number(BigInt.asIntN(64, r.readVarintBigInt())));
    } else if (f.field === 2 && f.wire === WIRE_VARINT) {
      hasAgree = r.readInt32();
    } else {
      r.skip(f.wire);
    }
  }
  return { agreeNum, hasAgree };
}

function decodeSimpleForum(bytes: Uint8Array): RawForum {
  const r = new ProtoReader(bytes);
  let id = '';
  let name = '';
  let avatar = '';
  let f;
  while ((f = r.nextField())) {
    if (f.field === 1 && f.wire === WIRE_VARINT) {
      id = r.readInt64String();
    } else if (f.field === 2 && f.wire === WIRE_BYTES) {
      name = r.readString();
    } else if (f.field === 4 && f.wire === WIRE_BYTES) {
      avatar = r.readString();
    } else {
      r.skip(f.wire);
    }
  }
  return { id, name, avatar };
}

function decodePage(bytes: Uint8Array): RawPage {
  const r = new ProtoReader(bytes);
  const page: RawPage = {
    pageSize: 0,
    offset: 0,
    currentPage: 0,
    totalCount: 0,
    totalPage: 0,
    hasMore: 0,
    totalNum: 0,
    lzTotalFloor: 0,
  };
  let f;
  while ((f = r.nextField())) {
    if (f.wire !== WIRE_VARINT) {
      r.skip(f.wire);
      continue;
    }
    switch (f.field) {
      case 1:
        page.pageSize = r.readInt32();
        break;
      case 2:
        page.offset = r.readInt32();
        break;
      case 3:
        page.currentPage = r.readInt32();
        break;
      case 4:
        page.totalCount = r.readInt32();
        break;
      case 5:
        page.totalPage = r.readInt32();
        break;
      case 6:
        page.hasMore = r.readInt32();
        break;
      case 12:
        page.totalNum = r.readInt32();
        break;
      case 13:
        page.lzTotalFloor = r.readInt32();
        break;
      default:
        r.skip(f.wire);
    }
  }
  return page;
}

function decodeUser(bytes: Uint8Array): RawUser {
  const r = new ProtoReader(bytes);
  const u: RawUser = {
    id: '',
    name: '',
    nameShow: '',
    portrait: '',
    levelId: 0,
    levelName: '',
    ip: '',
    ipAddress: '',
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 2:
        if (f.wire === WIRE_VARINT) u.id = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 3:
        if (f.wire === WIRE_BYTES) u.name = r.readString();
        else r.skip(f.wire);
        break;
      case 4:
        if (f.wire === WIRE_BYTES) u.nameShow = r.readString();
        else r.skip(f.wire);
        break;
      case 5:
        if (f.wire === WIRE_BYTES) u.portrait = r.readString();
        else r.skip(f.wire);
        break;
      case 23:
        if (f.wire === WIRE_VARINT) u.levelId = r.readInt32();
        else r.skip(f.wire);
        break;
      case 28:
        if (f.wire === WIRE_BYTES) u.ip = r.readString();
        else r.skip(f.wire);
        break;
      case 125:
        if (f.wire === WIRE_BYTES) u.levelName = r.readString();
        else r.skip(f.wire);
        break;
      case 127:
        if (f.wire === WIRE_BYTES) u.ipAddress = r.readString();
        else r.skip(f.wire);
        break;
      default:
        r.skip(f.wire);
    }
  }
  return u;
}

function decodeMedia(bytes: Uint8Array): RawMedia {
  const r = new ProtoReader(bytes);
  const m: RawMedia = {
    bigPic: '',
    srcPic: '',
    originPic: '',
    dynamicPic: '',
    width: 0,
    height: 0,
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 3:
        if (f.wire === WIRE_BYTES) m.bigPic = r.readString();
        else r.skip(f.wire);
        break;
      case 8:
        if (f.wire === WIRE_BYTES) m.srcPic = r.readString();
        else r.skip(f.wire);
        break;
      case 10:
        if (f.wire === WIRE_VARINT) m.width = r.readUint32();
        else r.skip(f.wire);
        break;
      case 11:
        if (f.wire === WIRE_VARINT) m.height = r.readUint32();
        else r.skip(f.wire);
        break;
      case 15:
        if (f.wire === WIRE_BYTES) m.originPic = r.readString();
        else r.skip(f.wire);
        break;
      case 18:
        if (f.wire === WIRE_BYTES) m.dynamicPic = r.readString();
        else r.skip(f.wire);
        break;
      default:
        r.skip(f.wire);
    }
  }
  return m;
}

function decodeContent(bytes: Uint8Array): RawContent {
  const r = new ProtoReader(bytes);
  const c: RawContent = {
    type: 0,
    text: '',
    link: '',
    src: '',
    bsize: '',
    bigSrc: '',
    originSrc: '',
    cdnSrc: '',
    bigCdnSrc: '',
    cdnSrcActive: '',
    c: '',
    width: 0,
    height: 0,
    duringTime: 0,
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 1:
        if (f.wire === WIRE_VARINT) c.type = r.readInt32();
        else r.skip(f.wire);
        break;
      case 2:
        if (f.wire === WIRE_BYTES) c.text = r.readString();
        else r.skip(f.wire);
        break;
      case 3:
        if (f.wire === WIRE_BYTES) c.link = r.readString();
        else r.skip(f.wire);
        break;
      case 4:
        if (f.wire === WIRE_BYTES) c.src = r.readString();
        else r.skip(f.wire);
        break;
      case 5:
        if (f.wire === WIRE_BYTES) c.bsize = r.readString();
        else r.skip(f.wire);
        break;
      case 6:
        if (f.wire === WIRE_BYTES) c.bigSrc = r.readString();
        else r.skip(f.wire);
        break;
      case 8:
        if (f.wire === WIRE_BYTES) c.cdnSrc = r.readString();
        else r.skip(f.wire);
        break;
      case 9:
        if (f.wire === WIRE_BYTES) c.bigCdnSrc = r.readString();
        else r.skip(f.wire);
        break;
      case 11:
        if (f.wire === WIRE_BYTES) c.c = r.readString();
        else r.skip(f.wire);
        break;
      case 13:
        if (f.wire === WIRE_VARINT) c.duringTime = r.readUint32();
        else r.skip(f.wire);
        break;
      case 18:
        if (f.wire === WIRE_VARINT) c.width = r.readUint32();
        else r.skip(f.wire);
        break;
      case 19:
        if (f.wire === WIRE_VARINT) c.height = r.readUint32();
        else r.skip(f.wire);
        break;
      case 25:
        if (f.wire === WIRE_BYTES) c.originSrc = r.readString();
        else r.skip(f.wire);
        break;
      case 36:
        if (f.wire === WIRE_BYTES) c.cdnSrcActive = r.readString();
        else r.skip(f.wire);
        break;
      default:
        r.skip(f.wire);
    }
  }
  return c;
}

function decodeSubPostItem(bytes: Uint8Array): RawSubPost {
  const r = new ProtoReader(bytes);
  const sp: RawSubPost = {
    id: '',
    content: [],
    time: 0,
    authorId: '',
    author: null,
    agree: { agreeNum: 0, hasAgree: 0 },
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 1:
        if (f.wire === WIRE_VARINT) sp.id = r.readUint64String();
        else r.skip(f.wire);
        break;
      case 2:
        if (f.wire === WIRE_BYTES) sp.content.push(decodeContent(r.readBytes()));
        else r.skip(f.wire);
        break;
      case 3:
        if (f.wire === WIRE_VARINT) sp.time = r.readUint32();
        else r.skip(f.wire);
        break;
      case 4:
        if (f.wire === WIRE_VARINT) sp.authorId = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 7:
        if (f.wire === WIRE_BYTES) sp.author = decodeUser(r.readBytes());
        else r.skip(f.wire);
        break;
      case 9:
        if (f.wire === WIRE_BYTES) sp.agree = decodeAgree(r.readBytes());
        else r.skip(f.wire);
        break;
      default:
        r.skip(f.wire);
    }
  }
  return sp;
}

function decodeSubPostContainer(bytes: Uint8Array): RawSubPost[] {
  const r = new ProtoReader(bytes);
  const items: RawSubPost[] = [];
  let f;
  while ((f = r.nextField())) {
    if (f.field === 2 && f.wire === WIRE_BYTES) {
      items.push(decodeSubPostItem(r.readBytes()));
    } else {
      r.skip(f.wire);
    }
  }
  return items;
}

function decodePost(bytes: Uint8Array): RawPost {
  const r = new ProtoReader(bytes);
  const p: RawPost = {
    id: '',
    floor: 0,
    time: 0,
    content: [],
    subPostNumber: 0,
    subPosts: [],
    authorId: '',
    author: null,
    agree: { agreeNum: 0, hasAgree: 0 },
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 1:
        if (f.wire === WIRE_VARINT) p.id = r.readUint64String();
        else r.skip(f.wire);
        break;
      case 3:
        if (f.wire === WIRE_VARINT) p.floor = r.readUint32();
        else r.skip(f.wire);
        break;
      case 4:
        if (f.wire === WIRE_VARINT) p.time = r.readUint32();
        else r.skip(f.wire);
        break;
      case 5:
        if (f.wire === WIRE_BYTES) p.content.push(decodeContent(r.readBytes()));
        else r.skip(f.wire);
        break;
      case 13:
        if (f.wire === WIRE_VARINT) p.subPostNumber = r.readUint32();
        else r.skip(f.wire);
        break;
      case 15:
        if (f.wire === WIRE_BYTES) {
          p.subPosts = decodeSubPostContainer(r.readBytes());
        } else {
          r.skip(f.wire);
        }
        break;
      case 19:
        if (f.wire === WIRE_VARINT) p.authorId = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 23:
        if (f.wire === WIRE_BYTES) p.author = decodeUser(r.readBytes());
        else r.skip(f.wire);
        break;
      case 37:
        if (f.wire === WIRE_BYTES) p.agree = decodeAgree(r.readBytes());
        else r.skip(f.wire);
        break;
      default:
        r.skip(f.wire);
    }
  }
  return p;
}

function decodeThreadInfo(bytes: Uint8Array): RawThreadInfo {
  const r = new ProtoReader(bytes);
  const t: RawThreadInfo = {
    id: '',
    threadId: '',
    title: '',
    replyNum: 0,
    viewNum: 0,
    createTime: 0,
    forumId: '',
    forumName: '',
    forumInfo: null,
    authorId: '',
    author: null,
    media: [],
    firstPostContent: [],
  };
  let f;
  while ((f = r.nextField())) {
    switch (f.field) {
      case 1:
        if (f.wire === WIRE_VARINT) t.id = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 2:
        if (f.wire === WIRE_VARINT) t.threadId = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 3:
        if (f.wire === WIRE_BYTES) t.title = r.readString();
        else r.skip(f.wire);
        break;
      case 4:
        if (f.wire === WIRE_VARINT) t.replyNum = r.readInt32();
        else r.skip(f.wire);
        break;
      case 5:
        if (f.wire === WIRE_VARINT) t.viewNum = r.readInt32();
        else r.skip(f.wire);
        break;
      case 18:
        if (f.wire === WIRE_BYTES) t.author = decodeUser(r.readBytes());
        else r.skip(f.wire);
        break;
      case 22:
        if (f.wire === WIRE_BYTES) t.media.push(decodeMedia(r.readBytes()));
        else r.skip(f.wire);
        break;
      case 27:
        if (f.wire === WIRE_VARINT) t.forumId = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 28:
        if (f.wire === WIRE_BYTES) t.forumName = r.readString();
        else r.skip(f.wire);
        break;
      case 45:
        if (f.wire === WIRE_VARINT) t.createTime = r.readInt32();
        else r.skip(f.wire);
        break;
      case 56:
        if (f.wire === WIRE_VARINT) t.authorId = r.readInt64String();
        else r.skip(f.wire);
        break;
      case 142:
        if (f.wire === WIRE_BYTES) {
          t.firstPostContent.push(decodeContent(r.readBytes()));
        } else {
          r.skip(f.wire);
        }
        break;
      case 155:
        if (f.wire === WIRE_BYTES) {
          t.forumInfo = decodeSimpleForum(r.readBytes());
        } else {
          r.skip(f.wire);
        }
        break;
      default:
        r.skip(f.wire);
    }
  }
  return t;
}

function mergeUser(
  embedded: RawUser | null,
  authorId: string,
  userMap: Map<string, RawUser>
): {
  id: string;
  name: string;
  portrait: string;
  level: number;
  location: string;
} {
  const fromMap = authorId ? userMap.get(authorId) : undefined;
  const pick = (a?: string, b?: string) => cleanText(a || '') || cleanText(b || '');
  const resolvedId =
    (embedded?.id && embedded.id !== '0' ? embedded.id : '') ||
    (fromMap?.id && fromMap.id !== '0' ? fromMap.id : '') ||
    authorId ||
    '';
  const name =
    pick(embedded?.nameShow, fromMap?.nameShow) ||
    pick(embedded?.name, fromMap?.name) ||
    '吧友';
  const portrait = pick(embedded?.portrait, fromMap?.portrait);
  const level = Math.max(0, embedded?.levelId || fromMap?.levelId || 0);
  const location =
    pick(embedded?.ipAddress, fromMap?.ipAddress) ||
    pick(embedded?.ip, fromMap?.ip) ||
    '';
  return { id: resolvedId, name, portrait, level, location };
}

function aspectRatioFromDims(w: number, h: number, bsize?: string): number {
  let width = w;
  let height = h;
  if ((width <= 0 || height <= 0) && bsize) {
    const parts = bsize.split(',');
    if (parts.length === 2) {
      width = Number(parts[0].trim()) || 0;
      height = Number(parts[1].trim()) || 0;
    }
  }
  if (width > 0 && height > 0) {
    const ratio = width / height;
    return Math.min(2.2, Math.max(0.55, ratio));
  }
  return 4 / 3;
}

function parseContentFragments(
  parts: RawContent[],
  prefix: string
): { text: string; media: TiebaMedia[] } {
  const chunks: string[] = [];
  const media: TiebaMedia[] = [];

  parts.forEach((seg, idx) => {
    switch (seg.type) {
      case 3:
      case 20: {
        const uri = normHttps(
          seg.bigCdnSrc || seg.cdnSrcActive || seg.cdnSrc || seg.originSrc || seg.bigSrc || seg.src
        );
        if (!uri) return;
        media.push({
          id: `${prefix}-img-${idx}`,
          type: 'image',
          uri,
          label: `图片 ${media.length + 1}`,
          bgPrimary: '#E5E7EB',
          bgSecondary: '#D1D5DB',
          accent: '#1F2937',
          icon: 'camera',
          aspectRatio: aspectRatioFromDims(seg.width, seg.height, seg.bsize),
        });
        return;
      }
      case 2: {
        const label = cleanText(seg.c || seg.text);
        if (label) {
          chunks.push(label.startsWith('(') || label.startsWith('[') ? label : `[${label}]`);
        }
        return;
      }
      case 1: {
        const linkText = cleanText(seg.text || seg.link);
        if (linkText) chunks.push(linkText);
        return;
      }
      case 4: {
        const mention = cleanText(seg.text);
        if (mention) {
          chunks.push(mention.startsWith('@') ? mention : `@${mention}`);
        }
        return;
      }
      case 5: {
        chunks.push('[视频]');
        return;
      }
      case 9: {
        chunks.push(
          seg.duringTime > 0 ? `[语音 ${seg.duringTime}秒]` : '[语音]'
        );
        return;
      }
      case 10: {
        chunks.push('\n');
        return;
      }
      default: {
        const txt = seg.text || seg.c || '';
        if (txt) chunks.push(txt.replace(/\uFFFD/g, ''));
      }
    }
  });

  return {
    text: chunks.join('').replace(/\n{3,}/g, '\n\n').trim(),
    media,
  };
}

function parseFallbackThreadMedia(
  items: RawMedia[],
  prefix: string
): TiebaMedia[] {
  const out: TiebaMedia[] = [];
  items.forEach((m, idx) => {
    const uri = normHttps(m.bigPic || m.srcPic || m.originPic || m.dynamicPic);
    if (!uri) return;
    out.push({
      id: `${prefix}-timg-${idx}`,
      type: 'image',
      uri,
      label: `图片 ${out.length + 1}`,
      bgPrimary: '#E5E7EB',
      bgSecondary: '#D1D5DB',
      accent: '#1F2937',
      icon: 'camera',
      aspectRatio: aspectRatioFromDims(m.width, m.height),
    });
  });
  return out;
}

export function decodePbPageResponse(
  bytes: Uint8Array,
  tid: string,
  requestedPage: number
): LiveThreadResult {
  const cleanTid = tid.replace(/[^\d]/g, '');
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    throw new TiebaApiError('贴吧返回了压缩数据，当前运行环境未能自动解压');
  }

  const root = new ProtoReader(bytes);
  let errorBytes: Uint8Array | null = null;
  let dataBytes: Uint8Array | null = null;
  let f;
  while ((f = root.nextField())) {
    if (f.field === 1 && f.wire === WIRE_BYTES) {
      errorBytes = root.readBytes();
    } else if (f.field === 2 && f.wire === WIRE_BYTES) {
      dataBytes = root.readBytes();
    } else {
      root.skip(f.wire);
    }
  }

  if (errorBytes) {
    const err = decodeError(errorBytes);
    if (err.code !== 0) {
      const msg = err.msg || `贴吧接口返回错误码 ${err.code}`;
      throw new TiebaApiError(
        msg,
        err.code === 1 ||
          err.code === 110001 ||
          err.code === 100001 ||
          msg.includes('验证') ||
          msg.includes('登录')
      );
    }
  }

  if (!dataBytes) {
    throw new TiebaApiError('贴吧 Protobuf 响应缺少帖子数据');
  }

  const dataReader = new ProtoReader(dataBytes);
  let forum: RawForum | null = null;
  let pageInfo: RawPage | null = null;
  let threadInfo: RawThreadInfo | null = null;
  let firstFloorPost: RawPost | null = null;
  const rawPosts: RawPost[] = [];
  const userMap = new Map<string, RawUser>();

  while ((f = dataReader.nextField())) {
    if (f.wire !== WIRE_BYTES) {
      dataReader.skip(f.wire);
      continue;
    }
    switch (f.field) {
      case 2:
        forum = decodeSimpleForum(dataReader.readBytes());
        break;
      case 3:
        pageInfo = decodePage(dataReader.readBytes());
        break;
      case 6:
        rawPosts.push(decodePost(dataReader.readBytes()));
        break;
      case 8:
        threadInfo = decodeThreadInfo(dataReader.readBytes());
        break;
      case 13: {
        const user = decodeUser(dataReader.readBytes());
        if (user.id && user.id !== '0') {
          userMap.set(user.id, user);
        }
        break;
      }
      case 38:
        firstFloorPost = decodePost(dataReader.readBytes());
        break;
      default:
        dataReader.skip(f.wire);
    }
  }

  const mergedPosts: RawPost[] = [...rawPosts];
  if (
    firstFloorPost &&
    ((firstFloorPost.id && firstFloorPost.id !== '0') ||
      firstFloorPost.content.length > 0)
  ) {
    const exists = mergedPosts.some(
      (p) => firstFloorPost && p.id && p.id === firstFloorPost.id
    );
    if (!exists) {
      mergedPosts.unshift(firstFloorPost);
    }
  }

  const forumName =
    cleanText(forum?.name || '') ||
    cleanText(threadInfo?.forumName || '') ||
    cleanText(threadInfo?.forumInfo?.name || '') ||
    '贴吧';
  const title = cleanText(threadInfo?.title || '') || '贴吧实时帖子';
  const threadAuthorId =
    (threadInfo?.authorId && threadInfo.authorId !== '0'
      ? threadInfo.authorId
      : '') ||
    (threadInfo?.author?.id && threadInfo.author.id !== '0'
      ? threadInfo.author.id
      : '') ||
    '';

  const floorOne =
    mergedPosts.find((p) => p.floor === 1) ??
    (requestedPage === 1 ? mergedPosts[0] : undefined);

  const mainUser = floorOne
    ? mergeUser(
        floorOne.author,
        floorOne.authorId && floorOne.authorId !== '0'
          ? floorOne.authorId
          : threadAuthorId,
        userMap
      )
    : mergeUser(threadInfo?.author ?? null, threadAuthorId, userMap);

  const mainParsed = floorOne
    ? parseContentFragments(floorOne.content, `pb-main-${cleanTid}`)
    : { text: '', media: [] };

  let mainMedia = mainParsed.media;
  let mainText = mainParsed.text;
  if (requestedPage === 1 && threadInfo && mainMedia.length === 0) {
    const orderedFirst = parseContentFragments(
      threadInfo.firstPostContent,
      `pb-fp-${cleanTid}`
    );
    if (orderedFirst.media.length > 0) {
      mainMedia = orderedFirst.media;
      if (!mainText) mainText = orderedFirst.text;
    } else if (threadInfo.media.length > 0) {
      mainMedia = parseFallbackThreadMedia(
        threadInfo.media,
        `pb-tm-${cleanTid}`
      );
    }
  }

  const lzId =
    threadAuthorId || (floorOne?.authorId && floorOne.authorId !== '0' ? floorOne.authorId : mainUser.id);

  const floors: ThreadFloor[] = [];
  for (let i = 0; i < mergedPosts.length; i++) {
    const p = mergedPosts[i];
    if (p.floor === 1 && requestedPage === 1) continue;
    if (p.floor === 1 && floorOne && p === floorOne) continue;

    const pid =
      p.id && p.id !== '0' ? p.id : `pb-${cleanTid}-${requestedPage}-${i}`;
    const u = mergeUser(
      p.author,
      p.authorId && p.authorId !== '0' ? p.authorId : '',
      userMap
    );
    const parsed = parseContentFragments(p.content, pid);
    const subReplies: SubReply[] = p.subPosts
      .filter((sr) => (sr.id && sr.id !== '0') || sr.content.length > 0)
      .map((sr, sIdx) => {
        const su = mergeUser(
          sr.author,
          sr.authorId && sr.authorId !== '0' ? sr.authorId : '',
          userMap
        );
        const sParsed = parseContentFragments(sr.content, `${pid}-sr-${sIdx}`);
        return {
          id: sr.id && sr.id !== '0' ? sr.id : `${pid}-sr-${sIdx}`,
          author: {
            id: su.id || su.name,
            name: su.name,
            nickname: su.name,
            avatarBg: colorForText(su.name),
            avatarText: su.name.slice(0, 1) || '吧',
            avatarUrl: buildPortraitUrl(su.portrait) || undefined,
            level: su.level,
          },
          content:
            sParsed.text.replace(/^[:：]\s*/, '').trim() ||
            (sParsed.media.length > 0 ? '[图片]' : ''),
          createdAt: formatRelativeTime(sr.time),
          likes: sr.agree.agreeNum,
          isLZ: Boolean(lzId && su.id && su.id === lzId),
        };
      });

    floors.push({
      id: pid,
      floorNumber: p.floor > 0 ? p.floor : i + 2,
      author: {
        id: u.id || u.name,
        name: u.name,
        nickname: u.name,
        avatarBg: colorForText(u.name),
        avatarText: u.name.slice(0, 1) || '吧',
        avatarUrl: buildPortraitUrl(u.portrait) || undefined,
        level: u.level,
      },
      content: parsed.text || (parsed.media.length > 0 ? '[图片]' : ''),
      media: parsed.media,
      createdAt: formatRelativeTime(p.time),
      location: u.location || '贴吧',
      likes: p.agree.agreeNum,
      isLZ: Boolean(lzId && u.id && u.id === lzId),
      subReplies,
      totalSubReplies: Math.max(p.subPostNumber, subReplies.length),
    });
  }

  const currentPage = Math.max(
    1,
    pageInfo && pageInfo.currentPage > 0 ? pageInfo.currentPage : requestedPage
  );
  const totalPage =
    pageInfo && pageInfo.totalPage > 0 ? pageInfo.totalPage : currentPage;
  const pageSize = pageInfo?.pageSize ?? 0;
  const totalCount =
    pageInfo && pageInfo.totalCount > 0
      ? pageInfo.totalCount
      : pageInfo?.totalNum ?? 0;
  const hasMore = pageInfo
    ? pageInfo.totalPage > 0
      ? currentPage < pageInfo.totalPage
      : pageInfo.hasMore === 1
    : rawPosts.length >= DEFAULT_RN;

  const firstF = floors[0]?.floorNumber ?? 0;
  const lastF = floors[floors.length - 1]?.floorNumber ?? 0;
  const lastRaw = rawPosts[rawPosts.length - 1];
  const pageDebug = `[pb] pn=${requestedPage} raw=${rawPosts.length} floors=${firstF}~${lastF} page_size=${pageSize} cur=${currentPage}/${totalPage} total=${totalCount} has_more=${hasMore ? 1 : 0}`;

  const forumAvatarUrl = normHttpsUrl(
    forum?.avatar || threadInfo?.forumInfo?.avatar || ''
  );

  return {
    tid: cleanTid,
    title,
    forumName,
    forumId: `live-kw-${forumName}`,
    forumAvatarUrl,
    mainAuthor: mainUser.name,
    mainAvatarChar: mainUser.name.slice(0, 1) || '楼',
    mainAvatarBg: colorForText(mainUser.name),
    mainAvatarUrl: buildPortraitUrl(mainUser.portrait),
    mainLevel: mainUser.level,
    mainTime: formatRelativeTime(floorOne?.time || threadInfo?.createTime || 0),
    mainContent: mainText || title,
    mainMedia,
    views: Math.max(0, threadInfo?.viewNum ?? 0),
    repliesCount: Math.max(0, threadInfo?.replyNum ?? 0),
    floors,
    hasMore,
    totalPage,
    pageSize,
    rawCount: rawPosts.length,
    lastPid: lastRaw?.id ?? '',
    pageDebug,
  };
}

function postBinary(
  url: string,
  headers: Record<string, string>,
  body: Uint8Array,
  timeoutMs = 15000
): Promise<{ status: number; bytes: Uint8Array }> {
  // React Native's whatwg-fetch polyfill converts binary responses through Blob/FileReader;
  // XMLHttpRequest with responseType='arraybuffer' maps directly to RCTNetworking base64.
  if (typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url, true);
      xhr.responseType = 'arraybuffer';
      xhr.timeout = timeoutMs;
      Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
      xhr.onload = () => {
        const res = xhr.response;
        const bytes =
          res instanceof ArrayBuffer
            ? new Uint8Array(res)
            : new Uint8Array(0);
        resolve({ status: xhr.status, bytes });
      };
      xhr.onerror = () => reject(new Error('贴吧 Protobuf 网络连接失败'));
      xhr.ontimeout = () => reject(new Error('贴吧 Protobuf 请求超时'));
      const copy = new Uint8Array(body.byteLength);
      copy.set(body);
      xhr.send(copy.buffer);
    });
  }

  return fetch(url, {
    method: 'POST',
    headers,
    body: body as unknown as BodyInit,
  }).then(async (res) => ({
    status: res.status,
    bytes: new Uint8Array(await res.arrayBuffer()),
  }));
}

/**
 * Fetch a thread page via Baidu Tieba's native Protobuf endpoint
 * (POST https://tiebac.baidu.com/c/f/pb/page?cmd=302001&format=protobuf).
 * Unlike H5 /mg/p/getPbData, this returns complete pages without dropping
 * items #20..#29 on page 1.
 */
export async function fetchPbPage(
  opts: PbPageOptions
): Promise<LiveThreadResult> {
  const cleanTid = opts.tid.replace(/[^\d]/g, '');
  if (!cleanTid) {
    throw new TiebaApiError('无效的帖子 ID');
  }
  const page = Math.max(1, opts.page ?? 1);
  const cuid = getSessionCuid();
  const protoBytes = encodePbPageRequest({ ...opts, tid: cleanTid, page }, cuid);
  const multipartBody = buildMultipartProtoBody(protoBytes);

  const { status, bytes } = await postBinary(
    PROTO_ENDPOINT,
    {
      'Content-Type': `multipart/form-data; boundary=${MULTIPART_BOUNDARY}`,
      'User-Agent': PB_USER_AGENT,
      'Accept-Language': 'zh-CN,zh;q=0.9',
      x_bd_data_type: 'protobuf',
      Charset: 'UTF-8',
      cuid,
      cuid_galaxy2: cuid,
      cuid_galaxy3: cuid,
      c3_aid: cuid,
      client_type: '2',
      Cookie: `ka=open; CUID=${cuid}; TBBRAND=SM-G9910`,
    },
    multipartBody
  );

  if (status < 200 || status >= 300) {
    throw new TiebaApiError(
      `贴吧 Protobuf 接口返回 HTTP ${status}`,
      status === 403
    );
  }

  return decodePbPageResponse(bytes, cleanTid, page);
}
