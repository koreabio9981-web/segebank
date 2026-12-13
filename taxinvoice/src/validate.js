'use strict';

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}

const digitsOnly = (v) => String(v ?? '').replace(/[^0-9]/g, '');

// 사업자등록번호 검증(체크섬). 형식만 확인하며 휴·폐업 여부는 별도 조회 필요
function isValidCorpNum(value) {
  const d = digitsOnly(value);
  if (!/^\d{10}$/.test(d)) return false;
  const w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(d[i]) * w[i];
  sum += Math.floor((Number(d[8]) * 5) / 10);
  return (10 - (sum % 10)) % 10 === Number(d[9]);
}

function normalizeCorpNum(value, label = '사업자번호') {
  const d = digitsOnly(value);
  if (!isValidCorpNum(d)) throw new ValidationError(`${label}가 올바르지 않습니다: ${value}`);
  return d;
}

// 세액: 과세는 공급가액의 10%, 원 미만 절사(회사 정책에 맞게 세무사와 확정)
// 음수(수정세금계산서)는 절댓값 기준으로 절사: -10005 → -1000
function calcTax(supplyCost, taxType = '과세') {
  if (taxType !== '과세') return 0;
  const t = Math.sign(supplyCost) * Math.floor(Math.abs(supplyCost) * 0.1);
  return t === 0 ? 0 : t; // -0 방지
}

function isYmd(s) {
  if (!/^\d{8}$/.test(s || '')) return false;
  const y = +s.slice(0, 4), m = +s.slice(4, 6), d = +s.slice(6, 8);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function requireText(obj, key, label, max) {
  const v = typeof obj[key] === 'string' ? obj[key].trim() : '';
  if (!v) throw new ValidationError(`${label}을(를) 입력하세요.`);
  if (max && v.length > max) throw new ValidationError(`${label}은(는) ${max}자 이하여야 합니다.`);
  return v;
}

/**
 * 발급 요청 입력을 검증하고, 품목별 세액과 합계를 계산해 돌려줌
 * input: { sourceRef, writeDate, purposeType, taxType, buyer:{...}, items:[{itemName, qty, unitCost, supplyCost, tax?}] }
 * opts.allowNegative: 수정세금계산서용. 음수 금액 허용(합계 0원은 불가)
 */
function normalizeInvoiceInput(input, opts = {}) {
  const allowNegative = !!opts.allowNegative;
  if (!input || typeof input !== 'object') throw new ValidationError('요청 본문이 비어 있습니다.');
  const sourceRef = requireText(input, 'sourceRef', '원천 문서번호(sourceRef)', 100);
  const writeDate = String(input.writeDate || '');
  if (!isYmd(writeDate)) throw new ValidationError('작성일자(writeDate)는 YYYYMMDD 형식이어야 합니다.');
  const purposeType = input.purposeType || '영수';
  if (!['영수', '청구'].includes(purposeType)) throw new ValidationError('purposeType은 영수 또는 청구입니다.');
  const taxType = input.taxType || '과세';
  if (!['과세', '영세', '면세'].includes(taxType)) throw new ValidationError('taxType은 과세/영세/면세입니다.');
  if (taxType === '면세') {
    // 면세는 세금계산서가 아니라 '계산서' 발급 대상
    throw new ValidationError('면세 거래는 세금계산서가 아닌 계산서로 발급해야 합니다.');
  }

  const b = input.buyer || {};
  const buyerType = b.type || '사업자';
  if (buyerType !== '사업자') {
    throw new ValidationError('현재 버전은 사업자 대상 발급만 지원합니다.');
  }
  const buyer = {
    type: buyerType,
    corpNum: normalizeCorpNum(b.corpNum, '구매자 사업자번호'),
    corpName: requireText(b, 'corpName', '구매자 상호', 200),
    ceoName: requireText(b, 'ceoName', '구매자 대표자명', 100),
    addr: b.addr ? String(b.addr).slice(0, 300) : null,
    email: b.email ? String(b.email).trim() : null,
  };
  if (buyer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer.email)) {
    throw new ValidationError('구매자 이메일 형식이 올바르지 않습니다.');
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ValidationError('품목(items)이 1개 이상 필요합니다.');
  }
  if (input.items.length > 99) throw new ValidationError('품목은 99개까지 가능합니다.');

  const items = input.items.map((it, i) => {
    const supplyCost = Number(it.supplyCost);
    if (!Number.isSafeInteger(supplyCost) || (!allowNegative && supplyCost < 0)) {
      throw new ValidationError(allowNegative
        ? `${i + 1}번 품목의 공급가액은 정수(원)여야 합니다.`
        : `${i + 1}번 품목의 공급가액은 0 이상의 정수(원)여야 합니다.`);
    }
    const tax = it.tax === undefined ? calcTax(supplyCost, taxType) : Number(it.tax);
    if (!Number.isSafeInteger(tax) || (!allowNegative && tax < 0)) {
      throw new ValidationError(`${i + 1}번 품목의 세액이 올바르지 않습니다.`);
    }
    // 공급가액과 세액의 부호가 반대면 입력 실수
    if (supplyCost * tax < 0) throw new ValidationError(`${i + 1}번 품목의 공급가액과 세액 부호가 다릅니다.`);
    if (taxType === '영세' && tax !== 0) throw new ValidationError('영세율 거래의 세액은 0원이어야 합니다.');
    const purchaseDate = String(it.purchaseDate || writeDate);
    if (!isYmd(purchaseDate)) throw new ValidationError(`${i + 1}번 품목의 거래일자가 올바르지 않습니다.`);
    return {
      serialNum: i + 1,
      purchaseDate,
      itemName: requireText(it, 'itemName', `${i + 1}번 품목명`, 100),
      spec: it.spec ? String(it.spec).slice(0, 100) : null,
      qty: it.qty === undefined ? null : Number(it.qty),
      unitCost: it.unitCost === undefined ? null : Number(it.unitCost),
      supplyCost,
      tax,
    };
  });

  const supplyCost = items.reduce((s, it) => s + it.supplyCost, 0);
  const tax = items.reduce((s, it) => s + it.tax, 0);
  if (allowNegative ? supplyCost === 0 : supplyCost <= 0) {
    throw new ValidationError(allowNegative ? '공급가액 합계가 0원입니다.' : '공급가액 합계는 0원보다 커야 합니다.');
  }

  return {
    sourceRef, writeDate, purposeType, taxType, buyer, items, supplyCost, tax,
    remark: input.remark ? String(input.remark).slice(0, 150) : null,
  };
}

module.exports = { ValidationError, isValidCorpNum, normalizeCorpNum, calcTax, isYmd, normalizeInvoiceInput };
