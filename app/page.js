'use client';
import { useEffect, useMemo, useState } from 'react';
import { forecast, expiryRisk, planReorder, validateSku, manifest, buildSupplierMessage } from '../lib/forecast.js';
import { buildExport } from '../lib/export.js';
import { copyElementText } from '../lib/copy.js';

const seed = [
  ['RICE-01','Sona Masoori Rice','Staples',42,8,48,64,5,3,'Shree Foods',180,.9],
  ['DAL-02','Toor Dal','Staples',18,4,112,145,4,4,'Shree Foods',120,.9],
  ['OIL-03','Sunflower Oil 1L','Cooking',27,5,148,185,6,2,'Metro Supply',150,.8],
  ['TEA-04','Assam Tea 250g','Beverages',9,2,96,125,4,5,'Metro Supply',90,.7],
  ['SOAP-05','Neem Soap','Personal care',31,3,38,50,6,3,'Daily Needs',365,.85],
  ['BIS-06','Butter Cookies','Snacks',14,6,25,32,10,2,'Daily Needs',30,.85],
  ['MILK-07','Toned Milk 500ml','Dairy',26,9,29,38,12,1,'Fresh Route',2,.95],
  ['SALT-08','Iodized Salt 1kg','Staples',55,2,22,29,10,4,'Shree Foods',365,.9],
].map(([sku,name,category,stock,dailySales,price,sellPrice,packSize,leadDays,supplier,expiryDays,supplierReliability]) => ({
  sku,name,category,stock,dailySales,price,sellPrice,margin:sellPrice-price,packSize,leadDays,supplier,expiryDays,supplierReliability,
  history:Array.from({length:14},(_,i)=>Math.max(0,dailySales+((i*7+3)%5-2)*.2)),
}));

