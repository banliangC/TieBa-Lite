import React, { useMemo } from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  type StyleProp,
  type TextProps,
  type TextStyle,
} from 'react-native';

import { resolveTiebaEmoticonUrl } from '@/lib/tiebaEmoticons';

const EMOTICON_TOKEN_RE = /(#\([^()\n]{1,12}\)|\[[^[\]\n]{1,22}\])/g;

interface RichTiebaTextProps extends Omit<TextProps, 'children'> {
  text: string;
  style?: StyleProp<TextStyle>;
  emojiSize?: number;
  prefix?: React.ReactNode;
}

export function RichTiebaText({
  text,
  style,
  emojiSize = 19,
  prefix,
  ...rest
}: RichTiebaTextProps) {
  const segments = useMemo(() => {
    if (!text) return [];
    const out: Array<
      | { kind: 'text'; value: string }
      | { kind: 'emoji'; uri: string; raw: string }
    > = [];
    let lastIndex = 0;
    EMOTICON_TOKEN_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = EMOTICON_TOKEN_RE.exec(text)) !== null) {
      const token = match[0];
      const uri = resolveTiebaEmoticonUrl(token);
      if (!uri) continue;
      if (match.index > lastIndex) {
        out.push({ kind: 'text', value: text.slice(lastIndex, match.index) });
      }
      out.push({ kind: 'emoji', uri, raw: token });
      lastIndex = match.index + token.length;
    }
    if (lastIndex < text.length) {
      out.push({ kind: 'text', value: text.slice(lastIndex) });
    }
    return out;
  }, [text]);

  return (
    <Text style={style} {...rest}>
      {prefix}
      {segments.map((seg, idx) =>
        seg.kind === 'emoji' ? (
          <Image
            key={`em-${idx}`}
            source={{ uri: seg.uri }}
            accessibilityLabel={seg.raw}
            resizeMode="contain"
            style={[
              styles.inlineEmoji,
              {
                width: emojiSize,
                height: emojiSize,
                transform:
                  Platform.OS === 'web' ? undefined : [{ translateY: 3 }],
              },
            ]}
          />
        ) : (
          seg.value
        )
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  inlineEmoji: {
    marginHorizontal: 1,
  },
});
