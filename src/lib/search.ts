/** Казахские буквы и «ё» ищутся и с русской раскладки: «Касымов» находит «Қасымов». */
const SAME: Record<string, string> = {
  ё: "е",
  ә: "а",
  ғ: "г",
  қ: "к",
  ң: "н",
  ө: "о",
  ұ: "у",
  ү: "у",
  һ: "х",
  і: "и",
};

const plain = (text: string) => text.toLowerCase().replace(/[ёәғқңөұүһі]/g, (c) => SAME[c]);

/** Есть ли в тексте все слова запроса; порядок слов не важен. Пустой запрос подходит всему. */
export function matches(query: string, ...texts: (string | null | undefined)[]): boolean {
  const haystack = plain(texts.filter(Boolean).join(" "));
  return plain(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