const copy = {
  en: {
    prep:'DEC PREP PROTOTYPE', hero:'Keep the shelf ready.', intro:'See what may run short, then shape a supplier-ready order.', budget:'Weekly order budget', noCap:'No budget cap', plan:'Plan restock',
    badges:['Synthetic inventory','Web trace simulated','Real receivers in repo','Dec prep prototype'], ledger:'Stock ledger', ledgerHelp:'Eight sample products · adjust stock or average daily sales inline', items:'ITEMS', product:'PRODUCT', stock:'ON HAND', sales:'DAILY SALES', cover:'COVER', risk:'RISK', supplier:'SUPPLIER', expiry:'EXPIRY', units:'units', day:'/ day', onTime:'on-time', mayExpire:'may expire',
    addProduct:'Add a product', sku:'SKU code', name:'Product name', stockPlaceholder:'Stock', salesPlaceholder:'Daily sales', price:'Unit cost ₹', pack:'Pack size', lead:'Lead days', expiryDays:'Expiry days (optional)', add:'Add SKU', added:'SKU added to synthetic inventory',
    restockPlan:'Your restock plan', planHelp:'Pack-rounded quantities · grouped by supplier', exportCsv:'Export CSV', exportJson:'Export JSON', exceeds:'Plan exceeds your {budget} budget by {amount}.', noLines:'No products need restocking at these settings.', orderQty:'ORDER QTY', unitCost:'UNIT COST', lineTotal:'LINE TOTAL', sellPrice:'SELL PRICE', margin:'MARGIN', total:'Order estimate', packText:'pack {size}',
    summaryMargin:'Expected margin', wasteAtRisk:'Waste at risk (current stock)', wasteUnits:'units', highRisk:'High-risk SKUs', expiryCapped:'SKUs capped by expiry', supplierMessage:'Supplier message preview', copyMessage:'Copy', copyPrompt:'Copy & paste into WhatsApp — not sent automatically', copied:'Copied', copyFailed:'Copy failed. Select the message and copy it manually.', capped:'capped by expiry', messageGenerated:'Message generated locally', notSent:'not sent',
    high:'HIGH', watch:'WATCH', healthy:'HEALTHY', trace:'Call trace', simulated:'SIMULATED WEB DEMO', caller:'Caller → Graft', gateway:'Graft → Gateway', architecture:'One caller. Two runtimes.', architectureHelp:'Plain receiver methods, called as local functions through Graftcode.', memory:'In-memory', remote:'Remote', callerModule:'Next.js caller', template:'call.mjs template', config:'GraftConfig API · template; verify in Vision', python:'Python · DemandForecaster', node:'Node · OrderService', install:'Install commands from Vision UI', pythonGateway:'Python gateway', placeholder:'placeholder · verify in Vision', manifest:'MCP tool manifest', manifestHelp:'generated from receiver surface · illustrative',
    footerTitle:'KiranaGraft · Dec prep prototype', footer:'Illustrative inventory and forecasts. No live supplier orders.', forecastResult:'result.targetQty', quoteResult:'result.total', traceArgs:'args', traceResult:'result',
  },
  hi: {
    prep:'दिसंबर तैयारी प्रोटोटाइप', hero:'दुकान तैयार रखिए।', intro:'स्टॉक कम होने से पहले देखें और सप्लायर का ऑर्डर तैयार करें।', budget:'साप्ताहिक ऑर्डर बजट', noCap:'कोई बजट सीमा नहीं', plan:'रीस्टॉक योजना',
    badges:['डेमो इन्वेंटरी','वेब ट्रेस सिम्युलेटेड','रिसीवर कोड में मौजूद','दिसंबर तैयारी प्रोटोटाइप'], ledger:'स्टॉक खाता', ledgerHelp:'आठ नमूना उत्पाद · स्टॉक या रोज़ की औसत बिक्री बदलें', items:'आइटम', product:'उत्पाद', stock:'मौजूदा स्टॉक', sales:'रोज़ की बिक्री', cover:'स्टॉक अवधि', risk:'जोखिम', supplier:'सप्लायर', expiry:'समाप्ति', units:'इकाई', day:'/ दिन', onTime:'समय पर', mayExpire:'समाप्त हो सकता है',
    addProduct:'उत्पाद जोड़ें', sku:'SKU कोड', name:'उत्पाद का नाम', stockPlaceholder:'स्टॉक', salesPlaceholder:'रोज़ की बिक्री', price:'इकाई लागत ₹', pack:'पैक आकार', lead:'आपूर्ति दिन', expiryDays:'समाप्ति दिन (वैकल्पिक)', add:'SKU जोड़ें', added:'डेमो इन्वेंटरी में SKU जोड़ा गया',
    restockPlan:'रीस्टॉक योजना', planHelp:'पैक के अनुसार मात्रा · सप्लायर के अनुसार समूह', exportCsv:'CSV डाउनलोड', exportJson:'JSON डाउनलोड', exceeds:'योजना ₹{budget} के बजट से ₹{amount} अधिक है।', noLines:'इन सेटिंग्स में किसी उत्पाद को रीस्टॉक की ज़रूरत नहीं है।', orderQty:'ऑर्डर मात्रा', unitCost:'इकाई लागत', lineTotal:'कुल लागत', sellPrice:'बिक्री मूल्य', margin:'मार्जिन', total:'ऑर्डर अनुमान', packText:'पैक {size}',
    summaryMargin:'अनुमानित मार्जिन', wasteAtRisk:'बर्बादी का जोखिम (मौजूदा स्टॉक)', wasteUnits:'इकाई', highRisk:'ज़्यादा जोखिम वाले SKU', expiryCapped:'SKU की मात्रा समाप्ति से सीमित', supplierMessage:'सप्लायर संदेश पूर्वावलोकन', copyMessage:'कॉपी करें', copyPrompt:'WhatsApp में कॉपी करके भेजें — अपने आप नहीं भेजा जाता', copied:'कॉपी हुआ', copyFailed:'कॉपी नहीं हुआ। संदेश चुनकर मैन्युअल कॉपी करें।', capped:'समाप्ति के कारण सीमित', messageGenerated:'संदेश यहीं बनाया गया', notSent:'नहीं भेजा गया',
    high:'ज़्यादा', watch:'ध्यान दें', healthy:'ठीक', trace:'कॉल ट्रेस', simulated:'सिम्युलेटेड वेब डेमो', caller:'कॉलर → Graft', gateway:'Graft → गेटवे', architecture:'एक कॉलर। दो रनटाइम।', architectureHelp:'Graftcode से साधारण receiver methods को लोकल फ़ंक्शन की तरह कॉल करें।', memory:'इन-मेमोरी', remote:'रिमोट', callerModule:'Next.js कॉलर', template:'call.mjs टेम्पलेट', config:'GraftConfig API · टेम्पलेट; Vision में जाँचें', python:'Python · DemandForecaster', node:'Node · OrderService', install:'Vision UI से इंस्टॉल कमांड', pythonGateway:'Python गेटवे', placeholder:'प्लेसहोल्डर · Vision में जाँचें', manifest:'MCP टूल मेनिफेस्ट', manifestHelp:'receiver surface से बनाया गया · उदाहरण',
    footerTitle:'KiranaGraft · दिसंबर तैयारी प्रोटोटाइप', footer:'उदाहरण इन्वेंटरी और अनुमान। कोई लाइव सप्लायर ऑर्डर नहीं।', forecastResult:'result.targetQty', quoteResult:'result.total', traceArgs:'आर्ग्युमेंट', traceResult:'नतीजा',
  },
};

