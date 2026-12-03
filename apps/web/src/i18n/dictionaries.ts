import type { UiLocale } from "@sodam/shared";

/**
 * 랜딩 카피 — 제안서 11장 '말투와 문구' 원칙
 *  - 존댓말, 짧고 구체적으로
 *  - 검증할 수 없는 숫자(회원 수 등)와 모델 사진은 쓰지 않는다
 *  - 1차 시장: 한국 ↔ 베트남
 */
const ko = {
  meta: {
    title: "소담 – 번역으로 통하는 글로벌 친구·인연",
    description: "전원 본인인증, 실시간 번역 채팅. 한국과 베트남의 말이 통하는 사람을 매일 한 명씩 만나요.",
  },
  nav: { how: "이용 방법", safety: "안전", pricing: "요금", join: "사전 신청" },
  hero: {
    eyebrow: "한국 · 베트남 사전 신청 중",
    title: "말이 통하는 사람,\n매일 한 명씩",
    subtitle: "전원 본인인증, 실시간 번역 채팅. 한국어로 쓰면 상대는 베트남어로 읽어요.",
    cta: "사전 신청하기",
    secondary: "어떻게 동작하나요?",
  },
  demo: {
    them: "Linh · 호치민",
    verified: "본인인증",
    original: "원문",
    translated: "번역",
    msgThemOriginal: "Chào anh! Cuối tuần này anh có định đi đâu không?",
    msgThemTranslated: "안녕하세요! 이번 주말에 어디 가실 계획 있어요?",
    msgMeOriginal: "한강에서 치맥 하려고요 ㅎㅎ 베트남에도 비슷한 문화가 있어요?",
    msgMeTranslated: "Mình định đi ăn gà rán uống bia ở sông Hàn hihi. Ở Việt Nam có văn hoá giống vậy không?",
    note: "‘치맥’은 치킨과 맥주를 함께 즐기는 한국 문화예요.",
  },
  promises: {
    title: "소담의 세 가지 약속",
    items: [
      { title: "진짜 사람", body: "가입한 모든 분이 본인인증을 마쳐요. 모델 사진 광고나 확인할 수 없는 회원 수는 쓰지 않아요." },
      { title: "통하는 대화", body: "원문과 번역문을 함께 보여줘요. 오해하기 쉬운 표현에는 문화 맥락을 짧게 덧붙여요." },
      { title: "정직한 요금", body: "대화에는 돈을 받지 않아요. 성별에 따라 요금을 다르게 받지도 않아요." },
    ],
  },
  how: {
    title: "이렇게 만나요",
    steps: [
      { title: "1분 본인인증", body: "한국은 휴대폰 본인확인, 베트남은 신분증 확인으로 만 19세 이상만 가입해요." },
      { title: "오늘의 추천", body: "매일 정해진 시각, 대화 목적과 언어가 맞는 사람을 추천해요." },
      { title: "서로 수락하면 대화", body: "두 사람이 모두 좋아요를 눌러야 대화방이 열려요. 원치 않는 메시지는 오지 않아요." },
      { title: "번역으로 편하게", body: "각자 모국어로 쓰고, 상대 언어로 읽어요. 번역은 말풍선 아래에 함께 보여요." },
    ],
  },
  safety: {
    title: "안전은 기본값이에요",
    items: [
      "송금 요청이나 외부 메신저 유도가 감지되면 바로 경고해 드려요.",
      "신고하면 해당 대화가 증거로 보존되고, 24시간 안에 1차 조치를 목표로 해요.",
      "신분증과 셀카 원본은 인증 직후 폐기해요. 위치는 동 단위까지만 저장하고, 연락처는 수집하지 않아요.",
      "경고 → 7일 정지 → 영구 정지. 영구 정지된 사람은 다시 가입할 수 없어요.",
    ],
  },
  pricing: {
    title: "대화는 무료예요",
    subtitle: "추천이 더 필요할 때만 구독하세요.",
    perMonth: "/월",
    free: { name: "무료", features: ["하루 추천 5명", "매칭 후 대화 무제한", "번역 하루 30회"] },
    plus: { name: "플러스", features: ["하루 추천 15명", "번역 무제한", "받은 좋아요 확인", "읽음 표시"] },
    premium: { name: "프리미엄", features: ["플러스 전체", "고급 필터", "AI 대화 코치", "주 1회 프로필 부스트"] },
    note: "가격은 출시 전 변경될 수 있어요.",
  },
  waitlist: {
    title: "출시 소식을 가장 먼저 받아보세요",
    subtitle: "서울과 호치민에서 먼저 시작해요. 국가와 성별 비율을 맞춰 순서대로 초대해 드려요.",
    email: "이메일",
    country: "거주 국가",
    countries: { KR: "한국", VN: "베트남" },
    intent: "대화 목적",
    gender: "성별 (선택)",
    genders: { female: "여성", male: "남성", nonbinary: "논바이너리", none: "응답 안 함" },
    consent: "출시 안내 메일 수신과 이를 위한 이메일 수집에 동의해요.",
    submit: "사전 신청",
    submitting: "신청 중…",
    success: "신청이 완료됐어요. 초대 메일을 보내드릴게요.",
    invalid: "이메일 주소를 확인해 주세요.",
    error: "잠시 후 다시 시도해 주세요.",
    unconfigured: "지금은 신청을 받을 수 없어요. 곧 열릴 예정이에요.",
  },
  faq: {
    title: "자주 묻는 질문",
    items: [
      { q: "데이팅 앱인가요?", a: "언어 교환, 친구, 연애 중 원하는 대화 목적을 직접 고를 수 있어요. 같은 목적을 가진 사람을 먼저 추천해요." },
      { q: "번역은 얼마나 정확한가요?", a: "AI가 말투와 이모지를 살려 번역하고, 원문도 항상 함께 보여줘요. 애매하면 원문을 확인할 수 있어요." },
      { q: "메시지를 보낼 때마다 돈이 드나요?", a: "아니요. 매칭된 뒤의 대화는 무료이고 횟수 제한도 없어요." },
      { q: "제 대화 내용은 어디에 쓰이나요?", a: "번역과 안전 검사를 위해 AI 번역 서비스로 전송되며, 가입할 때 이 사실을 알리고 동의를 받아요. 광고에 쓰지 않아요." },
    ],
  },
  footer: {
    tagline: "언어가 달라도 말이 통하는 사람을 만나게 합니다.",
    terms: "이용약관",
    privacy: "개인정보처리방침",
    youth: "청소년보호정책",
    contact: "문의",
    adultsOnly: "만 19세 이상만 이용할 수 있어요.",
  },
};

