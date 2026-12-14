'use strict';
const express = require('express');

/**
 * 세금계산서 API 라우터
 * authorize(req, { issuerId }) 를 반드시 넘겨야 함:
 *  - 관리자는 모든 공급자, 고객사 사용자는 자기 issuerId 만 true 를 돌려주도록 구현
 */
function createTaxInvoiceRouter({ service, authorize }) {
  if (typeof authorize !== 'function') throw new Error('authorize 함수가 필요합니다.');
  const r = express.Router();
  r.use(express.json({ limit: '200kb' }));

  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
  const guard = async (req, issuerId) => {
    if (!(await authorize(req, { issuerId: issuerId == null ? null : Number(issuerId) }))) {
      const e = new Error('권한이 없습니다.'); e.status = 403; throw e;
    }
  };
  const loadInvoice = async (req) => {
    const inv = await service.getInvoice(Number(req.params.id));
    await guard(req, inv.issuer_id);
    return inv;
  };

  // 공급자 등록 (issuerId 없음 → 관리자만)
  r.post('/issuers', wrap(async (req, res) => {
    await guard(req, null);
    const issuer = await service.createIssuer({ ...req.body, consentIp: req.ip });
    res.status(201).json(issuer);
  }));

  r.post('/issuers/:issuerId/provider-member', wrap(async (req, res) => {
    await guard(req, req.params.issuerId);
    res.json(await service.joinProviderMember(Number(req.params.issuerId), req.body || {}));
  }));

  r.get('/issuers/:issuerId/cert-url', wrap(async (req, res) => {
    await guard(req, req.params.issuerId);
    res.json({ url: await service.getCertRegistUrl(Number(req.params.issuerId)) });
  }));

  r.post('/issuers/:issuerId/cert-refresh', wrap(async (req, res) => {
    await guard(req, req.params.issuerId);
    res.json({ certExpiresAt: await service.refreshCertExpiry(Number(req.params.issuerId)) });
  }));

  // 작성(+ issueNow=true 이면 바로 발급)
  r.post('/issuers/:issuerId/invoices', wrap(async (req, res) => {
    await guard(req, req.params.issuerId);
    const { invoice, duplicate } = await service.createInvoice(Number(req.params.issuerId), req.body);
    let result = invoice;
    if (!duplicate && req.body.issueNow) result = await service.issueInvoice(invoice.id);
    res.status(duplicate ? 200 : 201).json({ duplicate, invoice: await service.getInvoice(result.id) });
  }));

  r.get('/invoices/:id', wrap(async (req, res) => res.json(await loadInvoice(req))));

  r.post('/invoices/:id/issue', wrap(async (req, res) => {
    const inv = await loadInvoice(req);
    res.json(await service.issueInvoice(inv.id));
  }));

  r.post('/invoices/:id/sync', wrap(async (req, res) => {
    const inv = await loadInvoice(req);
    res.json(await service.syncStatus(inv.id));
  }));

  // 수정세금계산서 작성(+ issueNow=true 이면 바로 발급)
  r.post('/invoices/:id/modifications', wrap(async (req, res) => {
    const org = await loadInvoice(req);
    const { duplicate, invoices } = await service.createModification(org.id, req.body || {});
    res.status(duplicate ? 200 : 201).json({
      duplicate,
      invoices: await Promise.all(invoices.map((i) => service.getInvoice(i.id))),
    });
  }));

  r.post('/invoices/:id/cancel', wrap(async (req, res) => {
    const inv = await loadInvoice(req);
    res.json(await service.cancelInvoice(inv.id, req.body && req.body.memo));
  }));

  // 오류 응답: 내부 오류 내용은 숨기고 로그로만 남김
  // eslint-disable-next-line no-unused-vars
  r.use((err, req, res, next) => {
    const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error('[taxinvoice]', err);
    res.status(status).json({ error: status >= 500 ? '서버 오류가 발생했습니다.' : err.message });
  });
  return r;
}

module.exports = { createTaxInvoiceRouter };
