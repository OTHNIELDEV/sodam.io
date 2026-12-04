import type { Ref, RefObject } from "react";
import type { ScrollViewProps } from "react-native";
import { KeyboardChatScrollView, type KeyboardChatScrollViewProps, type KeyboardChatScrollViewRef } from "react-native-keyboard-controller";

type Props = ScrollViewProps & Pick<KeyboardChatScrollViewProps, "onEndVisible"> & {
  ref?: Ref<KeyboardChatScrollViewRef>;
  /**
   * 화면 아래끝과 목록 아래끝 사이에서 키보드에 덮이는 높이 (하단 안전 영역).
   * 입력창은 KeyboardStickyView 로 키보드를 따라 올라가므로 목록은 (키보드 높이 - 이 값)만큼만 밀어 올린다.
   */
  bottomOffset: number;
  /** 실제 스크롤뷰 ref. 키보드가 열린 상태에서도 맨 아래까지 가려면 목록이 아닌 이쪽의 scrollToEnd 를 써야 한다 */
  scrollRef: RefObject<KeyboardChatScrollViewRef | null>;
};

/**
 * 대화방 목록(FlashList)의 스크롤뷰.
 * 레이아웃은 그대로 두고 콘텐츠 위치만 키보드와 같은 프레임으로 옮긴다 → iOS·Android 모두 키보드와 말풍선이 따로 놀지 않는다.
 * 목록을 아래로 끌면 키보드도 손가락을 따라 내려간다 (interactive).
 */
export function ChatScrollView({ ref, bottomOffset, scrollRef, ...props }: Props) {
  const setRef = (instance: KeyboardChatScrollViewRef | null) => {
    scrollRef.current = instance;
    if (typeof ref === "function") ref(instance);
    else if (ref) ref.current = instance;
  };
  return (
    <KeyboardChatScrollView
      ref={setRef}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      keyboardLiftBehavior="always"
      offset={bottomOffset}
      {...props}
    />
  );
}
