'use strict';
// 기존 Node.js 앱에 붙일 때 사용하는 진입점
// 예) const tax = require('./taxinvoice/src');
//     const service = tax.createTaxInvoiceService({ pool, provider: tax.createProviderFromEnv() });
//     app.use('/api/tax', tax.createTaxInvoiceRouter({ service, authorize }));
//     const calendar = tax.createCalendarService({ pool });
//     app.use('/api/tax', tax.createCalendarRouter({ calendar, authorize }));
module.exports = {
  ...require('./db'),
  ...require('./validate'),
  ...require('./service'),
  ...require('./routes'),
  ...require('./providers'),
  ...require('./calendar/service'),
  ...require('./calendar/routes'),
  ...require('./notify/service'),
  ...require('./notify/sms'),
};
