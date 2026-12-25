import type { ExpenseItem, Receipt } from "./types";

interface MatchResult {
  expenseItemId: string;
  receiptId: string | null;
  status: "matched" | "mismatched" | "missing_receipt";
  amountMatch: boolean;
  dateMatch: boolean;
  amountDiff: number;
  notes: string;
}

function extractDateFromDescription(desc: string): string | null {
  // "08/26", "09/09", "11/8" 등의 패턴
  const match = desc.match(/(\d{1,2})[/.](\d{1,2})/);
  if (!match) return null;
  const month = match[1].padStart(2, "0");
  const day = match[2].padStart(2, "0");
  return `${month}-${day}`;
}

function extractCategoryFromDescription(desc: string): string {
  if (/KTX|기차|열차/.test(desc)) return "KTX";
  if (/숙박|숙소|호텔|HOTEL/.test(desc)) return "숙박";
  if (/택시/.test(desc)) return "택시";
  if (/버스|시외/.test(desc)) return "시외버스";
  return "기타";
}

export function matchExpenseItemsWithReceipts(
  items: ExpenseItem[],
  receipts: Receipt[]
): { matches: MatchResult[]; extraReceipts: string[] } {
  const matches: MatchResult[] = [];
  const usedReceiptIds = new Set<string>();

  for (const item of items) {
    const descCategory = extractCategoryFromDescription(item.description);
    const descDate = extractDateFromDescription(item.description);

    let bestMatch: Receipt | null = null;
    let bestScore = 0;

    for (const receipt of receipts) {
      if (usedReceiptIds.has(receipt.id)) continue;

      let score = 0;

      // 금액 일치 (가장 중요)
      if (receipt.amount === item.amount) score += 10;
      else if (
        receipt.amount &&
        Math.abs(receipt.amount - item.amount) <= 100
      ) {
        score += 5;
      }

      // 카테고리 일치
      if (receipt.sub_type === descCategory) score += 3;

      // 날짜 일치
      if (descDate && receipt.date) {
        const receiptMD = receipt.date.slice(5); // "MM-DD"
        if (receiptMD === descDate) score += 5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatch = receipt;
      }
    }

    if (bestMatch && bestScore >= 10) {
      usedReceiptIds.add(bestMatch.id);
      const amountMatch = bestMatch.amount === item.amount;
      const dateMatch = (() => {
        if (!descDate || !bestMatch.date) return false;
        return bestMatch.date.slice(5) === descDate;
      })();

      matches.push({
        expenseItemId: item.id,
        receiptId: bestMatch.id,
        status: amountMatch ? "matched" : "mismatched",
        amountMatch,
        dateMatch,
        amountDiff: (bestMatch.amount ?? 0) - item.amount,
        notes: amountMatch
          ? "금액 일치"
          : `금액 차이: ${((bestMatch.amount ?? 0) - item.amount).toLocaleString()}원`,
      });
    } else {
      matches.push({
        expenseItemId: item.id,
        receiptId: bestMatch?.id ?? null,
        status: bestMatch ? "mismatched" : "missing_receipt",
        amountMatch: false,
        dateMatch: false,
        amountDiff: bestMatch ? (bestMatch.amount ?? 0) - item.amount : 0,
        notes: bestMatch ? "매칭 신뢰도 낮음" : "영수증 누락",
      });
      if (bestMatch) usedReceiptIds.add(bestMatch.id);
    }
  }

  const extraReceipts = receipts
    .filter((r) => !usedReceiptIds.has(r.id))
    .map((r) => r.id);

  return { matches, extraReceipts };
}
