export const ENCOURAGING_QUOTES: string[] = [
  'Chúc bạn giữ tâm bình tĩnh, tuân thủ kỷ luật và gặp nhiều may mắn trong hôm nay.',
  'Thắng không kiêu, thua không vội — giữ vững kế hoạch đã khóa từ đầu phiên.',
  'Chúc mỗi quyết định của bạn đều nhẹ nhàng, tỉnh táo và biết dừng đúng lúc.',
  'Kỷ luật vốn là người bạn bền bỉ nhất; chúc bạn một ngày thuận lợi và sáng suốt.',
  'Đi chậm mà chắc, đủ mục tiêu là vui — chúc bạn luôn giữ được sự an tâm.',
];

export function getInitialQuoteIndex(): number {
  const day = new Date().getDate();
  return day % ENCOURAGING_QUOTES.length;
}
