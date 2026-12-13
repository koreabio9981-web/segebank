'use strict';
// 기존 Node.js 앱에 붙일 때 사용하는 진입점
// 예) const tax = require('./taxinvoice/src');
//     const service = tax.createTaxInvoiceService({ pool, provider: tax.createProviderFromEnv() });
//     app.use('/api/tax', tax.createTaxInvoiceRouter({ service, authorize }));
module.exports = {
  ...require('./db'),
  ...require('./validate'),
  ...require('./service'),
  ...require('./routes'),
  ...require('./providers'),
};
