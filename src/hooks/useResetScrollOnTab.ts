import type { RefObject } from 'react';
import { useCallback, useRef } from 'react';
import {
  useFocusEffect,
  useNavigation,
  useScrollToTop,
} from '@react-navigation/native';

type Scrollable = {
  scrollTo?: (opts: { x?: number; y?: number; animated?: boolean }) => void;
  scrollToOffset?: (opts: { offset: number; animated?: boolean }) => void;
  scrollToLocation?: (opts: {
    sectionIndex: number;
    itemIndex: number;
    animated?: boolean;
  }) => void;
};

// Module-scoped so all tab screens can compare against the same "previously
// focused tab" value. Comparing the tab name observed on focus against this
// lets a screen distinguish a tab switch (different tab → reset scroll) from
// an in-stack navigation (same tab → preserve scroll, e.g. popping back from
// DeviceDetails to DeviceList).
let lastFocusedTabName: string | null = null;

function scrollToTopInstant(node: Scrollable | null | undefined): void {
  if (!node) return;
  if (typeof node.scrollTo === 'function') {
    node.scrollTo({ x: 0, y: 0, animated: false });
  } else if (typeof node.scrollToOffset === 'function') {
    node.scrollToOffset({ offset: 0, animated: false });
  } else if (typeof node.scrollToLocation === 'function') {
    node.scrollToLocation({
      sectionIndex: 0,
      itemIndex: 0,
      animated: false,
    });
  }
}

/**
 * Resets a scroll view / list to its top whenever the user navigates to this
 * screen's bottom tab — whether via tapping the tab button or via programmatic
 * navigation. Stack pushes/pops within the same tab do NOT trigger a reset.
 *
 * Works on `ScrollView`, `FlatList`, and `SectionList` refs.
 */
export function useResetScrollOnTab(ref: RefObject<unknown>): void {
  const navigation = useNavigation();

  // True until this screen instance has handled its first focus. A freshly
  // mounted screen (e.g. the Dashboard right after login, or a tab's list
  // screen the first time its tab is opened) must always start at the top —
  // independent of the module-scoped tab-name comparison below, which is
  // shared across screens and survives logout/login. Popping back to an
  // already-mounted screen does NOT remount it, so its scroll is preserved.
  const isFirstFocus = useRef(true);

  // React Navigation's built-in: handles re-tapping the already-focused tab.
  // We keep it for parity with the standard scroll-to-top UX on tab re-tap.
  useScrollToTop(ref as RefObject<never>);

  useFocusEffect(
    useCallback(() => {
      // Walk up to find the bottom tab navigator (this screen may be nested
      // inside a stack navigator that lives under the tabs).
      type NavLike = {
        getState?: () => NavState | undefined;
        getParent?: () => NavLike | undefined;
      };
      type NavState = {
        type?: string;
        index?: number;
        routeNames?: string[];
      };

      let cur: NavLike | undefined = navigation as unknown as NavLike;
      let tabState: NavState | undefined;
      while (cur) {
        const s = cur.getState?.();
        if (s?.type === 'tab') {
          tabState = s;
          break;
        }
        cur = cur.getParent?.();
      }

      const currentTab =
        tabState && typeof tabState.index === 'number'
          ? (tabState.routeNames?.[tabState.index] ?? null)
          : null;

      // Reset on a tab switch OR on this instance's first focus after mount.
      // The ref may not be measured on the very first frame, so also schedule
      // a reset on the next frame to cover async/streaming content.
      if (isFirstFocus.current || currentTab !== lastFocusedTabName) {
        scrollToTopInstant(ref.current as Scrollable | null);
        const raf = requestAnimationFrame(() =>
          scrollToTopInstant(ref.current as Scrollable | null),
        );
        isFirstFocus.current = false;
        lastFocusedTabName = currentTab;
        return () => cancelAnimationFrame(raf);
      }
    }, [navigation, ref]),
  );
}
