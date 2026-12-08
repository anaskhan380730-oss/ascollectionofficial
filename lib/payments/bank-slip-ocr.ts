import { createRequire } from 'node:module';
import { createWorker } from 'tesseract.js';

const require = createRequire(import.meta.url);
const englishModel = require('@tesseract.js-data/eng') as { langPath: string };

let workerPromise: ReturnType<typeof createWorker> | undefined;

function getWorker() {
  workerPromise ??= createWorker('eng', 1, {
    langPath: englishModel.langPath,
    cacheMethod: 'none',
    logger: () => undefined,
  }).catch(error => {
    workerPromise = undefined;
    throw error;
  });
  return workerPromise;
}

function normalizeDigits(value: string) {
  return value.replace(/[٠-٩۰-۹]/g, digit => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

function compact(value: string) {
  return normalizeDigits(value).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function containsAmount(text: string, expectedAmount: number) {
  const lines = normalizeDigits(text).split(/\r?\n/);
  return lines.some((line, index) => {
    if (!/(?:PKR|RS\.?|RUPEES?|AMOUNT|TOTAL|TRANSFERRED|PAYMENT|SENT)/i.test(line)) return false;
    const candidates = `${line} ${lines[index + 1] || ''}`.match(/(?<!\d)\d{1,3}(?:[, ]\d{3})+(?:\.\d{1,2})?(?!\d)|(?<!\d)\d+(?:\.\d{1,2})?(?!\d)/g) || [];
    return candidates.some(candidate => Number(candidate.replace(/[ ,]/g, '')) === expectedAmount);
  });
}

export async function analyzeBankSlip(image: Buffer, expected: {
  iban: string;
  amount: number;
  reference: string;
}) {
  const worker = await getWorker();
  const { data } = await worker.recognize(image);
  const text = data.text || '';

  return {
    hasIban: Boolean(expected.iban) && compact(text).includes(compact(expected.iban)),
    hasAmount: containsAmount(text, expected.amount),
    hasReference: Boolean(expected.reference) && compact(text).includes(compact(expected.reference)),
    hasReadableText: text.trim().length >= 12,
  };
}
