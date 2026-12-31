const EMOTICON_CDN_BASE = 'https://tb2.bdstatic.com/tb/editor/images/client/';

/**
 * 常见贴吧默认表情（已通过实时 pb/page 接口与 tb2.bdstatic.com 验证为 HTTP 200）。
 * 其余未预置的贴吧表情会在解析 pb/page 的 type=2 节点时自动注册到 runtimeMap，
 * 保证任何楼层里出现的官方表情都能精确对应到正确的图片地址，同时复制文本时仍保持可读文字。
 */
const STATIC_EMOTICON_MAP: Record<string, string> = {
  呵呵: 'image_emoticon1',
  哈哈: 'image_emoticon2',
  吐舌: 'image_emoticon3',
  啊: 'image_emoticon4',
  酷: 'image_emoticon5',
  怒: 'image_emoticon6',
  开心: 'image_emoticon7',
  汗: 'image_emoticon8',
  泪: 'image_emoticon9',
  黑线: 'image_emoticon10',
  鄙视: 'image_emoticon11',
  不高兴: 'image_emoticon12',
  真棒: 'image_emoticon13',
  钱: 'image_emoticon14',
  疑问: 'image_emoticon15',
  阴险: 'image_emoticon16',
  吐: 'image_emoticon17',
  咦: 'image_emoticon18',
  委屈: 'image_emoticon19',
  花心: 'image_emoticon20',
  呼: 'image_emoticon21',
  笑眼: 'image_emoticon22',
  冷: 'image_emoticon23',
  太开心: 'image_emoticon24',
  滑稽: 'image_emoticon25',
  勉强: 'image_emoticon26',
  狂汗: 'image_emoticon27',
  乖: 'image_emoticon28',
  睡觉: 'image_emoticon29',
  惊哭: 'image_emoticon30',
  生气: 'image_emoticon31',
  惊讶: 'image_emoticon32',
  喷: 'image_emoticon33',
  暗中观察: 'image_emoticon85',
  微微一笑: 'image_emoticon91',
};

const runtimeEmoticonMap = new Map<string, string>();

function stripBrackets(raw: string): string {
  return raw
    .trim()
    .replace(/^#/, '')
    .replace(/^[\[(（]/, '')
    .replace(/[\])）]$/, '')
    .trim();
}

function normalizeEmoticonCode(rawCode: string): string {
  const code = rawCode.trim();
  if (code === 'image_emoticon') return 'image_emoticon1';
  if (/^image_emoticon\d{1,3}$/.test(code)) return code;
  return '';
}

export function registerTiebaEmoticon(rawLabel: string, rawCode: string): void {
  const label = stripBrackets(rawLabel);
  const code = normalizeEmoticonCode(rawCode);
  if (!label || !code) return;
  runtimeEmoticonMap.set(label, code);
}

export function resolveTiebaEmoticonUrl(rawToken: string): string | null {
  const name = stripBrackets(rawToken);
  if (!name) return null;

  const directCode = normalizeEmoticonCode(name);
  if (directCode) {
    return `${EMOTICON_CDN_BASE}${directCode}.png`;
  }

  const code = runtimeEmoticonMap.get(name) ?? STATIC_EMOTICON_MAP[name];
  if (!code) return null;
  return `${EMOTICON_CDN_BASE}${code}.png`;
}
