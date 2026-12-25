import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ReceiptOcrResult {
  date: string | null;
  amount: number | null;
  category: string;
  sub_type: string;
  vendor: string;
  route: string | null;
  detail: string | null;
}

export async function extractReceiptData(
  base64Image: string,
  mimeType: string
): Promise<ReceiptOcrResult> {
  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: `당신은 한국어 영수증/거래내역서/승차권 이미지에서 데이터를 추출하는 전문가입니다.
이미지를 분석하여 아래 JSON 형식으로 정확하게 추출하세요.

{
  "date": "YYYY-MM-DD (이용일자/거래일자, 결제일이 아님)",
  "amount": 숫자 (총 결제금액, 원 단위, 쉼표 제거),
  "category": "교통" | "숙박" | "식비" | "기타",
  "sub_type": "KTX" | "시외버스" | "택시" | "숙박" | "기타",
  "vendor": "판매자/상호명",
  "route": "출발지 → 도착지 (교통의 경우)",
  "detail": "열차번호, 숙소명 등 추가 정보"
}

주의사항:
- 날짜는 반드시 이용일자를 추출 (발행일시나 결제일이 아님)
- 금액은 순수 숫자만 (44600, not "44,600원")
- 금액은 모든 요금을 합산한 총액이어야 함. 택시의 경우 운행 요금 + 부가서비스 요금(블루파트너스 이용료, 호출료 등)을 모두 합산
- 숙박의 경우 route는 null, detail에 숙소명
- 택시의 경우 route에 출발→도착 기재, detail에 차량번호
- JSON만 반환, 다른 텍스트 없이`,
      },
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${base64Image}`,
            },
          },
        ],
      },
    ],
    max_tokens: 500,
    temperature: 0,
  });

  const content = response.choices[0]?.message?.content ?? "{}";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("OCR 결과에서 JSON을 추출할 수 없습니다");

  return JSON.parse(jsonMatch[0]) as ReceiptOcrResult;
}
