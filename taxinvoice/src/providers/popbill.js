'use strict';
// 팝빌(중계 사업자) 연동 어댑터
// 함수 이름과 인자는 popbill npm 1.64.2 소스로 확인함. 버전을 올리면 다시 확인할 것.
const popbill = require('popbill');

const KEY_TYPE = 'SELL'; // 매출(정발행) 문서

// 팝빌 상태코드 → 우리 상태. 코드표는 팝빌 개발 문서의 "세금계산서 상태코드"로 최종 확인 필요
function mapStateCode(stateCode) {
  const code = Number(stateCode);
  if (code === 303) return 'NTS_SENT';
  if (code === 304 || code === 305) return 'NTS_FAILED';
  if (code >= 600 && code < 700) return 'CANCELED';
  if (code >= 300 && code < 400) return 'ISSUED';
  return null; // 임시저장 등 발행 전 상태
}

function toPopbillInvoice(issuer, inv, items) {
  return {
    writeDate: inv.write_date,
    chargeDirection: '정과금',          // 과금 대상: 공급자
    issueType: '정발행',
    purposeType: inv.purpose_type,
    taxType: inv.tax_type,

    invoicerCorpNum: issuer.corp_num,
    invoicerMgtKey: inv.mgt_key,
    invoicerCorpName: issuer.corp_name,
    invoicerCEOName: issuer.ceo_name,
    invoicerAddr: issuer.addr || '',
    invoicerBizType: issuer.biz_type || '',
    invoicerBizClass: issuer.biz_class || '',
    invoicerContactName: issuer.contact_name || '',
    invoicerEmail: issuer.contact_email || '',

    invoiceeType: inv.buyer_type,
    invoiceeCorpNum: inv.buyer_corp_num,
    invoiceeCorpName: inv.buyer_corp_name,
    invoiceeCEOName: inv.buyer_ceo_name,
    invoiceeAddr: inv.buyer_addr || '',
    invoiceeEmail1: inv.buyer_email || '',

    supplyCostTotal: String(inv.supply_cost),
    taxTotal: String(inv.tax),
    totalAmount: String(Number(inv.supply_cost) + Number(inv.tax)),
    remark1: inv.remark || '',

    // 수정세금계산서일 때만 (필드명은 팝빌 테스트 환경에서 최종 확인)
    ...(inv.modify_code != null ? {
      modifyCode: Number(inv.modify_code),
      orgNTSConfirmNum: inv.org_nts_confirm_num,
    } : {}),

    detailList: items.map((it) => ({
      serialNum: it.serial_num,
      purchaseDT: it.purchase_date,
      itemName: it.item_name,
      spec: it.spec || '',
      qty: it.qty == null ? '' : String(Number(it.qty)), // DB NUMERIC '2.00' → '2'
      unitCost: it.unit_cost == null ? '' : String(it.unit_cost),
      supplyCost: String(it.supply_cost),
      tax: String(it.tax),
    })),
  };
}

// 콜백 방식 SDK를 Promise로 감싸고, 팝빌 오류를 표준 Error로 바꿈
function call(fn, ...args) {
  return new Promise((resolve, reject) => {
    fn(...args, resolve, (e) => {
      const err = new Error(`[팝빌 ${e && e.code}] ${e && e.message}`);
      err.providerCode = e && e.code;
      reject(err);
    });
  });
}

function createPopbillProvider({ linkId, secretKey, isTest }) {
  if (!linkId || !secretKey) throw new Error('POPBILL_LINK_ID / POPBILL_SECRET_KEY 가 필요합니다.');
  popbill.config({
    LinkID: linkId,
    SecretKey: secretKey,
    IsTest: isTest,
    IPRestrictOnOff: true,
    UseStaticIP: false,
    UseLocalTimeYN: true,
    defaultErrorHandler: () => {},
  });
  const svc = popbill.TaxinvoiceService();

  return {
    name: 'popbill',

    // 고객사를 팝빌 연동회원으로 가입시킴 (고객사 대리 발급용)
    async joinMember(issuer, { userId, password }) {
      const already = await call(svc.checkIsMember.bind(svc), issuer.corp_num);
      if (already && Number(already.code) === 1) return { alreadyMember: true };
      await call(svc.joinMember.bind(svc), {
        LinkID: linkId,
        CorpNum: issuer.corp_num,
        CEOName: issuer.ceo_name,
        CorpName: issuer.corp_name,
        Addr: issuer.addr || '',
        BizType: issuer.biz_type || '',
        BizClass: issuer.biz_class || '',
        ID: userId,
        Password: password,
        ContactName: issuer.contact_name || '',
        ContactEmail: issuer.contact_email || '',
        ContactTEL: issuer.contact_tel || '',
      });
      return { alreadyMember: false };
    },

    // 공급자가 직접 공동인증서를 등록하는 팝빌 화면 주소(유효시간 짧음, 저장하지 말 것)
    getCertRegistUrl(corpNum, userId) {
      return call(svc.getTaxCertURL.bind(svc), corpNum, userId || '');
    },

    async getCertExpireDate(corpNum) {
      const s = await call(svc.getCertificateExpireDate.bind(svc), corpNum, '');
      const d = new Date(s);
      return Number.isNaN(d.getTime()) ? null : d;
    },

    async issue(issuer, inv, items) {
      const res = await call(svc.registIssue.bind(svc), issuer.corp_num, toPopbillInvoice(issuer, inv, items));
      return { ntsConfirmNum: res.ntsConfirmNum || null, raw: res };
    },

    // 문서가 팝빌에 있는지, 상태가 무엇인지 조회 (없으면 null)
    async getInfo(corpNum, mgtKey) {
      const exists = await call(svc.checkMgtKeyInUse.bind(svc), corpNum, KEY_TYPE, mgtKey);
      if (!exists) return null;
      const info = await call(svc.getInfo.bind(svc), corpNum, KEY_TYPE, mgtKey);
      return {
        status: mapStateCode(info.stateCode),
        ntsConfirmNum: info.ntsconfirmNum || info.ntsConfirmNum || null,
        raw: info,
      };
    },

    // 발행취소: 국세청 전송 전에만 가능. 전송 후에는 '수정세금계산서'를 발급해야 함
    cancelIssue(corpNum, mgtKey, memo) {
      return call(svc.cancelIssue.bind(svc), corpNum, KEY_TYPE, mgtKey, memo || '');
    },
  };
}

module.exports = { createPopbillProvider, toPopbillInvoice, mapStateCode };
