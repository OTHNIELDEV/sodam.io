import { DEFAULT_LOCALE, isUiLocale, type UiLocale } from "@sodam/shared";
import { getLocales } from "expo-localization";

/** 앱 UI 문구 (제안서 11장 말투: 존댓말, 짧고 구체적으로). 문구가 늘면 언어별 파일로 분리 */
const strings = {
  ko: {
    "brand.eyebrow": "소담 SODAM",
    "photos.title": "내 사진 {n}/{max}", "photos.add": "사진 추가", "photos.main": "대표", "photos.pending": "검수 중", "photos.rejected": "반려됨", "photos.delete": "삭제", "photos.deleteConfirm": "이 사진을 삭제할까요?", "photos.uploadFailed": "사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.", "photos.tooLarge": "사진이 너무 커요 (최대 10MB).", "photos.hint": "맨 앞 사진이 대표 사진이에요. 새 사진은 검수를 통과한 뒤 다른 사람에게 보여요. 사진 속 위치 정보는 지우고 올려요.",
    "common.cancel": "취소", "common.close": "닫기", "common.later": "나중에",
    "tabs.today": "추천", "tabs.explore": "탐색", "tabs.chats": "대화", "tabs.likes": "좋아요", "tabs.me": "나",
    "auth.title": "인증된 사람만 만날 수 있어요.\n1분이면 끝나요.", "auth.testAccounts": "테스트 계정으로 바로 로그인 (테스트 빌드 전용)", "auth.testOnly": "테스트 서버에는 본인인증이 연결되어 있지 않아 이메일 가입은 막아 두었어요. 아래 계정 중 하나를 눌러 들어가세요.",
    "auth.email": "이메일", "auth.sendCode": "인증 코드 받기", "auth.code": "6자리 코드", "auth.verify": "확인",
    "verify.title": "본인인증", "verify.body": "만 19세 이상 성인만 이용할 수 있어요. 신분증과 셀카 원본은 인증 직후 폐기돼요.",
    "verify.kr": "한국 휴대폰 본인확인", "verify.vn": "베트남 신분증 확인", "verify.done": "인증이 완료됐어요",
    "profile.title": "프로필 만들기", "profile.nickname": "닉네임", "profile.birthYear": "출생 연도",
    "profile.gender": "성별", "profile.intents": "대화 목적", "profile.save": "시작하기",
    "profile.verified": "본인인증", "profile.interests": "관심사", "profile.common": "공통",
    "profile.native": "모국어", "profile.learning": "배우는 중", "profile.noPhoto": "사진 검수 중", "profile.photoCount": "사진 {n}/{total}", "profile.photoOf": "{name}의 사진 {n}/{total}", "profile.bioTranslated": "자동 번역됨", "profile.bioOriginal": "원문", "profile.showOriginal": "원문 보기", "profile.showTranslation": "번역 보기",
    "country.KR": "한국", "country.VN": "베트남", "country.JP": "일본",
    "today.title": "오늘의 추천", "today.sub": "매일 {time} 새로 도착",
    "today.empty": "오늘의 추천을 준비하고 있어요. 내일 아침에 다시 확인해 주세요.",
    "today.doneTitle": "오늘의 추천을 모두 봤어요", "today.doneSub": "내일 {time}에 새 추천이 도착해요.",
    "today.like": "좋아요", "today.skip": "넘기기", "today.opener": "인사 보내기",
    "today.likedSent": "{name}님에게 좋아요를 보냈어요", "today.likedWait": "상대도 좋아요를 누르면 대화가 열려요.",
    "explore.title": "탐색", "explore.sub": "본인인증을 마친 회원만 보여요", "explore.all": "전체",
    "explore.advanced": "고급 필터 · Premium", "explore.empty": "조건에 맞는 회원이 아직 없어요.",
    "chats.title": "대화", "chats.sub": "매칭 후 메시지는 무료 · 무제한",
    "chats.empty": "서로 좋아요를 누르면 이곳에 대화방이 생겨요. 랜덤 채팅은 없어요.", "chats.emptyTitle": "아직 열린 대화가 없어요",
    "chats.you": "나: ", "chats.newMatch": "새 매칭 · 먼저 인사해 보세요",
    "chats.foot": "대화는 서로 좋아요를 누른 사람과만 열려요. 신고 시점의 대화 기록은 증거로 보존돼요.",
    "likes.title": "좋아요", "likes.received": "나를 좋아한 사람", "likes.sent": "내가 보낸 좋아요", "likes.countUnit": "명",
    "likes.upsell": "누가 좋아했는지는 Plus에서 볼 수 있어요. 서로 좋아요가 되면 대화는 언제나 무료예요.",
    "likes.unlock": "Plus로 확인하기 · {price}", "likes.matched": "매칭됨", "likes.waiting": "응답 대기",
    "likes.noSent": "아직 보낸 좋아요가 없어요.", "likes.noReceived": "아직 받은 좋아요가 없어요.",
    "likes.likeBack": "좋아요 보내기", "likes.chat": "대화하기", "likes.openerTag": "인사 메시지",
    "photos.rejectedItem": "{n}번째 사진: {reason}", "photos.rejectedHint": "반려된 사진은 다른 사람에게 보이지 않아요. 지우고 다른 사진으로 바꿔 주세요.", "photos.reason.explicit": "노출이나 성적인 내용이 있어요", "photos.reason.violent_or_hateful": "폭력적이거나 혐오를 담은 내용이 있어요", "photos.reason.contact_info": "전화번호·메신저 ID·QR 같은 연락처가 보여요", "photos.reason.face_not_visible": "얼굴이 잘 보이지 않아요", "photos.reason.multiple_people": "여러 사람이 있어 누가 본인인지 알기 어려워요", "photos.reason.screenshot_or_generated": "캡처 화면이나 AI로 만든 사진은 올릴 수 없어요", "photos.reason.policy": "운영 정책에 맞지 않는 사진이에요", "me.admin": "사진 검수 (운영자)", "admin.title": "사진 검수", "admin.eyebrow": "운영자", "admin.summary": "대기 {n}건 · 기준 초과 {late}건", "admin.empty": "검수할 사진이 없어요.", "admin.forbidden": "운영자만 볼 수 있어요.", "admin.back": "뒤로", "admin.refresh": "새로고침", "admin.approve": "승인", "admin.reject": "반려", "admin.cancel": "취소", "admin.pickReason": "반려 사유 (사용자에게 그대로 보여요)", "admin.policyNote": "미성년 의심·타인 사진은 '운영 정책'으로 반려하세요. 구체적인 사유는 사용자에게 알리지 않아요.", "admin.ai": "AI 판단", "admin.refs": "이미 승인된 본인 사진", "admin.noRefs": "비교할 승인 사진 없음", "admin.waiting": "{time} 대기", "admin.late": "기준 {limit} 초과", "admin.minutes": "{n}분", "admin.hours": "{n}시간", "admin.failed": "처리하지 못했어요: {msg}", "admin.suspend": "반려 + 계정 정지", "admin.suspendNote": "미성년으로 판단되면 계정을 정지해요. 운영팀이 본인인증 결과를 다시 확인할 때까지 유지되고, 제재 이력에 남아요.", "me.adminAccounts": "정지 계정 확인 (운영자)", "accounts.title": "정지 계정", "accounts.summary": "본인인증 재확인 대기 {n}건", "accounts.empty": "확인할 정지 계정이 없어요.", "accounts.suspendedAt": "{time} 전 정지", "accounts.reason": "정지 사유", "accounts.verification": "본인인증", "accounts.noVerification": "통과 기록 없음", "accounts.birthYear": "{year}년생 (만 {age}세 이상)", "accounts.rejected": "반려 사진 {n}장", "accounts.note": "판단 근거 메모 (제재 이력에 남아요)", "accounts.reinstate": "성인 확인 · 정지 해제", "accounts.ban": "미성년 확정 · 영구 정지", "accounts.reinstateConfirm": "본인인증 결과로 성인임이 확인됐나요? 정지를 해제하면 바로 앱을 다시 쓸 수 있어요.", "accounts.banConfirm": "미성년으로 확정하고 영구 정지할까요? 사진·대화·프로필은 30일 뒤 자동 삭제돼요.", "accounts.retention": "영구 정지 후 30일 동안 수사 협조를 위해 보관하고, 이후 사진·대화·프로필을 자동 삭제해요. 재가입 차단용 인증 해시와 제재 이력만 남아요.", "accounts.reason.underage_suspected_photo": "미성년 의심 사진", "accounts.method.kr_phone": "휴대폰 본인확인", "accounts.method.passport_ekyc": "신분증 eKYC", "admin.suspendConfirm": "이 사진을 반려하고 계정을 정지할까요? 사용자는 앱을 쓸 수 없게 돼요.", "suspended.title": "계정 이용이 제한됐어요", "suspended.body": "운영 정책 확인이 필요해 계정 이용을 잠시 멈췄어요. 운영팀 확인이 끝날 때까지 다른 사람에게 프로필이 보이지 않고 대화도 할 수 없어요.", "suspended.contact": "문의: hello@sodam.io", "admin.label.nudity": "노출", "admin.label.sexual": "성적", "admin.label.violence_gore": "폭력", "admin.label.hate_symbol": "혐오 상징", "admin.label.contact_info": "연락처·QR", "admin.label.possible_minor": "미성년 의심", "admin.label.different_person": "다른 사람 의심", "admin.label.celebrity_or_stock": "연예인·스톡 의심", "admin.label.screenshot_or_generated": "캡처·AI 생성", "admin.label.no_person": "사람 없음", "admin.label.face_not_visible": "얼굴 안 보임", "admin.label.multiple_people": "여러 명",
    "me.adminPricing": "운영 정책 · 요금 (운영자)", "pricing.title": "운영 정책", "pricing.subtitle": "정책 3종 · 버전 승인 · 시장별 배정", "pricing.policy.A": "A · 소담 기본형", "pricing.policy.B": "B · 데이톡 개선형", "pricing.policy.C": "C · 데이톡 동일형", "pricing.desc.A": "구독 + 아이템. 매칭 후 대화는 무료예요.", "pricing.desc.B": "담 충전. 대화를 연 쪽이 답장이 오간 턴마다 부담하고, 방마다 하루·누적 상한이 있어요. 받는 쪽은 무료예요.", "pricing.desc.C": "핀 충전. 과금 성별이 메시지마다 부담하고, 적립 성별은 포인트를 받아요. 현금화는 없어요.", "pricing.users": "배정 사용자", "pricing.payers": "28일 결제자", "pricing.refunds": "28일 환불률 ({r}/{n}건)", "pricing.active": "적용 중 v{v}", "pricing.noActive": "적용 중인 버전 없음 — 실측 값으로 초안을 만들어 승인받으세요", "pricing.locked": "잠김 · 관문 {n}/2", "pricing.unlocked": "관문 2/2 승인", "pricing.genders": "과금 성별: 남성 · 적립 성별: 여성 (정책 C 에서만 쓰는 고정값)", "pricing.status.draft": "승인 대기", "pricing.status.scheduled": "{date} 적용 예약", "pricing.approve": "승인", "pricing.reject": "반려", "pricing.withdraw": "초안 철회", "pricing.ownDraft": "직접 만든 초안은 다른 운영자가 승인해요.", "pricing.approveConfirm": "v{v}를 승인할까요? 승인한 값은 바꿀 수 없고, 바꾸려면 새 버전을 만들어야 해요.", "pricing.rejectConfirm": "v{v} 초안을 반려할까요?", "pricing.noticeConfirm": "사용자에게 불리한 변경이에요. 7일 사전 고지 뒤 {date}부터 적용하도록 예약할까요?", "pricing.newDraft": "새 버전 초안 만들기", "pricing.draftTitle": "새 버전 초안", "pricing.draftFrom": "적용 중인 값에서 시작해요. 저장하면 다른 운영자의 승인을 기다려요.", "pricing.blankUnlimited": "빈칸 = 제한 없음", "pricing.measure": "실측 필요", "pricing.note": "변경 사유 (감사 기록에 남아요)", "pricing.createDraft": "초안 저장", "pricing.guardrail": "가드레일: 최근 14일 환불률이 2% 이상이면 B·C 신규 배정이 자동으로 멈추고 Slack 으로 알려요.", "pricing.rules": "시장별 신규 배정 비율", "pricing.rulesNote": "본인인증을 새로 마친 사용자에게만 적용돼요. 이미 배정된 사람과 진행 중인 대화방의 정책은 바뀌지 않아요. 나머지 비율은 A예요.", "pricing.shareA": "A {n}%", "pricing.optIn": "기존 사용자가 A↔B를 직접 고를 수 있게 허용", "pricing.optInShort": "A↔B 선택", "pricing.save": "저장", "pricing.gates": "정책 C 관문", "pricing.cLockedHint": "C 비율은 두 관문이 모두 승인되고 적용 중인 버전이 있을 때만 0%에서 올릴 수 있어요. 하나라도 취소하면 모든 시장의 C 신규 배정이 0%가 돼요.", "pricing.gate.legal": "법무 검토 (성별 차등 과금·포인트 적립)", "pricing.gate.store": "스토어 정책 확인 (App Store·Google Play)", "pricing.gateApproved": "승인됨", "pricing.gatePending": "미승인", "pricing.gateNote": "근거 메모 (필수 · 검토 문서 위치 등)", "pricing.gateApprove": "관문 승인", "pricing.gateRevoke": "승인 취소", "pricing.revokeConfirm": "승인을 취소하면 모든 시장의 C 신규 배정이 0%가 돼요. 이미 C인 사용자는 그대로예요.", "pricing.audit": "변경 기록", "pricing.auditEmpty": "아직 기록이 없어요.", "pricing.system": "시스템", "pricing.me": "나", "pricing.action.draft_created": "초안 생성", "pricing.action.version_approved": "버전 승인", "pricing.action.version_rejected": "초안 반려", "pricing.action.rule_changed": "배정 비율 변경", "pricing.action.gate_approved": "관문 승인", "pricing.action.gate_revoked": "관문 취소", "pricing.action.guardrail_stop": "가드레일 자동 중지", "pricing.err.four_eyes": "직접 만든 초안은 승인할 수 없어요. 다른 운영자에게 요청해 주세요.", "pricing.err.notice_7d": "사용자에게 불리한 변경은 7일 뒤부터 적용할 수 있어요.", "pricing.err.gates_closed": "C 관문 두 개가 모두 승인돼야 C 비율을 올릴 수 있어요.", "pricing.err.no_active_version": "적용 중인 버전이 없어 이 정책을 배정할 수 없어요.", "pricing.err.note_required": "근거 메모를 입력해 주세요.", "pricing.err.invalid": "'{field}' 값을 확인해 주세요.", "pricing.err.missing": "'{field}' 값을 입력해 주세요.", "pricing.err.share": "B + C 는 100% 이하", "pricing.err.unknown": "저장하지 못했어요. 다시 시도해 주세요.", "pricing.param.free_daily_picks": "무료 하루 추천 (명)", "pricing.param.paid_daily_picks": "구독 하루 추천 (명)", "pricing.param.free_daily_translations": "무료 하루 번역 (회)", "pricing.param.turn_cost": "답장 1턴 (담)", "pricing.param.daily_cap": "방별 하루 상한 (담)", "pricing.param.lifetime_cap": "방별 누적 상한 (담)", "pricing.param.free_window_hours": "매칭 후 무료 (시간)", "pricing.param.hold_release_hours": "무응답 반환 (시간)", "pricing.param.opener_cost": "인사 메시지 (담)", "pricing.param.opener_refund_hours": "인사 미수락 반환 (시간)", "pricing.param.signup_bonus": "가입 지급", "pricing.param.daily_reward": "출석 지급 (담)", "pricing.param.daily_picks": "하루 추천 (명)", "pricing.param.daily_translations": "하루 번역 (회)", "pricing.param.message_cost": "메시지 1건 (핀)", "pricing.param.point_rate_pct": "적립 비율 (%)",
    "me.title": "나", "me.plan": "내 요금제", "me.verified": "본인인증 완료 · 만 19세 이상", "me.signOut": "로그아웃",
    "me.items": "보유 아이템", "me.openers": "인사 메시지권", "me.boosts": "부스트", "me.count": "{n}개",
    "me.pricing": "요금제", "me.current": "이용 중", "me.perMonth": "월 {price}", "me.bundle": "{n}개 · {price}",
    "me.pricingNote": "성별·국적과 관계없이 모두 같은 요금이에요. 매칭 후 대화에는 과금하지 않아요.",
    "me.currencyNote": "",
    "me.storeSoon": "스토어 결제 연결 후 이용할 수 있어요.",
    "me.language": "앱 언어", "me.translate": "번역 자동 표시", "me.safety": "안전 센터",
    "ent.picks": "오늘의 추천", "ent.picksVal": "하루 {n}명", "ent.translations": "자동 번역",
    "ent.translationsVal": "하루 {limit}회 · 오늘 {used}회", "ent.unlimited": "무제한",
    "ent.seeLikes": "나를 좋아한 사람", "ent.countOnly": "개수만 보기", "ent.yes": "이용 가능",
    "ent.readReceipts": "읽음 표시", "ent.fromPlus": "Plus부터", "ent.coach": "AI 대화 코치", "ent.fromPremium": "Premium",
    "ent.messages": "매칭 후 메시지", "ent.messagesVal": "무료 · 무제한",
    "plan.free": "추천 5명/일 · 번역 30회/일 · 대화 무료",
    "plan.plus": "추천 15명/일 · 번역 무제한 · 나를 좋아한 사람 · 읽음 표시",
    "plan.premium": "Plus 전체 · 고급 필터 · AI 대화 코치 · 주 1회 부스트",
    "chat.placeholder": "메시지 입력", "chat.send": "보내기", "chat.original": "원문", "chat.back": "뒤로",
    "chat.more": "신고 및 차단", "chat.translateOn": "번역", "chat.translateOff": "원문만",
    "chat.translated": "번역", "chat.translating": "번역 중…", "chat.note": "문화 노트", "chat.read": "읽음",
    "chat.openerTag": "매칭 전 인사 메시지", "chat.matchedNote": "{date} 서로 좋아요로 매칭 · 대화는 무료",
    "chat.firstHint": "첫 메시지를 보내 보세요. 상대에게는 상대의 언어로 번역되어 보여요.",
    "chat.local": "현지 {time}", "chat.quotaFree": "오늘 받은 번역 {used}/{limit} · 메시지는 무료",
    "chat.quotaUnlimited": "번역 무제한 · 메시지는 무료",
    "chat.report": "신고", "chat.block": "차단", "chat.reported": "신고가 접수됐어요. 대화는 증거로 보존돼요.",
    "chat.closed": "대화가 종료됐어요.", "chat.restrictedShort": "이용 제한된 계정이에요", "chat.restrictedTitle": "상대방 계정이 이용 제한됐어요", "chat.restrictedBody": "운영 정책에 따라 이 계정의 이용이 제한돼 더 이상 메시지를 주고받을 수 없어요.", "chat.restrictedSafety": "만나기로 했다면 약속을 취소해 주세요. 돈·사진·연락처를 요구받았거나 불편한 일이 있었다면 신고해 주세요. 신고 내용은 상대에게 알리지 않아요.", "chat.quota": "오늘 무료 번역 30회를 모두 썼어요. 메시지는 계속 무료로 보낼 수 있어요.",
    "safety.title": "안전 알림", "safety.onlyYou": "이 알림은 나에게만 보여요", "safety.ok": "확인했어요",
    "report.title": "{name}님 신고하기", "report.desc": "신고 시점의 대화 기록이 증거로 보존되고, 상대에게는 알림이 가지 않아요.",
    "report.submit": "신고하고 차단", "report.done": "신고가 접수됐어요",
    "report.doneSub": "상대는 차단되어 더 이상 나를 볼 수 없어요. 검토 후 결과를 알려 드려요.",
    "report.spam": "스팸·광고", "report.scam": "금전 요구·사기", "report.sexual": "성적 불쾌감", "report.harassment": "괴롭힘·욕설",
    "report.underage": "미성년자 의심", "report.fake_profile": "가짜 프로필", "report.other": "기타",
    "opener.title": "인사 메시지와 함께 좋아요", "opener.desc": "수락 전에 첫 메시지 1통을 함께 보낼 수 있어요. 인사 메시지권 1개가 사용돼요.",
    "opener.field": "내 메시지", "opener.after": "매칭되면 이 메시지가 대화방의 첫 메시지가 되고, 상대 언어로 번역돼요.",
    "opener.balance": "남은 인사 메시지권 {n}개", "opener.send": "좋아요와 함께 보내기",
    "opener.none": "인사 메시지권이 없어요. 스토어 결제 연결 후 구매할 수 있어요.",
    "match.title": "서로 좋아요!", "match.sub": "이제 {name}님과 대화할 수 있어요. 메시지는 서로의 언어로 자동 번역되고, 대화는 언제나 무료예요.",
    "match.cta": "대화 시작하기",
  },
  vi: {
    "brand.eyebrow": "SODAM 소담",
    "photos.title": "Ảnh của tôi {n}/{max}", "photos.add": "Thêm ảnh", "photos.main": "Ảnh chính", "photos.pending": "Đang duyệt", "photos.rejected": "Bị từ chối", "photos.delete": "Xóa", "photos.deleteConfirm": "Xóa ảnh này?", "photos.uploadFailed": "Không tải ảnh lên được. Vui lòng thử lại sau.", "photos.tooLarge": "Ảnh quá lớn (tối đa 10MB).", "photos.hint": "Ảnh đầu tiên là ảnh chính. Ảnh mới chỉ hiển thị với người khác sau khi được duyệt. Thông tin vị trí trong ảnh sẽ được xóa trước khi tải lên.",
    "common.cancel": "Hủy", "common.close": "Đóng", "common.later": "Để sau",
    "tabs.today": "Gợi ý", "tabs.explore": "Khám phá", "tabs.chats": "Trò chuyện", "tabs.likes": "Lượt thích", "tabs.me": "Tôi",
    "auth.title": "Chỉ gặp người đã xác minh.\nChỉ mất 1 phút.", "auth.testAccounts": "Đăng nhập nhanh bằng tài khoản thử (chỉ bản thử nghiệm)", "auth.testOnly": "Máy chủ thử nghiệm chưa kết nối xác minh danh tính nên đăng ký bằng email bị tắt. Hãy chọn một tài khoản bên dưới.",
    "auth.email": "Email", "auth.sendCode": "Nhận mã xác thực", "auth.code": "Mã 6 số", "auth.verify": "Xác nhận",
    "verify.title": "Xác minh danh tính", "verify.body": "Chỉ dành cho người từ 19 tuổi. Ảnh giấy tờ và selfie bị xoá ngay sau khi xác minh.",
    "verify.kr": "Xác minh điện thoại Hàn Quốc", "verify.vn": "Xác minh giấy tờ Việt Nam", "verify.done": "Đã xác minh",
    "profile.title": "Tạo hồ sơ", "profile.nickname": "Biệt danh", "profile.birthYear": "Năm sinh",
    "profile.gender": "Giới tính", "profile.intents": "Mục đích trò chuyện", "profile.save": "Bắt đầu",
    "profile.verified": "Đã xác minh", "profile.interests": "Sở thích", "profile.common": "Chung",
    "profile.native": "Bản ngữ", "profile.learning": "Đang học", "profile.noPhoto": "Ảnh đang được duyệt", "profile.photoCount": "Ảnh {n}/{total}", "profile.photoOf": "Ảnh của {name} {n}/{total}", "profile.bioTranslated": "Đã dịch tự động", "profile.bioOriginal": "Bản gốc", "profile.showOriginal": "Xem bản gốc", "profile.showTranslation": "Xem bản dịch",
    "country.KR": "Hàn Quốc", "country.VN": "Việt Nam", "country.JP": "Nhật Bản",
    "today.title": "Gợi ý hôm nay", "today.sub": "Cập nhật lúc {time} mỗi ngày",
    "today.empty": "Đang chuẩn bị gợi ý hôm nay. Hãy quay lại vào sáng mai nhé.",
    "today.doneTitle": "Bạn đã xem hết gợi ý hôm nay", "today.doneSub": "Gợi ý mới sẽ đến lúc {time} ngày mai.",
    "today.like": "Thích", "today.skip": "Bỏ qua", "today.opener": "Gửi lời chào",
    "today.likedSent": "Đã gửi lượt thích cho {name}", "today.likedWait": "Khi người ấy cũng thích bạn, cuộc trò chuyện sẽ mở.",
    "explore.title": "Khám phá", "explore.sub": "Chỉ hiển thị thành viên đã xác minh", "explore.all": "Tất cả",
    "explore.advanced": "Bộ lọc nâng cao · Premium", "explore.empty": "Chưa có thành viên phù hợp.",
    "chats.title": "Trò chuyện", "chats.sub": "Nhắn tin sau khi kết nối: miễn phí, không giới hạn",
    "chats.empty": "Khi hai bạn cùng thích nhau, cuộc trò chuyện sẽ xuất hiện ở đây. Không có chat ngẫu nhiên.", "chats.emptyTitle": "Chưa có cuộc trò chuyện",
    "chats.you": "Bạn: ", "chats.newMatch": "Kết nối mới · Hãy chào trước nhé",
    "chats.foot": "Chỉ trò chuyện được với người đã thích nhau. Lịch sử trò chuyện tại thời điểm báo cáo được lưu làm bằng chứng.",
    "likes.title": "Lượt thích", "likes.received": "Người đã thích bạn", "likes.sent": "Bạn đã thích", "likes.countUnit": "người",
    "likes.upsell": "Nâng cấp Plus để xem ai đã thích bạn. Khi hai bạn cùng thích nhau, nhắn tin luôn miễn phí.",
    "likes.unlock": "Xem với Plus · {price}", "likes.matched": "Đã kết nối", "likes.waiting": "Đang chờ",
    "likes.noSent": "Bạn chưa thích ai.", "likes.noReceived": "Chưa có lượt thích nào.",
    "likes.likeBack": "Thích lại", "likes.chat": "Nhắn tin", "likes.openerTag": "Lời chào",
    "photos.rejectedItem": "Ảnh thứ {n}: {reason}", "photos.rejectedHint": "Ảnh bị từ chối sẽ không hiển thị với người khác. Hãy xóa và thay bằng ảnh khác.", "photos.reason.explicit": "Ảnh có nội dung hở hang hoặc tình dục", "photos.reason.violent_or_hateful": "Ảnh có nội dung bạo lực hoặc thù ghét", "photos.reason.contact_info": "Ảnh để lộ thông tin liên lạc (số điện thoại, ID mạng xã hội, mã QR)", "photos.reason.face_not_visible": "Không thấy rõ khuôn mặt", "photos.reason.multiple_people": "Có nhiều người nên khó biết ai là bạn", "photos.reason.screenshot_or_generated": "Không được đăng ảnh chụp màn hình hoặc ảnh do AI tạo", "photos.reason.policy": "Ảnh không phù hợp với chính sách của SODAM", "me.admin": "Duyệt ảnh (quản trị viên)", "admin.title": "Duyệt ảnh", "admin.eyebrow": "Quản trị viên", "admin.summary": "Đang chờ {n} · Quá hạn {late}", "admin.empty": "Không có ảnh nào cần duyệt.", "admin.forbidden": "Chỉ quản trị viên mới xem được.", "admin.back": "Quay lại", "admin.refresh": "Làm mới", "admin.approve": "Duyệt", "admin.reject": "Từ chối", "admin.cancel": "Hủy", "admin.pickReason": "Lý do từ chối (người dùng sẽ thấy)", "admin.policyNote": "Nghi vị thành niên hoặc ảnh người khác: chọn 'chính sách'. Không cho người dùng biết lý do cụ thể.", "admin.ai": "Đánh giá của AI", "admin.refs": "Ảnh đã duyệt của người này", "admin.noRefs": "Chưa có ảnh đã duyệt để so sánh", "admin.waiting": "Chờ {time}", "admin.late": "Quá hạn {limit}", "admin.minutes": "{n} phút", "admin.hours": "{n} giờ", "admin.failed": "Không xử lý được: {msg}", "admin.suspend": "Từ chối + khóa tài khoản", "admin.suspendNote": "Nếu xác định là người chưa thành niên, hãy khóa tài khoản. Tài khoản bị khóa cho đến khi đội vận hành kiểm tra lại kết quả xác minh danh tính, và được ghi vào lịch sử xử phạt.", "me.adminAccounts": "Tài khoản bị khóa (quản trị viên)", "accounts.title": "Tài khoản bị khóa", "accounts.summary": "Chờ kiểm tra lại danh tính: {n}", "accounts.empty": "Không có tài khoản nào cần kiểm tra.", "accounts.suspendedAt": "Bị khóa {time} trước", "accounts.reason": "Lý do khóa", "accounts.verification": "Xác minh danh tính", "accounts.noVerification": "Chưa có lần xác minh thành công", "accounts.birthYear": "Sinh năm {year} (từ {age} tuổi)", "accounts.rejected": "{n} ảnh bị từ chối", "accounts.note": "Ghi chú căn cứ (lưu vào lịch sử xử phạt)", "accounts.reinstate": "Đã xác nhận trưởng thành · Mở khóa", "accounts.ban": "Xác nhận chưa thành niên · Khóa vĩnh viễn", "accounts.reinstateConfirm": "Kết quả xác minh cho thấy người này đã trưởng thành? Khi mở khóa, họ dùng lại ứng dụng ngay.", "accounts.banConfirm": "Xác nhận chưa thành niên và khóa vĩnh viễn? Ảnh, tin nhắn và hồ sơ sẽ tự động bị xóa sau 30 ngày.", "accounts.retention": "Sau khi khóa vĩnh viễn, dữ liệu được giữ 30 ngày để hợp tác điều tra rồi tự động xóa ảnh, tin nhắn và hồ sơ. Chỉ giữ mã băm xác minh (chặn đăng ký lại) và lịch sử xử phạt.", "accounts.reason.underage_suspected_photo": "Ảnh nghi vị thành niên", "accounts.method.kr_phone": "Xác minh qua điện thoại", "accounts.method.passport_ekyc": "eKYC giấy tờ tùy thân", "admin.suspendConfirm": "Từ chối ảnh này và khóa tài khoản? Người dùng sẽ không thể sử dụng ứng dụng.", "suspended.title": "Tài khoản của bạn đang bị hạn chế", "suspended.body": "Tài khoản tạm thời bị hạn chế để kiểm tra theo chính sách. Cho đến khi đội vận hành kiểm tra xong, hồ sơ của bạn sẽ không hiển thị với người khác và bạn không thể trò chuyện.", "suspended.contact": "Liên hệ: hello@sodam.io", "admin.label.nudity": "Hở hang", "admin.label.sexual": "Tình dục", "admin.label.violence_gore": "Bạo lực", "admin.label.hate_symbol": "Biểu tượng thù ghét", "admin.label.contact_info": "Liên lạc/QR", "admin.label.possible_minor": "Nghi vị thành niên", "admin.label.different_person": "Nghi người khác", "admin.label.celebrity_or_stock": "Nghi người nổi tiếng/ảnh mạng", "admin.label.screenshot_or_generated": "Chụp màn hình/AI", "admin.label.no_person": "Không có người", "admin.label.face_not_visible": "Không thấy mặt", "admin.label.multiple_people": "Nhiều người",
    "me.adminPricing": "Chính sách giá (quản trị viên)", "pricing.title": "Chính sách vận hành", "pricing.subtitle": "3 chính sách · duyệt phiên bản · phân bổ theo thị trường", "pricing.policy.A": "A · SODAM cơ bản", "pricing.policy.B": "B · Daytalk cải tiến", "pricing.policy.C": "C · Giống Daytalk", "pricing.desc.A": "Gói thuê bao + vật phẩm. Trò chuyện sau khi ghép đôi miễn phí.", "pricing.desc.B": "Nạp Dam. Người mở cuộc trò chuyện trả cho mỗi lượt có trả lời, có giới hạn theo ngày và tổng mỗi phòng. Người nhận miễn phí.", "pricing.desc.C": "Nạp Pin. Giới tính trả phí trả cho mỗi tin nhắn, giới tính tích điểm nhận điểm. Không quy đổi tiền mặt.", "pricing.users": "Người dùng", "pricing.payers": "Người trả phí 28 ngày", "pricing.refunds": "Tỉ lệ hoàn tiền 28 ngày ({r}/{n})", "pricing.active": "Đang áp dụng v{v}", "pricing.noActive": "Chưa có phiên bản áp dụng — tạo bản nháp với số liệu thực đo rồi xin duyệt", "pricing.locked": "Đã khóa · {n}/2 cổng", "pricing.unlocked": "Đã duyệt 2/2 cổng", "pricing.genders": "Giới tính trả phí: nam · Giới tính tích điểm: nữ (cố định, chỉ dùng trong chính sách C)", "pricing.status.draft": "Chờ duyệt", "pricing.status.scheduled": "Áp dụng từ {date}", "pricing.approve": "Duyệt", "pricing.reject": "Từ chối", "pricing.withdraw": "Rút bản nháp", "pricing.ownDraft": "Bản nháp bạn tạo phải do quản trị viên khác duyệt.", "pricing.approveConfirm": "Duyệt v{v}? Giá trị đã duyệt không sửa được; muốn đổi phải tạo phiên bản mới.", "pricing.rejectConfirm": "Từ chối bản nháp v{v}?", "pricing.noticeConfirm": "Thay đổi này bất lợi cho người dùng. Lên lịch áp dụng từ {date} sau 7 ngày thông báo trước?", "pricing.newDraft": "Tạo bản nháp mới", "pricing.draftTitle": "Bản nháp phiên bản mới", "pricing.draftFrom": "Bắt đầu từ giá trị đang áp dụng. Sau khi lưu sẽ chờ quản trị viên khác duyệt.", "pricing.blankUnlimited": "để trống = không giới hạn", "pricing.measure": "cần thực đo", "pricing.note": "Lý do thay đổi (lưu vào nhật ký)", "pricing.createDraft": "Lưu bản nháp", "pricing.guardrail": "Rào chắn: nếu tỉ lệ hoàn tiền 14 ngày từ 2% trở lên, phân bổ mới cho B·C tự động dừng và báo qua Slack.", "pricing.rules": "Tỉ lệ phân bổ người dùng mới theo thị trường", "pricing.rulesNote": "Chỉ áp dụng cho người vừa xác minh danh tính. Người đã được phân bổ và các phòng đang trò chuyện không đổi. Phần còn lại là A.", "pricing.shareA": "A {n}%", "pricing.optIn": "Cho người dùng hiện tại tự chọn A↔B", "pricing.optInShort": "Chọn A↔B", "pricing.save": "Lưu", "pricing.gates": "Cổng của chính sách C", "pricing.cLockedHint": "Chỉ tăng tỉ lệ C khỏi 0% khi cả hai cổng đã duyệt và có phiên bản áp dụng. Hủy một cổng sẽ đưa tỉ lệ C mới của mọi thị trường về 0%.", "pricing.gate.legal": "Rà soát pháp lý (thu phí khác nhau theo giới tính, tích điểm)", "pricing.gate.store": "Xác nhận chính sách cửa hàng (App Store·Google Play)", "pricing.gateApproved": "Đã duyệt", "pricing.gatePending": "Chưa duyệt", "pricing.gateNote": "Ghi chú căn cứ (bắt buộc · vị trí tài liệu rà soát)", "pricing.gateApprove": "Duyệt cổng", "pricing.gateRevoke": "Hủy duyệt", "pricing.revokeConfirm": "Hủy duyệt sẽ đưa tỉ lệ C mới của mọi thị trường về 0%. Người đã ở C vẫn giữ nguyên.", "pricing.audit": "Nhật ký thay đổi", "pricing.auditEmpty": "Chưa có nhật ký.", "pricing.system": "Hệ thống", "pricing.me": "Tôi", "pricing.action.draft_created": "Tạo bản nháp", "pricing.action.version_approved": "Duyệt phiên bản", "pricing.action.version_rejected": "Từ chối bản nháp", "pricing.action.rule_changed": "Đổi tỉ lệ phân bổ", "pricing.action.gate_approved": "Duyệt cổng", "pricing.action.gate_revoked": "Hủy cổng", "pricing.action.guardrail_stop": "Rào chắn tự dừng", "pricing.err.four_eyes": "Không thể tự duyệt bản nháp của mình. Hãy nhờ quản trị viên khác.", "pricing.err.notice_7d": "Thay đổi bất lợi cho người dùng chỉ áp dụng được sau 7 ngày.", "pricing.err.gates_closed": "Cần duyệt cả hai cổng C mới tăng được tỉ lệ C.", "pricing.err.no_active_version": "Chính sách này chưa có phiên bản áp dụng nên chưa phân bổ được.", "pricing.err.note_required": "Hãy nhập ghi chú căn cứ.", "pricing.err.invalid": "Hãy kiểm tra giá trị '{field}'.", "pricing.err.missing": "Hãy nhập giá trị '{field}'.", "pricing.err.share": "B + C tối đa 100%", "pricing.err.unknown": "Không lưu được. Hãy thử lại.", "pricing.param.free_daily_picks": "Gợi ý/ngày miễn phí (người)", "pricing.param.paid_daily_picks": "Gợi ý/ngày thuê bao (người)", "pricing.param.free_daily_translations": "Dịch/ngày miễn phí (lần)", "pricing.param.turn_cost": "1 lượt trả lời (Dam)", "pricing.param.daily_cap": "Giới hạn ngày/phòng (Dam)", "pricing.param.lifetime_cap": "Giới hạn tổng/phòng (Dam)", "pricing.param.free_window_hours": "Miễn phí sau ghép đôi (giờ)", "pricing.param.hold_release_hours": "Hoàn khi không trả lời (giờ)", "pricing.param.opener_cost": "Tin chào (Dam)", "pricing.param.opener_refund_hours": "Hoàn tin chào chưa nhận (giờ)", "pricing.param.signup_bonus": "Tặng khi đăng ký", "pricing.param.daily_reward": "Điểm danh (Dam)", "pricing.param.daily_picks": "Gợi ý/ngày (người)", "pricing.param.daily_translations": "Dịch/ngày (lần)", "pricing.param.message_cost": "1 tin nhắn (Pin)", "pricing.param.point_rate_pct": "Tỉ lệ tích điểm (%)",
    "me.title": "Tôi", "me.plan": "Gói của bạn", "me.verified": "Đã xác minh danh tính · Trên 19 tuổi", "me.signOut": "Đăng xuất",
    "me.items": "Vật phẩm", "me.openers": "Lượt chào", "me.boosts": "Boost", "me.count": "{n}",
    "me.pricing": "Bảng giá", "me.current": "Đang dùng", "me.perMonth": "{price}/tháng", "me.bundle": "{n} lượt · {price}",
    "me.pricingNote": "Mọi người cùng một mức giá, bất kể giới tính hay quốc tịch. Nhắn tin sau khi kết nối không tính phí.",
    "me.currencyNote": "Giá hiển thị theo bảng giá gốc (KRW). Khi thanh toán, App Store / Google Play quy đổi sang VND.",
    "me.storeSoon": "Có thể mua sau khi kết nối thanh toán qua cửa hàng.",
    "me.language": "Ngôn ngữ ứng dụng", "me.translate": "Tự động hiện bản dịch", "me.safety": "Trung tâm an toàn",
    "ent.picks": "Gợi ý mỗi ngày", "ent.picksVal": "{n} người", "ent.translations": "Dịch tự động",
    "ent.translationsVal": "{limit} lượt/ngày · hôm nay {used}", "ent.unlimited": "Không giới hạn",
    "ent.seeLikes": "Xem ai đã thích bạn", "ent.countOnly": "Chỉ xem số lượng", "ent.yes": "Có",
    "ent.readReceipts": "Trạng thái đã xem", "ent.fromPlus": "Từ gói Plus", "ent.coach": "Huấn luyện viên AI", "ent.fromPremium": "Premium",
    "ent.messages": "Nhắn tin sau kết nối", "ent.messagesVal": "Miễn phí · Không giới hạn",
    "plan.free": "5 gợi ý/ngày · 30 lượt dịch/ngày · Nhắn tin miễn phí",
    "plan.plus": "15 gợi ý/ngày · Dịch không giới hạn · Xem ai thích bạn · Đã xem",
    "plan.premium": "Toàn bộ Plus · Bộ lọc nâng cao · Huấn luyện viên AI · Boost hằng tuần",
    "chat.placeholder": "Nhập tin nhắn", "chat.send": "Gửi", "chat.original": "Bản gốc", "chat.back": "Quay lại",
    "chat.more": "Báo cáo và chặn", "chat.translateOn": "Dịch", "chat.translateOff": "Bản gốc",
    "chat.translated": "Bản dịch", "chat.translating": "Đang dịch…", "chat.note": "Ghi chú văn hóa", "chat.read": "Đã xem",
    "chat.openerTag": "Lời chào trước khi kết nối", "chat.matchedNote": "Kết nối ngày {date} · Nhắn tin miễn phí",
    "chat.firstHint": "Hãy gửi tin nhắn đầu tiên. Người ấy sẽ đọc bằng ngôn ngữ của mình.",
    "chat.local": "Giờ địa phương {time}", "chat.quotaFree": "Đã dịch hôm nay {used}/{limit} · Nhắn tin miễn phí",
    "chat.quotaUnlimited": "Dịch không giới hạn · Nhắn tin miễn phí",
    "chat.report": "Báo cáo", "chat.block": "Chặn", "chat.reported": "Đã nhận báo cáo. Đoạn chat được lưu làm bằng chứng.",
    "chat.closed": "Cuộc trò chuyện đã kết thúc.", "chat.restrictedShort": "Tài khoản bị hạn chế", "chat.restrictedTitle": "Tài khoản của người này đã bị hạn chế", "chat.restrictedBody": "Theo chính sách của SODAM, tài khoản này đã bị hạn chế nên không thể nhắn tin tiếp.", "chat.restrictedSafety": "Nếu đã hẹn gặp, hãy hủy cuộc hẹn. Nếu bạn bị đòi tiền, ảnh, thông tin liên lạc hoặc gặp điều khó chịu, hãy báo cáo. Người kia sẽ không biết bạn đã báo cáo.", "chat.quota": "Bạn đã dùng hết 30 lượt dịch miễn phí hôm nay. Bạn vẫn nhắn tin miễn phí.",
    "safety.title": "Cảnh báo an toàn", "safety.onlyYou": "Chỉ bạn nhìn thấy cảnh báo này", "safety.ok": "Đã hiểu",
    "report.title": "Báo cáo {name}", "report.desc": "Lịch sử trò chuyện tại thời điểm báo cáo sẽ được lưu làm bằng chứng. Người ấy sẽ không được thông báo.",
    "report.submit": "Báo cáo và chặn", "report.done": "Đã gửi báo cáo",
    "report.doneSub": "Người ấy đã bị chặn và không thể thấy bạn nữa. Chúng tôi sẽ xem xét và thông báo kết quả.",
    "report.spam": "Spam, quảng cáo", "report.scam": "Đòi tiền, lừa đảo", "report.sexual": "Nội dung tình dục", "report.harassment": "Quấy rối, xúc phạm",
    "report.underage": "Nghi là trẻ vị thành niên", "report.fake_profile": "Hồ sơ giả", "report.other": "Khác",
    "opener.title": "Thích kèm lời chào", "opener.desc": "Bạn có thể gửi kèm 1 tin nhắn trước khi kết nối. Sẽ dùng 1 lượt chào.",
    "opener.field": "Lời chào của bạn", "opener.after": "Khi kết nối, lời chào này sẽ là tin nhắn đầu tiên và được dịch sang ngôn ngữ của người ấy.",
    "opener.balance": "Còn {n} lượt chào", "opener.send": "Gửi kèm lượt thích",
    "opener.none": "Bạn đã hết lượt chào. Có thể mua sau khi kết nối thanh toán qua cửa hàng.",
    "match.title": "Hai bạn đã thích nhau!", "match.sub": "Giờ bạn có thể trò chuyện với {name}. Tin nhắn được tự động dịch sang ngôn ngữ của mỗi người, và nhắn tin luôn miễn phí.",
    "match.cta": "Bắt đầu trò chuyện",
  },
  en: {
    "brand.eyebrow": "SODAM",
    "photos.title": "My photos {n}/{max}", "photos.add": "Add photo", "photos.main": "Main", "photos.pending": "In review", "photos.rejected": "Rejected", "photos.delete": "Delete", "photos.deleteConfirm": "Delete this photo?", "photos.uploadFailed": "Couldn't upload the photo. Please try again later.", "photos.tooLarge": "The photo is too large (max 10MB).", "photos.hint": "Your first photo is your main photo. New photos are shown to others after review. Location data is removed before upload.",
    "common.cancel": "Cancel", "common.close": "Close", "common.later": "Later",
    "tabs.today": "Picks", "tabs.explore": "Explore", "tabs.chats": "Chats", "tabs.likes": "Likes", "tabs.me": "Me",
    "auth.title": "Only verified people.\nTakes a minute.", "auth.testAccounts": "Quick sign-in with a test account (test build only)", "auth.testOnly": "The test server has no identity verification, so email sign-up is turned off. Pick an account below.",
    "auth.email": "Email", "auth.sendCode": "Get code", "auth.code": "6-digit code", "auth.verify": "Verify",
    "verify.title": "Verify your identity", "verify.body": "Adults 19+ only. ID and selfie images are deleted right after verification.",
    "verify.kr": "Korean phone verification", "verify.vn": "Vietnamese ID check", "verify.done": "Verified",
    "profile.title": "Create your profile", "profile.nickname": "Nickname", "profile.birthYear": "Birth year",
    "profile.gender": "Gender", "profile.intents": "Looking for", "profile.save": "Start",
    "profile.verified": "Verified", "profile.interests": "Interests", "profile.common": "Shared",
    "profile.native": "Native", "profile.learning": "Learning", "profile.noPhoto": "Photo under review", "profile.photoCount": "Photo {n}/{total}", "profile.photoOf": "Photo of {name}, {n} of {total}", "profile.bioTranslated": "Auto-translated", "profile.bioOriginal": "Original", "profile.showOriginal": "Show original", "profile.showTranslation": "Show translation",
    "country.KR": "Korea", "country.VN": "Vietnam", "country.JP": "Japan",
    "today.title": "Today's picks", "today.sub": "New picks daily at {time}",
    "today.empty": "We're preparing today's picks. Check back tomorrow morning.",
    "today.doneTitle": "You've seen all of today's picks", "today.doneSub": "New picks arrive tomorrow at {time}.",
    "today.like": "Like", "today.skip": "Pass", "today.opener": "Say hi",
    "today.likedSent": "Like sent to {name}", "today.likedWait": "A chat opens when they like you back.",
    "explore.title": "Explore", "explore.sub": "Only verified members are shown", "explore.all": "All",
    "explore.advanced": "Advanced filters · Premium", "explore.empty": "No one matches yet.",
    "chats.title": "Chats", "chats.sub": "Messaging after a match is free and unlimited",
    "chats.empty": "A chat appears here when you both like each other. There are no random chats.", "chats.emptyTitle": "No chats yet",
    "chats.you": "You: ", "chats.newMatch": "New match · Say hi first",
    "chats.foot": "Chats open only with people you both liked. Messages are preserved as evidence when you report.",
    "likes.title": "Likes", "likes.received": "People who liked you", "likes.sent": "You liked", "likes.countUnit": "",
    "likes.upsell": "See who liked you with Plus. Once you like each other, messaging is always free.",
    "likes.unlock": "See them with Plus · {price}", "likes.matched": "Matched", "likes.waiting": "Waiting",
    "likes.noSent": "You haven't liked anyone yet.", "likes.noReceived": "No likes yet.",
    "likes.likeBack": "Like back", "likes.chat": "Chat", "likes.openerTag": "Hello message",
    "photos.rejectedItem": "Photo {n}: {reason}", "photos.rejectedHint": "Rejected photos aren't shown to anyone. Delete it and add a different photo.", "photos.reason.explicit": "It contains nudity or sexual content", "photos.reason.violent_or_hateful": "It contains violent or hateful content", "photos.reason.contact_info": "Contact details are visible (phone number, messenger ID, QR code)", "photos.reason.face_not_visible": "Your face isn't clearly visible", "photos.reason.multiple_people": "There are several people, so it's unclear which one is you", "photos.reason.screenshot_or_generated": "Screenshots and AI-generated images aren't allowed", "photos.reason.policy": "This photo doesn't meet SODAM's policies", "me.admin": "Photo review (admin)", "admin.title": "Photo review", "admin.eyebrow": "Admin", "admin.summary": "{n} waiting · {late} overdue", "admin.empty": "No photos to review.", "admin.forbidden": "Only admins can see this.", "admin.back": "Back", "admin.refresh": "Refresh", "admin.approve": "Approve", "admin.reject": "Reject", "admin.cancel": "Cancel", "admin.pickReason": "Rejection reason (shown to the user)", "admin.policyNote": "For a possible minor or someone else's photo, choose 'policy'. The specific reason isn't shown to the user.", "admin.ai": "AI assessment", "admin.refs": "Their approved photos", "admin.noRefs": "No approved photos to compare", "admin.waiting": "Waiting {time}", "admin.late": "Over {limit} target", "admin.minutes": "{n} min", "admin.hours": "{n} h", "admin.failed": "Couldn't save: {msg}", "admin.suspend": "Reject + suspend account", "admin.suspendNote": "If they appear to be a minor, suspend the account. It stays suspended until the team re-checks their identity verification, and is recorded in sanction history.", "me.adminAccounts": "Suspended accounts (admin)", "accounts.title": "Suspended accounts", "accounts.summary": "{n} awaiting identity re-check", "accounts.empty": "No suspended accounts to review.", "accounts.suspendedAt": "Suspended {time} ago", "accounts.reason": "Reason", "accounts.verification": "Identity check", "accounts.noVerification": "No passed verification", "accounts.birthYear": "Born {year} ({age}+)", "accounts.rejected": "{n} rejected photo(s)", "accounts.note": "Note on your decision (saved in sanction history)", "accounts.reinstate": "Adult confirmed · Lift suspension", "accounts.ban": "Minor confirmed · Ban permanently", "accounts.reinstateConfirm": "Has the identity check confirmed they are an adult? Lifting the suspension restores access immediately.", "accounts.banConfirm": "Confirm they are a minor and ban permanently? Photos, messages and profile are deleted automatically after 30 days.", "accounts.retention": "After a permanent ban, data is kept for 30 days for law-enforcement requests, then photos, messages and profile are deleted automatically. Only the verification hash (to block re-registration) and sanction history remain.", "accounts.reason.underage_suspected_photo": "Possible minor (photo)", "accounts.method.kr_phone": "Phone identity check", "accounts.method.passport_ekyc": "ID eKYC", "admin.suspendConfirm": "Reject this photo and suspend the account? They won't be able to use the app.", "suspended.title": "Your account is restricted", "suspended.body": "We've paused your account while we check it against our policies. Until the team has finished, your profile isn't shown to anyone and you can't chat.", "suspended.contact": "Contact: hello@sodam.io", "admin.label.nudity": "Nudity", "admin.label.sexual": "Sexual", "admin.label.violence_gore": "Violence", "admin.label.hate_symbol": "Hate symbol", "admin.label.contact_info": "Contact/QR", "admin.label.possible_minor": "Possible minor", "admin.label.different_person": "Different person?", "admin.label.celebrity_or_stock": "Celebrity/stock?", "admin.label.screenshot_or_generated": "Screenshot/AI", "admin.label.no_person": "No person", "admin.label.face_not_visible": "Face hidden", "admin.label.multiple_people": "Several people",
    "me.adminPricing": "Pricing policies (admin)", "pricing.title": "Pricing policies", "pricing.subtitle": "3 policies · version approval · per-market assignment", "pricing.policy.A": "A · SODAM standard", "pricing.policy.B": "B · Daytalk improved", "pricing.policy.C": "C · Daytalk identical", "pricing.desc.A": "Subscriptions + items. Chatting after a match is free.", "pricing.desc.B": "Dam top-ups. Whoever opened the chat pays per answered turn, with daily and lifetime caps per room. The receiver pays nothing.", "pricing.desc.C": "Pin top-ups. The paying gender pays per message, the earning gender gets points. No cash-out.", "pricing.users": "Assigned users", "pricing.payers": "Payers (28d)", "pricing.refunds": "Refund rate 28d ({r}/{n})", "pricing.active": "Live v{v}", "pricing.noActive": "No live version — create a draft with measured values and get it approved", "pricing.locked": "Locked · {n}/2 gates", "pricing.unlocked": "2/2 gates approved", "pricing.genders": "Paying gender: male · Earning gender: female (fixed, used only in policy C)", "pricing.status.draft": "Awaiting approval", "pricing.status.scheduled": "Scheduled for {date}", "pricing.approve": "Approve", "pricing.reject": "Reject", "pricing.withdraw": "Withdraw draft", "pricing.ownDraft": "Another admin must approve a draft you created.", "pricing.approveConfirm": "Approve v{v}? Approved values can't be edited; changes need a new version.", "pricing.rejectConfirm": "Reject draft v{v}?", "pricing.noticeConfirm": "This change is worse for users. Schedule it for {date}, after 7 days' notice?", "pricing.newDraft": "New version draft", "pricing.draftTitle": "New version draft", "pricing.draftFrom": "Starts from the live values. Once saved it waits for another admin's approval.", "pricing.blankUnlimited": "blank = unlimited", "pricing.measure": "measure first", "pricing.note": "Reason for change (kept in the audit log)", "pricing.createDraft": "Save draft", "pricing.guardrail": "Guardrail: if the 14-day refund rate reaches 2%, new B/C assignment stops automatically and Slack is alerted.", "pricing.rules": "New-user assignment by market", "pricing.rulesNote": "Applies only to newly verified users. Existing assignments and ongoing chat rooms never change. The remainder gets A.", "pricing.shareA": "A {n}%", "pricing.optIn": "Let existing users choose A↔B", "pricing.optInShort": "A↔B choice", "pricing.save": "Save", "pricing.gates": "Policy C gates", "pricing.cLockedHint": "C can rise above 0% only when both gates are approved and a version is live. Revoking either sets C to 0% in every market.", "pricing.gate.legal": "Legal review (gender-based pricing, points)", "pricing.gate.store": "Store policy check (App Store, Google Play)", "pricing.gateApproved": "Approved", "pricing.gatePending": "Not approved", "pricing.gateNote": "Evidence note (required · where the review lives)", "pricing.gateApprove": "Approve gate", "pricing.gateRevoke": "Revoke", "pricing.revokeConfirm": "Revoking sets new C assignment to 0% in every market. Users already on C stay on C.", "pricing.audit": "Audit log", "pricing.auditEmpty": "No entries yet.", "pricing.system": "System", "pricing.me": "Me", "pricing.action.draft_created": "Draft created", "pricing.action.version_approved": "Version approved", "pricing.action.version_rejected": "Draft rejected", "pricing.action.rule_changed": "Assignment changed", "pricing.action.gate_approved": "Gate approved", "pricing.action.gate_revoked": "Gate revoked", "pricing.action.guardrail_stop": "Guardrail stop", "pricing.err.four_eyes": "You can't approve your own draft. Ask another admin.", "pricing.err.notice_7d": "Changes that are worse for users can take effect only after 7 days.", "pricing.err.gates_closed": "Both C gates must be approved before raising C.", "pricing.err.no_active_version": "This policy has no live version, so it can't be assigned.", "pricing.err.note_required": "Enter an evidence note.", "pricing.err.invalid": "Check the value of '{field}'.", "pricing.err.missing": "Enter a value for '{field}'.", "pricing.err.share": "B + C must be ≤ 100%", "pricing.err.unknown": "Couldn't save. Please try again.", "pricing.param.free_daily_picks": "Free daily picks", "pricing.param.paid_daily_picks": "Subscriber daily picks", "pricing.param.free_daily_translations": "Free daily translations", "pricing.param.turn_cost": "Per answered turn (Dam)", "pricing.param.daily_cap": "Daily cap per room (Dam)", "pricing.param.lifetime_cap": "Lifetime cap per room (Dam)", "pricing.param.free_window_hours": "Free after match (h)", "pricing.param.hold_release_hours": "Refund if unanswered (h)", "pricing.param.opener_cost": "Hello message (Dam)", "pricing.param.opener_refund_hours": "Refund unaccepted hello (h)", "pricing.param.signup_bonus": "Sign-up grant", "pricing.param.daily_reward": "Daily check-in (Dam)", "pricing.param.daily_picks": "Daily picks", "pricing.param.daily_translations": "Daily translations", "pricing.param.message_cost": "Per message (Pin)", "pricing.param.point_rate_pct": "Points rate (%)",
    "me.title": "Me", "me.plan": "Your plan", "me.verified": "Identity verified · 19+", "me.signOut": "Sign out",
    "me.items": "Items", "me.openers": "Hello messages", "me.boosts": "Boosts", "me.count": "{n}",
    "me.pricing": "Plans", "me.current": "Current", "me.perMonth": "{price}/mo", "me.bundle": "{n} for {price}",
    "me.pricingNote": "Everyone pays the same, regardless of gender or nationality. Messaging after a match is never charged.",
    "me.currencyNote": "Prices are listed in KRW. The App Store / Google Play converts them to your currency at checkout.",
    "me.storeSoon": "Available once store payments are connected.",
    "me.language": "App language", "me.translate": "Show translations", "me.safety": "Safety center",
    "ent.picks": "Daily picks", "ent.picksVal": "{n} a day", "ent.translations": "Auto-translation",
    "ent.translationsVal": "{limit} a day · {used} today", "ent.unlimited": "Unlimited",
    "ent.seeLikes": "Who liked you", "ent.countOnly": "Count only", "ent.yes": "Included",
    "ent.readReceipts": "Read receipts", "ent.fromPlus": "Plus and up", "ent.coach": "AI conversation coach", "ent.fromPremium": "Premium",
    "ent.messages": "Messaging after a match", "ent.messagesVal": "Free · Unlimited",
    "plan.free": "5 picks/day · 30 translations/day · Free messaging",
    "plan.plus": "15 picks/day · Unlimited translation · Who liked you · Read receipts",
    "plan.premium": "All of Plus · Advanced filters · AI coach · Weekly boost",
    "chat.placeholder": "Message", "chat.send": "Send", "chat.original": "Original", "chat.back": "Back",
    "chat.more": "Report and block", "chat.translateOn": "Translate", "chat.translateOff": "Original",
    "chat.translated": "Translation", "chat.translating": "Translating…", "chat.note": "Culture note", "chat.read": "Read",
    "chat.openerTag": "Hello message before matching", "chat.matchedNote": "Matched on {date} · Messaging is free",
    "chat.firstHint": "Send the first message. They'll read it in their own language.",
    "chat.local": "Local {time}", "chat.quotaFree": "Translations today {used}/{limit} · Messaging is free",
    "chat.quotaUnlimited": "Unlimited translation · Messaging is free",
    "chat.report": "Report", "chat.block": "Block", "chat.reported": "Report received. The conversation is preserved as evidence.",
    "chat.closed": "This conversation has ended.", "chat.restrictedShort": "This account is restricted", "chat.restrictedTitle": "This person's account has been restricted", "chat.restrictedBody": "Under SODAM's policies this account is restricted, so you can no longer exchange messages.", "chat.restrictedSafety": "If you planned to meet, please cancel. If you were asked for money, photos or contact details, or anything made you uncomfortable, please report it. They won't know you reported.", "chat.quota": "You've used today's 30 free translations. Messaging stays free.",
    "safety.title": "Safety notice", "safety.onlyYou": "Only you can see this notice", "safety.ok": "Got it",
    "report.title": "Report {name}", "report.desc": "The conversation at the time of reporting is preserved as evidence. They won't be notified.",
    "report.submit": "Report and block", "report.done": "Report received",
    "report.doneSub": "They're blocked and can no longer see you. We'll review it and let you know.",
    "report.spam": "Spam or ads", "report.scam": "Asking for money / scam", "report.sexual": "Sexual content", "report.harassment": "Harassment or abuse",
    "report.underage": "May be under 19", "report.fake_profile": "Fake profile", "report.other": "Other",
    "opener.title": "Like with a hello", "opener.desc": "Send one message along with your like, before they accept. Uses 1 hello message.",
    "opener.field": "Your message", "opener.after": "If you match, this becomes the first message in your chat, translated into their language.",
    "opener.balance": "{n} hello messages left", "opener.send": "Send with like",
    "opener.none": "You're out of hello messages. You can buy more once store payments are connected.",
    "match.title": "It's mutual!", "match.sub": "You can now chat with {name}. Messages are translated into each other's language, and chatting is always free.",
    "match.cta": "Start chatting",
  },
} as const;