export default function Page() {
  const [items,setItems] = useState(seed);
  const [showPlan,setShowPlan] = useState(false);
  const [lang,setLang] = useState('en');
  const [remote,setRemote] = useState(false);
  const [budget,setBudget] = useState('12000');
  const [trace,setTrace] = useState(false);
  const [notice,setNotice] = useState('');
  const [copyFeedback,setCopyFeedback] = useState({});
  const hi = lang === 'hi';
  const t = key => copy[lang][key];
  const parsedBudget = budget.trim() === '' || !Number.isFinite(Number(budget)) ? Infinity : Math.max(0, Number(budget));
  const plan = useMemo(() => showPlan ? planReorder(items,{budget:parsedBudget}) : null,[showPlan,items,parsedBudget]);

  useEffect(() => { document.documentElement.lang = hi ? 'hi' : 'en'; },[hi]);
  const update = (sku,key,value) => {
    const number = value === '' ? 0 : Number(value);
    const safe = Number.isFinite(number) ? Math.max(0,number) : 0;
    setItems(current => current.map(item => item.sku !== sku ? item : {
      ...item, [key]:safe, ...(key === 'dailySales' ? {history:Array(14).fill(safe)} : {}),
    }));
  };
  const run = () => { setTrace(true); setShowPlan(true); setNotice(hi ? 'रीस्टॉक योजना तैयार' : 'Restock plan ready'); };
  const editAdd = form => {
    const values = Object.fromEntries(new FormData(form));
    const normalized = { ...values, sku:String(values.sku ?? '').trim().toUpperCase(), name:String(values.name ?? '').trim() };
    if (normalized.expiryDays === '') delete normalized.expiryDays;
    const errors = validateSku(normalized,items);
    if (Object.keys(errors).length) { setNotice(errors.name && hi ? 'उत्पाद का नाम दर्ज करें।' : Object.values(errors)[0]); return; }
    const dailySales = Number(normalized.dailySales);
    setItems(current => [...current,{
      ...normalized,stock:Number(normalized.stock),dailySales,price:Number(normalized.price),sellPrice:Number(normalized.price)*1.25,margin:Number(normalized.price)*.25,
      packSize:Number(normalized.packSize),leadDays:Number(normalized.leadDays),expiryDays:normalized.expiryDays === undefined ? 0 : Number(normalized.expiryDays),supplierReliability:null,supplier:String(normalized.supplier ?? '').trim() || 'Unassigned',
      category:'New',history:Array(14).fill(dailySales),
    }]);
    form.reset(); setNotice(t('added'));
  };
  const exportData = type => {
    const exportPlan = plan ?? planReorder(items,{budget:parsedBudget});
    const data = buildExport(type,exportPlan);
    const mime = type === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';
    const url = URL.createObjectURL(new Blob([data],{type:mime}));
    const anchor = document.createElement('a'); anchor.href=url; anchor.download=`kirana-restock.${type}`; anchor.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const copySupplierMessage = async (lines, supplier, event) => {
    const preview = event.currentTarget.closest('.message-preview')?.querySelector('pre');
    const copied = await copyElementText(preview);
    setCopyFeedback(current => ({ ...current, [supplier]: copied ? 'copied' : 'failed' }));
  };
  const traceEntries = [
    {label:t('caller'),signature:'local function call',args:'planRestock(items)',result:'trace created',latency:'4ms'},
    {label:t('gateway'),signature:'GraftConfig.call(receiver, method, ...args)',args:'mode: '+(remote?'remote':'in-memory'),result:'gateway selected',latency:'12ms'},
    {label:'DemandForecaster.forecast · Python',signature:'forecast(item, target_days=7)',args:`item: ${items[0]?.sku ?? '—'}, target_days: 7`,result:`${t('forecastResult')}: ${forecast(items[0] ?? {}).targetQty}`,latency:'38ms'},
    {label:'DemandForecaster.expiryRisk · Python',signature:'expiryRisk(item)',args:`item: MILK-07`,result:`wasteValue: ₹${expiryRisk(items.find(item=>item.sku==='MILK-07') ?? {}).wasteValue}`,latency:'24ms'},
    {label:'OrderService.quote · Node',signature:'quote(items, { budget = Infinity } = {})',args:`items: ${items.length}, budget: ${parsedBudget}`,result:`${t('quoteResult')}: ₹${(plan?.total ?? 0).toLocaleString()}`,latency:'21ms'},
    {label:'OrderService.supplierMessage · Node',signature:"supplierMessage(lines, supplier, lang='en')",args:`lines: ${plan?.lines.length ?? 0}, lang: ${lang}`,result:`${t('messageGenerated')} · ${t('notSent')}`,latency:'8ms'},
  ];

  return <main>
    <header className="top"><a className="brand" href="#">KG<span> / </span>KiranaGraft</a><div className="topright"><span className="prep">{t('prep')}</span><button className="lang" type="button" onClick={()=>setLang(hi?'en':'hi')}>{hi?'English':'हिन्दी'}</button></div></header>
    <section className="intro"><div><h1>{t('hero')}</h1><p className="lede">{t('intro')}</p></div><div className="intro-action"><label>{t('budget')} <span>₹</span><input aria-label={t('budget')} type="number" min="0" value={budget} onChange={event=>setBudget(event.target.value)} /></label><button className="primary" type="button" onClick={run}>{t('plan')} <span>↗</span></button></div></section>
    <div className="badges">{t('badges').map(label=><span key={label}><b></b> {label}</span>)}</div>
    <section className="inventory"><div className="section-head"><div><h2>{t('ledger')}</h2><p>{t('ledgerHelp')}</p></div><span className="count">{items.length} {t('items')}</span></div>
      <div className="table-wrap" role="region" aria-label={t('ledger')} tabIndex="0"><table><thead><tr>{['product','stock','sales','cover','risk','expiry','supplier'].map(key=><th key={key}>{t(key).toUpperCase()}</th>)}</tr></thead><tbody>{items.map(item=>{const f=forecast(item);const waste=expiryRisk(item);return <tr key={item.sku}><td><strong>{item.name}</strong><small>{item.sku} · {item.category}</small></td><td><input aria-label={`${item.name} ${t('stock')}`} type="number" min="0" value={item.stock} onChange={event=>update(item.sku,'stock',event.target.value)}/><span className="unit">{t('units')}</span></td><td><input aria-label={`${item.name} ${t('sales')}`} type="number" min="0" step=".1" value={item.dailySales} onChange={event=>update(item.sku,'dailySales',event.target.value)}/><span className="unit">{t('day')}</span></td><td>{Number.isFinite(f.daysCover)?f.daysCover.toFixed(1):'∞'} {hi?'दिन':'days'}</td><td><span className={`risk ${f.risk}`}>{t(f.risk)}</span></td><td>{item.expiryDays > 0 ? `${item.expiryDays}${hi?'दिन':'d'}` : '—'}{waste.projectedWaste>0&&<small className="waste-warning">⚠ {waste.projectedWaste} {t('mayExpire')} (₹{waste.wasteValue})</small>}</td><td>{item.supplier}<small>{item.supplierReliability == null ? '—' : `${Math.round(item.supplierReliability*100)}%`} {t('onTime')}</small></td></tr>;})}</tbody></table></div>
      <form id="add-sku" className="addrow" aria-label={t('addProduct')} onSubmit={event=>{event.preventDefault();editAdd(event.currentTarget);}}><h3>{t('addProduct')}</h3><input name="sku" placeholder={t('sku')} aria-label={t('sku')} required/><input name="name" placeholder={t('name')} aria-label={t('name')} required/><input name="stock" placeholder={t('stockPlaceholder')} aria-label={t('stockPlaceholder')} type="number" min="0" required/><input name="dailySales" placeholder={t('salesPlaceholder')} aria-label={t('salesPlaceholder')} type="number" min="0" step=".1" required/><input name="price" placeholder={t('price')} aria-label={t('price')} type="number" min=".01" step=".01" required/><input name="packSize" placeholder={t('pack')} aria-label={t('pack')} type="number" min="1" step="1" required/><input name="leadDays" placeholder={t('lead')} aria-label={t('lead')} type="number" min="0" step="1" required/><input name="expiryDays" placeholder={t('expiryDays')} aria-label={t('expiryDays')} type="number" min="0" step="any"/><input name="supplier" placeholder={t('supplier')} aria-label={t('supplier')}/><button className="add" type="submit">{t('add')}</button></form>{notice&&<p role="status" className="notice">{notice}</p>}
    </section>
    {plan&&<section className="order"><div className="section-head"><div><h2>{t('restockPlan')}</h2><p>{t('planHelp')} · {Number.isFinite(parsedBudget)?`₹${parsedBudget.toLocaleString()}`:t('noCap')}</p></div><div className="exports"><button type="button" onClick={()=>exportData('csv')}>{t('exportCsv')}</button><button type="button" onClick={()=>exportData('json')}>{t('exportJson')}</button></div></div>
      {plan.overBudget&&<p className="warning">{t('exceeds').replace('{budget}',`₹${parsedBudget.toLocaleString()}`).replace('{amount}',`₹${Math.max(0,plan.total-parsedBudget).toLocaleString()}`)}</p>}
      <div className="summary-grid"><div><span>{t('total')}</span><strong>₹{plan.total.toLocaleString()}</strong></div><div><span>{t('summaryMargin')}</span><strong>₹{plan.summary.totalMargin.toLocaleString()} · {plan.summary.marginPercent.toFixed(1)}%</strong></div><div><span>{t('wasteAtRisk')}</span><strong>₹{plan.summary.wasteAtRisk.toLocaleString()} · {plan.summary.wasteUnits} {t('wasteUnits')}</strong></div><div><span>{t('highRisk')}</span><strong>{plan.summary.highRiskCount}</strong></div><div><span>{t('expiryCapped')}</span><strong>{plan.summary.expiryCappedCount}</strong></div></div>
      {plan.lines.length===0?<p className="empty">{t('noLines')}</p>:Object.entries(plan.grouped).map(([supplier,lines])=>{const message=buildSupplierMessage(lines,supplier,lang);return <div className="supplier-group" key={supplier}><h3>{t('supplier')}: {supplier}</h3><div className="table-wrap"><table><thead><tr>{['product','orderQty','unitCost','sellPrice','margin','lineTotal'].map(key=><th key={key}>{t(key).toUpperCase()}</th>)}</tr></thead><tbody>{lines.map(line=><tr key={line.sku}><td>{line.name}<small>{line.sku} · {t('packText').replace('{size}',line.packSize)} {line.expiryCapApplied&&<span className="cap-note">· {t('capped')}</span>}</small></td><td>{line.qty}</td><td>₹{line.price}</td><td>₹{line.sellPrice}</td><td>₹{line.margin.toLocaleString()} <small>({line.marginPercent.toFixed(1)}%)</small></td><td>₹{line.cost.toLocaleString()}</td></tr>)}</tbody></table></div><div className="message-preview"><div className="message-head"><div><h4>{t('supplierMessage')}</h4><p>{t('copyPrompt')}</p></div><div className="copy-action"><button type="button" onClick={event=>copySupplierMessage(lines,supplier,event)}>{t('copyMessage')}</button><span role="status">{copyFeedback[supplier]==='copied'?t('copied'):copyFeedback[supplier]==='failed'?t('copyFailed'):''}</span></div></div><pre>{message.text}</pre></div></div>})}<div className="total">{t('total')} <strong>₹{plan.total.toLocaleString()}</strong></div>
    </section>}
    {trace&&<section className="trace"><h2>{t('trace')} <span>{t('simulated')}</span></h2><div className="steps">{traceEntries.map(entry=><div key={entry.signature}><small>{entry.latency}</small><b>{entry.label}</b><code>{entry.signature}</code><small>{t('traceArgs')}: {entry.args}</small><small>{t('traceResult')}: {entry.result}</small></div>)}</div></section>}
    <section className="architecture"><div className="section-head"><div><h2>{t('architecture')}</h2><p>{t('architectureHelp')}</p></div><label className="toggle"><span>{t('memory')}</span><input aria-label={t('remote')} type="checkbox" checked={remote} onChange={event=>setRemote(event.target.checked)}/><span>{t('remote')}</span></label></div>
      <div className="archgrid"><div className="modulemap"><div>{t('callerModule')}<small>{t('template')}</small></div><span>↓ GraftConfig</span><div className="modules"><div>{t('python')}<small>forecast(item, target_days=7) · expiryRisk(item)</small></div><div>{t('node')}<small>quote(items, options) · supplierMessage(lines, supplier, lang) · placeOrder(quote, confirmed)</small></div></div></div><div className="snippet"><div className="snippethead">{t('config')} <span>{remote?'REMOTE':'IN-MEMORY'}</span></div><pre>{remote?'const config = { mode: "remote", endpoint: "<GATEWAY_URL_FROM_VISION>" };':'const config = { mode: "in-memory", modules: [DemandForecaster, OrderService] };'}</pre><p>{t('install')} <code>npm install &lt;generated-package&gt;</code> <span>{t('placeholder')}</span></p><p>{t('pythonGateway')} <code>pip install &lt;generated-package&gt;</code> <span>{t('placeholder')}</span></p></div></div>
      <div className="manifest"><h3>{t('manifest')} <small>{t('manifestHelp')}</small></h3>{manifest.map(method=><div key={method.name}><code>{method.receiver}.{method.name}</code><span>{method.runtime} · {method.signature}</span><p>{hi&&method.descriptionHi?method.descriptionHi:method.description}<br/><small>result: {method.resultField}</small><pre>{JSON.stringify(method.inputSchema,null,2)}</pre></p></div>)}</div>
    </section>
    <footer><span>{t('footerTitle')}</span><span>{t('footer')}</span></footer>
  </main>;
}
