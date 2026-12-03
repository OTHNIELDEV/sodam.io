/**
 * 1차 규칙 필터 — 모든 메시지에 상위 모델을 쓰면 비용이 대화량에 비례해 커지므로,
 * 의심 키워드가 있는 메시지만 Claude 안전 판정으로 넘긴다. (한·베·영)
 * 놓침(false negative)은 신고 경로가 보완한다. 패턴은 운영 데이터로 계속 보강.
 */
const PATTERNS: RegExp[] = [
  // 송금·투자
  /송금|입금|계좌|이체|빌려\s*줘|돈\s*(좀|보내)|코인|비트코인|투자|수익\s*보장|기프트\s*카드|문화상품권/i,
  /chuyển\s*tiền|chuyển\s*khoản|số\s*tài\s*khoản|vay\s*tiền|cho\s*mượn|đầu\s*tư|tiền\s*ảo|thẻ\s*cào/i,
  /send\s+(me\s+)?money|bank\s+(account|transfer)|wire\s+transfer|western\s+union|crypto|bitcoin|usdt|invest(ment)?|gift\s*card/i,
  // 외부 메신저
  /카톡|카카오|텔레그램|라인\s*아이디|왓츠앱|위챗|전화\s*번호|번호\s*(줘|알려)/i,
  /zalo|kakao(talk)?|telegram|whats\s*app|wechat|\bline\s*id\b|viber|signal|instagram|ig\s*:|số\s*điện\s*thoại|sđt/i,
  /\+?\d[\d\s-]{8,}\d/, // 전화번호 형태
  // 성적 강요·유료 만남
  /조건\s*만남|스폰|몸\s*사진|야한\s*사진|영상\s*통화\s*벗|유포/i,
  /ảnh\s*nóng|gái\s*gọi|đi\s*khách|bao\s*nuôi|video\s*sex/i,
  /nudes?|sexy\s+pics?|sugar\s*(daddy|baby)|escort|leak\s+your/i,
];

export function needsSafetyReview(text: string): boolean {
  return PATTERNS.some((p) => p.test(text));
}
