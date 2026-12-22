import type { AutocompleteItem, AutocompleteSuggestions } from "@earendil-works/pi-tui";
import {
  EmojiTargetResolver,
  emojiForShortcode,
  suggestRankedEmoji,
  type EmojiTarget,
} from "../shared/emoji-shortcodes.js";

const TUI_EMOJI_MIN_AUTO_QUERY_LENGTH = 2;
const TUI_EMOJI_MAX_SUGGESTIONS = 12;

export type TuiClosingEmojiReplacement = {
  emoji: string;
  tokenLength: number;
};

function findTuiEmojiTarget(
  resolver: EmojiTargetResolver,
  lines: readonly string[],
  cursorLine: number,
  cursorCol: number,
): EmojiTarget | null {
  const currentLine = lines[cursorLine] ?? "";
  const caret = Math.max(0, Math.min(cursorCol, currentLine.length));
  const target = resolver.locate(currentLine, caret);
  if (!target) {
    return null;
  }
  const draft = lines.slice(0, cursorLine + 1).join("\n");
  const lineOffset = draft.length - currentLine.length;
  return resolver.isLiteral(draft, lineOffset + target.start, lineOffset + caret) ? null : target;
}

export function createTuiEmojiResolver(): EmojiTargetResolver {
  return new EmojiTargetResolver({ allowSegmentMatch: true });
}

export function getTuiEmojiSuggestions(
  resolver: EmojiTargetResolver,
  lines: readonly string[],
  cursorLine: number,
  cursorCol: number,
  options: { force?: boolean } = {},
): AutocompleteSuggestions | null {
  const target = findTuiEmojiTarget(resolver, lines, cursorLine, cursorCol);
  if (!target) {
    return null;
  }
  if (!options.force && target.query.length < TUI_EMOJI_MIN_AUTO_QUERY_LENGTH) {
    return null;
  }
  const names = suggestRankedEmoji(target.query, TUI_EMOJI_MAX_SUGGESTIONS);
  const items: AutocompleteItem[] = [];
  for (const name of names) {
    const emoji = emojiForShortcode(name);
    if (!emoji) {
      continue;
    }
    items.push({
      value: emoji,
      label: `${emoji} :${name}:`,
    });
  }
  if (items.length === 0) {
    return null;
  }
  return {
    prefix: `:${target.query}`,
    items,
  };
}

export function applyTuiEmojiCompletion(
  resolver: EmojiTargetResolver,
  lines: string[],
  cursorLine: number,
  cursorCol: number,
  emoji: string,
  prefix: string,
): { lines: string[]; cursorLine: number; cursorCol: number } {
  const currentLine = lines[cursorLine] ?? "";
  const target = findTuiEmojiTarget(resolver, lines, cursorLine, cursorCol);
  const replaceStart = target ? target.start : Math.max(0, cursorCol - prefix.length);
  const replaceEnd = target ? target.end : cursorCol;
  const nextLines = [...lines];
  nextLines[cursorLine] =
    currentLine.slice(0, replaceStart) + emoji + currentLine.slice(replaceEnd);
  return {
    lines: nextLines,
    cursorLine,
    cursorCol: replaceStart + emoji.length,
  };
}

export function resolveTuiClosingEmojiShortcode(
  resolver: EmojiTargetResolver,
  lines: readonly string[],
  cursorLine: number,
  cursorCol: number,
): TuiClosingEmojiReplacement | null {
  const target = findTuiEmojiTarget(resolver, lines, cursorLine, cursorCol);
  if (!target || target.end !== cursorCol) {
    return null;
  }
  const emoji = emojiForShortcode(target.query);
  if (!emoji) {
    return null;
  }
  return {
    emoji,
    tokenLength: target.end - target.start,
  };
}
