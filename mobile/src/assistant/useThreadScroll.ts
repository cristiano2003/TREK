import { useEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native';

const RELEASE_END_AFTER_QUIET_MS = 400;
const AWAY_FROM_END_PX = 1;

type Follow =
  | { kind: 'end' }
  | { kind: 'settlingAtEnd'; release: ReturnType<typeof setTimeout> }
  | { kind: 'question'; messageId: string }
  | { kind: 'released' };

interface ThreadScrollInput {
  threadId: number | null;
  lastMessage: { id: string; role: string } | undefined;
  isRunning: boolean;
}

export function useThreadScroll({ threadId, lastMessage, isRunning }: ThreadScrollInput) {
  const scroller = useRef<ScrollViewInstance>(null);
  const viewportH = useRef(0);
  const contentH = useRef(0);
  const offsetY = useRef(0);
  const messageTops = useRef(new Map<string, number>());
  const [awayFromEnd, setAwayFromEnd] = useState(false);
  const follow = useRef<Follow>({ kind: 'end' });

  const enter = (next: Follow) => {
    if (follow.current.kind === 'settlingAtEnd') clearTimeout(follow.current.release);
    follow.current = next;
  };

  useEffect(() => {
    enter({ kind: 'end' });
  }, [threadId]);
  const lastId = lastMessage?.id;
  const lastIsQuestion = lastMessage?.role === 'user';
  useEffect(() => {
    if (lastId && lastIsQuestion) enter({ kind: 'question', messageId: lastId });
  }, [lastId, lastIsQuestion]);
  const wasRunning = useRef(isRunning);
  useEffect(() => {
    if (wasRunning.current && !isRunning) enter({ kind: 'end' });
    wasRunning.current = isRunning;
  }, [isRunning]);
  useEffect(() => () => enter({ kind: 'released' }), []);

  const settle = () => {
    const now = follow.current;
    if (now.kind === 'released' || viewportH.current === 0 || contentH.current === 0) return;
    if (now.kind === 'question') {
      const y = messageTops.current.get(now.messageId);
      if (y === undefined) return;
      scroller.current?.scrollTo({ y: Math.max(0, y), animated: true });
      enter({ kind: 'released' });
      return;
    }
    if (contentH.current > viewportH.current) requestAnimationFrame(() => scroller.current?.scrollToEnd({ animated: false }));
    enter({
      kind: 'settlingAtEnd',
      release: setTimeout(() => {
        follow.current = { kind: 'released' };
      }, RELEASE_END_AFTER_QUIET_MS),
    });
  };

  const measureEnd = () => setAwayFromEnd(contentH.current - offsetY.current - viewportH.current > AWAY_FROM_END_PX);

  return {
    scroller,
    awayFromEnd,
    scrollToEnd: () => scroller.current?.scrollToEnd({ animated: true }),
    onMessageLayout: (messageId: string, top: number) => {
      messageTops.current.set(messageId, top);
    },
    scrollViewProps: {
      onLayout: (e: LayoutChangeEvent) => {
        viewportH.current = e.nativeEvent.layout.height;
        settle();
        measureEnd();
      },
      onContentSizeChange: (_: number, h: number) => {
        contentH.current = h;
        settle();
        measureEnd();
      },
      onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
        offsetY.current = e.nativeEvent.contentOffset.y;
        measureEnd();
      },
      onScrollBeginDrag: () => enter({ kind: 'released' }),
    },
  };
}
