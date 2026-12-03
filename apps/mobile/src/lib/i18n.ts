import { DEFAULT_LOCALE, isUiLocale, type UiLocale } from "@sodam/shared";
import { getLocales } from "expo-localization";

/** 앱 UI 문구 (제안서 11장 말투: 존댓말, 짧고 구체적으로). 문구가 늘면 언어별 파일로 분리 */
const strings = {
  ko: {
    "tabs.today": "오늘", "tabs.explore": "탐색", "tabs.chats": "대화", "tabs.likes": "좋아요", "tabs.me": "내 정보",
    "auth.title": "인증된 사람만 만날 수 있어요.\n1분이면 끝나요.",
    "auth.email": "이메일", "auth.sendCode": "인증 코드 받기", "auth.code": "6자리 코드", "auth.verify": "확인",
    "verify.title": "본인인증", "verify.body": "만 19세 이상 성인만 이용할 수 있어요. 신분증과 셀카 원본은 인증 직후 폐기돼요.",
    "verify.kr": "한국 휴대폰 본인확인", "verify.vn": "베트남 신분증 확인", "verify.done": "인증이 완료됐어요",
    "profile.title": "프로필 만들기", "profile.nickname": "닉네임", "profile.birthYear": "출생 연도",
    "profile.gender": "성별", "profile.intents": "대화 목적", "profile.save": "시작하기",
    "today.title": "오늘의 추천", "today.empty": "오늘의 추천을 준비하고 있어요. 내일 아침에 다시 확인해 주세요.",
    "today.remaining": "남은 추천", "today.like": "좋아요", "today.skip": "다음에",
    "explore.title": "탐색", "chats.title": "대화", "chats.empty": "서로 좋아요를 누르면 대화방이 열려요.",
    "likes.title": "좋아요", "likes.received": "받은 좋아요", "likes.sent": "보낸 좋아요",
    "likes.upsell": "플러스에서 누가 좋아요를 보냈는지 확인할 수 있어요.",
    "me.title": "내 정보", "me.plan": "요금제", "me.verified": "본인인증 완료", "me.signOut": "로그아웃",
    "me.pricingNote": "대화는 무료예요. 추천이 더 필요할 때만 구독하세요.",
    "chat.placeholder": "메시지 입력", "chat.send": "보내기", "chat.original": "원문",
    "chat.report": "신고", "chat.block": "차단", "chat.reported": "신고가 접수됐어요. 대화는 증거로 보존돼요.",
    "chat.closed": "대화가 종료됐어요.", "chat.quota": "오늘 무료 번역 30회를 모두 썼어요.",
  },
  vi: {
    "tabs.today": "Hôm nay", "tabs.explore": "Khám phá", "tabs.chats": "Trò chuyện", "tabs.likes": "Lượt thích", "tabs.me": "Tôi",
    "auth.title": "Chỉ gặp người đã xác minh.\nChỉ mất 1 phút.",
    "auth.email": "Email", "auth.sendCode": "Nhận mã xác thực", "auth.code": "Mã 6 số", "auth.verify": "Xác nhận",
    "verify.title": "Xác minh danh tính", "verify.body": "Chỉ dành cho người từ 19 tuổi. Ảnh giấy tờ và selfie bị xoá ngay sau khi xác minh.",
    "verify.kr": "Xác minh điện thoại Hàn Quốc", "verify.vn": "Xác minh giấy tờ Việt Nam", "verify.done": "Đã xác minh",
    "profile.title": "Tạo hồ sơ", "profile.nickname": "Biệt danh", "profile.birthYear": "Năm sinh",
    "profile.gender": "Giới tính", "profile.intents": "Mục đích trò chuyện", "profile.save": "Bắt đầu",
    "today.title": "Gợi ý hôm nay", "today.empty": "Đang chuẩn bị gợi ý hôm nay. Hãy quay lại vào sáng mai nhé.",
    "today.remaining": "Còn lại", "today.like": "Thích", "today.skip": "Để sau",
    "explore.title": "Khám phá", "chats.title": "Trò chuyện", "chats.empty": "Khi hai bạn cùng thích nhau, phòng chat sẽ mở.",
    "likes.title": "Lượt thích", "likes.received": "Đã nhận", "likes.sent": "Đã gửi",
    "likes.upsell": "Nâng cấp Plus để xem ai đã thích bạn.",
    "me.title": "Tôi", "me.plan": "Gói", "me.verified": "Đã xác minh danh tính", "me.signOut": "Đăng xuất",
    "me.pricingNote": "Trò chuyện miễn phí. Chỉ đăng ký khi bạn muốn nhiều gợi ý hơn.",
    "chat.placeholder": "Nhập tin nhắn", "chat.send": "Gửi", "chat.original": "Bản gốc",
    "chat.report": "Báo cáo", "chat.block": "Chặn", "chat.reported": "Đã nhận báo cáo. Đoạn chat được lưu làm bằng chứng.",
    "chat.closed": "Cuộc trò chuyện đã kết thúc.", "chat.quota": "Bạn đã dùng hết 30 lượt dịch miễn phí hôm nay.",
  },
  en: {
    "tabs.today": "Today", "tabs.explore": "Explore", "tabs.chats": "Chats", "tabs.likes": "Likes", "tabs.me": "Me",
    "auth.title": "Only verified people.\nTakes a minute.",
    "auth.email": "Email", "auth.sendCode": "Get code", "auth.code": "6-digit code", "auth.verify": "Verify",
    "verify.title": "Verify your identity", "verify.body": "Adults 19+ only. ID and selfie images are deleted right after verification.",
    "verify.kr": "Korean phone verification", "verify.vn": "Vietnamese ID check", "verify.done": "Verified",
    "profile.title": "Create your profile", "profile.nickname": "Nickname", "profile.birthYear": "Birth year",
    "profile.gender": "Gender", "profile.intents": "Looking for", "profile.save": "Start",
    "today.title": "Today's picks", "today.empty": "We're preparing today's picks. Check back tomorrow morning.",
    "today.remaining": "Left today", "today.like": "Like", "today.skip": "Not now",
    "explore.title": "Explore", "chats.title": "Chats", "chats.empty": "A chat opens when you both like each other.",
    "likes.title": "Likes", "likes.received": "Received", "likes.sent": "Sent",
    "likes.upsell": "See who liked you with Plus.",
    "me.title": "Me", "me.plan": "Plan", "me.verified": "Identity verified", "me.signOut": "Sign out",
    "me.pricingNote": "Chatting is free. Subscribe only for more picks.",
    "chat.placeholder": "Message", "chat.send": "Send", "chat.original": "Original",
    "chat.report": "Report", "chat.block": "Block", "chat.reported": "Report received. The conversation is preserved as evidence.",
    "chat.closed": "This conversation has ended.", "chat.quota": "You've used today's 30 free translations.",
  },
} as const;

export type StringKey = keyof (typeof strings)["ko"];

export const locale: UiLocale = (() => {
  const code = getLocales()[0]?.languageCode;
  return isUiLocale(code) ? code : DEFAULT_LOCALE;
})();

export function t(key: StringKey): string {
  return strings[locale][key] ?? strings.ko[key];
}