export type StringKey = keyof (typeof strings)["ko"];

export const locale: UiLocale = (() => {
  const code = getLocales()[0]?.languageCode;
  return isUiLocale(code) ? code : DEFAULT_LOCALE;
})();

const BCP47: Record<UiLocale, string> = { ko: "ko-KR", vi: "vi-VN", en: "en-US" };

export function t(key: StringKey): string {
  return strings[locale][key] ?? strings.ko[key];
}

/** {name} 같은 자리표시자를 채운다 */
export function tf(key: StringKey, vars: Record<string, string | number>): string {
  return t(key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

/** 국가 → 표준 시간대. 대화방 헤더의 '상대 현지 시각'에 쓴다 */
const TIME_ZONES: Record<string, string> = { KR: "Asia/Seoul", VN: "Asia/Ho_Chi_Minh", JP: "Asia/Tokyo" };

export const GENDER_LABELS: Record<"female" | "male" | "nonbinary", Record<UiLocale, string>> = {
  female: { ko: "여성", vi: "Nữ", en: "Female" },
  male: { ko: "남성", vi: "Nam", en: "Male" },
  nonbinary: { ko: "논바이너리", vi: "Phi nhị nguyên", en: "Non-binary" },
};

export function genderName(g: string): string {
  return GENDER_LABELS[g as keyof typeof GENDER_LABELS]?.[locale] ?? g;
}

export function countryName(code: string): string {
  const key = `country.${code}` as StringKey;
  return key in strings.ko ? t(key) : code;
}

export function formatTime(date: Date | string | number, timeZone?: string): string {
  return new Date(date).toLocaleTimeString(BCP47[locale], { hour: "2-digit", minute: "2-digit", hour12: false, timeZone });
}

export function formatDate(date: Date | string | number): string {
  return new Date(date).toLocaleDateString(BCP47[locale], { month: "long", day: "numeric" });
}

export function localTimeIn(country: string, at: number): string | null {
  const tz = TIME_ZONES[country];
  return tz ? formatTime(at, tz) : null;
}

/** 오늘의 추천 생성 시각(pg_cron 20:00 UTC = 05:00 KST)을 기기 시간대로 */
export function picksRefreshTime(): string {
  return formatTime(Date.UTC(2026, 0, 1, 20, 0));
}

/** 가격은 원화 기준(plans.ts). 표기만 언어별로 다르게 */
export function formatKrw(amount: number): string {
  if (locale === "ko") return `${amount.toLocaleString("ko-KR")}원`;
  if (locale === "vi") return `${amount.toLocaleString("vi-VN")} ₩`;
  return `₩${amount.toLocaleString("en-US")}`;
}