export type Dictionary = typeof ko;

const vi: Dictionary = {
  meta: {
    title: "SODAM – Kết bạn, tìm người hợp ý xuyên ngôn ngữ",
    description: "100% thành viên xác minh danh tính, chat dịch tức thì. Mỗi ngày gặp một người Hàn Quốc hiểu bạn.",
  },
  nav: { how: "Cách dùng", safety: "An toàn", pricing: "Bảng giá", join: "Đăng ký sớm" },
  hero: {
    eyebrow: "Đang nhận đăng ký sớm tại Việt Nam và Hàn Quốc",
    title: "Người hiểu bạn,\nmỗi ngày một người",
    subtitle: "Mọi thành viên đều xác minh danh tính. Bạn viết tiếng Việt, đối phương đọc bằng tiếng Hàn.",
    cta: "Đăng ký sớm",
    secondary: "SODAM hoạt động thế nào?",
  },
  demo: {
    them: "Minjun · Seoul",
    verified: "Đã xác minh",
    original: "Bản gốc",
    translated: "Bản dịch",
    msgThemOriginal: "안녕하세요! 이번 주말에 어디 가실 계획 있어요?",
    msgThemTranslated: "Chào bạn! Cuối tuần này bạn có định đi đâu không?",
    msgMeOriginal: "Mình định đi chợ Bến Thành ăn bánh xèo hihi",
    msgMeTranslated: "벤탄 시장에 반쎄오 먹으러 가려고요 ㅎㅎ",
    note: "Ở Hàn, “ㅎㅎ” là tiếng cười nhẹ, giống “hihi”.",
  },
  promises: {
    title: "Ba lời hứa của SODAM",
    items: [
      { title: "Người thật", body: "Mọi thành viên đều xác minh danh tính. Không dùng ảnh người mẫu hay con số thành viên không kiểm chứng được." },
      { title: "Trò chuyện thông suốt", body: "Hiển thị cả bản gốc và bản dịch, kèm giải thích ngắn khi có cách nói dễ hiểu lầm." },
      { title: "Giá minh bạch", body: "Trò chuyện không tốn tiền. Giá không khác nhau theo giới tính." },
    ],
  },
  how: {
    title: "Cách bạn gặp nhau",
    steps: [
      { title: "Xác minh trong 1 phút", body: "Xác minh bằng giấy tờ tùy thân. Chỉ người từ 19 tuổi trở lên mới được tham gia." },
      { title: "Gợi ý hôm nay", body: "Mỗi ngày vào giờ cố định, SODAM gợi ý người có cùng mục đích và ngôn ngữ phù hợp." },
      { title: "Cùng đồng ý mới chat", body: "Phòng chat chỉ mở khi cả hai cùng thích nhau. Không có tin nhắn ngoài ý muốn." },
      { title: "Dịch tự nhiên", body: "Mỗi người viết bằng tiếng mẹ đẻ, đọc bằng ngôn ngữ của mình. Bản dịch hiện ngay dưới tin nhắn." },
    ],
  },
  safety: {
    title: "An toàn là mặc định",
    items: [
      "Cảnh báo ngay khi phát hiện yêu cầu chuyển tiền hoặc rủ chuyển sang ứng dụng khác.",
      "Khi bạn báo cáo, đoạn chat được lưu làm bằng chứng và xử lý bước đầu trong 24 giờ.",
      "Ảnh giấy tờ và ảnh selfie bị xoá ngay sau khi xác minh. Vị trí chỉ lưu đến cấp phường, không thu thập danh bạ.",
      "Cảnh cáo → khoá 7 ngày → khoá vĩnh viễn. Người bị khoá vĩnh viễn không thể đăng ký lại.",
    ],
  },
  pricing: {
    title: "Trò chuyện miễn phí",
    subtitle: "Chỉ đăng ký gói khi bạn muốn nhiều gợi ý hơn.",
    perMonth: "/tháng",
    free: { name: "Miễn phí", features: ["5 gợi ý mỗi ngày", "Chat không giới hạn sau khi kết nối", "30 lượt dịch mỗi ngày"] },
    plus: { name: "Plus", features: ["15 gợi ý mỗi ngày", "Dịch không giới hạn", "Xem ai đã thích bạn", "Trạng thái đã đọc"] },
    premium: { name: "Premium", features: ["Toàn bộ Plus", "Bộ lọc nâng cao", "Trợ lý hội thoại AI", "Đẩy hồ sơ mỗi tuần"] },
    note: "Giá ở Hàn Quốc (KRW). Giá tại Việt Nam sẽ công bố khi ra mắt.",
  },
  waitlist: {
    title: "Nhận tin ra mắt sớm nhất",
    subtitle: "Bắt đầu tại TP. Hồ Chí Minh và Seoul. Chúng tôi mời lần lượt để cân bằng quốc gia và giới tính.",
    email: "Email",
    country: "Quốc gia đang sống",
    countries: { KR: "Hàn Quốc", VN: "Việt Nam" },
    intent: "Mục đích trò chuyện",
    gender: "Giới tính (không bắt buộc)",
    genders: { female: "Nữ", male: "Nam", nonbinary: "Phi nhị nguyên", none: "Không trả lời" },
    consent: "Tôi đồng ý cung cấp email để nhận thông báo ra mắt.",
    submit: "Đăng ký sớm",
    submitting: "Đang gửi…",
    success: "Đăng ký thành công. Chúng tôi sẽ gửi thư mời cho bạn.",
    invalid: "Vui lòng kiểm tra lại địa chỉ email.",
    error: "Vui lòng thử lại sau ít phút.",
    unconfigured: "Hiện chưa nhận đăng ký. Chúng tôi sẽ mở sớm.",
  },
  faq: {
    title: "Câu hỏi thường gặp",
    items: [
      { q: "Đây có phải ứng dụng hẹn hò không?", a: "Bạn tự chọn mục đích: trao đổi ngôn ngữ, kết bạn hay hẹn hò. SODAM ưu tiên gợi ý người có cùng mục đích." },
      { q: "Bản dịch chính xác đến đâu?", a: "AI giữ nguyên giọng điệu và emoji, và luôn hiển thị kèm bản gốc để bạn đối chiếu." },
      { q: "Gửi tin nhắn có mất phí không?", a: "Không. Sau khi kết nối, trò chuyện hoàn toàn miễn phí và không giới hạn." },
      { q: "Nội dung chat của tôi được dùng vào việc gì?", a: "Tin nhắn được gửi đến dịch vụ dịch AI để dịch và kiểm tra an toàn. Bạn sẽ được thông báo và đồng ý khi đăng ký. Không dùng cho quảng cáo." },
    ],
  },
  footer: {
    tagline: "Giúp bạn gặp người hiểu mình, dù khác ngôn ngữ.",
    terms: "Điều khoản",
    privacy: "Chính sách quyền riêng tư",
    youth: "Chính sách bảo vệ trẻ vị thành niên",
    contact: "Liên hệ",
    adultsOnly: "Chỉ dành cho người từ 19 tuổi trở lên.",
  },
};

const en: Dictionary = {
  meta: {
    title: "SODAM – Friends and connections across languages",
    description: "Every member ID-verified. Real-time translated chat between Korea and Vietnam. Someone who gets you, every day.",
  },
  nav: { how: "How it works", safety: "Safety", pricing: "Pricing", join: "Join waitlist" },
  hero: {
    eyebrow: "Waitlist open in Korea and Vietnam",
    title: "Someone who gets you,\nevery day.",
    subtitle: "Every member is ID-verified. Write in your language; they read it in theirs.",
    cta: "Join the waitlist",
    secondary: "How does it work?",
  },
  demo: {
    them: "Linh · Ho Chi Minh City",
    verified: "Verified",
    original: "Original",
    translated: "Translated",
    msgThemOriginal: "Chào anh! Cuối tuần này anh có định đi đâu không?",
    msgThemTranslated: "Hi! Any plans for this weekend?",
    msgMeOriginal: "한강에서 치맥 하려고요 ㅎㅎ",
    msgMeTranslated: "Going for chimaek by the Han River haha",
    note: "Chimaek = fried chicken and beer, a Korean favourite.",
  },
  promises: {
    title: "Three promises",
    items: [
      { title: "Real people", body: "Everyone verifies their identity. No model photos, no member counts we can't prove." },
      { title: "Conversations that click", body: "See the original and the translation together, with a short note when culture matters." },
      { title: "Honest pricing", body: "Chatting is free. Prices never depend on gender." },
    ],
  },
  how: {
    title: "How you meet",
    steps: [
      { title: "Verify in a minute", body: "Phone verification in Korea, ID check in Vietnam. Adults 19+ only." },
      { title: "Today's picks", body: "Every day, people whose goals and languages match yours." },
      { title: "Chat when it's mutual", body: "A chat opens only when you both like each other. No unwanted messages." },
      { title: "Translation built in", body: "Each of you writes in your own language. The translation sits under every bubble." },
    ],
  },
  safety: {
    title: "Safety by default",
    items: [
      "We warn you right away when someone asks for money or pushes you to another messenger.",
      "Reports preserve the conversation as evidence, with first action targeted within 24 hours.",
      "ID and selfie images are deleted right after verification. Location is stored to the neighbourhood only; contacts are never collected.",
      "Warning → 7-day suspension → permanent ban. Banned people can't sign up again.",
    ],
  },
  pricing: {
    title: "Chatting is free",
    subtitle: "Subscribe only if you want more picks.",
    perMonth: "/mo",
    free: { name: "Free", features: ["5 picks a day", "Unlimited chat after a match", "30 translations a day"] },
    plus: { name: "Plus", features: ["15 picks a day", "Unlimited translation", "See who liked you", "Read receipts"] },
    premium: { name: "Premium", features: ["Everything in Plus", "Advanced filters", "AI conversation coach", "Weekly profile boost"] },
    note: "Korean prices (KRW). Vietnam pricing will be announced at launch.",
  },
  waitlist: {
    title: "Be first to hear when we launch",
    subtitle: "Starting in Seoul and Ho Chi Minh City. We invite people in order, balancing country and gender.",
    email: "Email",
    country: "Country you live in",
    countries: { KR: "Korea", VN: "Vietnam" },
    intent: "What you're looking for",
    gender: "Gender (optional)",
    genders: { female: "Female", male: "Male", nonbinary: "Non-binary", none: "Prefer not to say" },
    consent: "I agree to share my email to receive launch updates.",
    submit: "Join",
    submitting: "Joining…",
    success: "You're on the list. We'll email your invite.",
    invalid: "Please check your email address.",
    error: "Something went wrong. Please try again shortly.",
    unconfigured: "Sign-ups aren't open yet. Check back soon.",
  },
  faq: {
    title: "FAQ",
    items: [
      { q: "Is this a dating app?", a: "You choose: language exchange, friendship, or dating. We match people with the same goal first." },
      { q: "How good is the translation?", a: "AI keeps tone and emoji, and the original is always shown next to it." },
      { q: "Do I pay per message?", a: "No. Once you match, chatting is free and unlimited." },
      { q: "How is my chat data used?", a: "Messages are sent to an AI translation service for translation and safety checks. You're told about this and asked to agree at sign-up. Never used for ads." },
    ],
  },
  footer: {
    tagline: "Meet people who get you, whatever language you speak.",
    terms: "Terms",
    privacy: "Privacy",
    youth: "Minor protection policy",
    contact: "Contact",
    adultsOnly: "For adults 19 and over.",
  },
};

const dictionaries: Record<UiLocale, Dictionary> = { ko, vi, en };

export function getDictionary(locale: UiLocale): Dictionary {
  return dictionaries[locale];
}
