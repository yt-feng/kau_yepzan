const EMAIL = 'info@tiktalk.ac';
const COURSE_KEYS = ['chinese101', 'practice', 'bundle'];
const PRODUCT_PAGE_KEYS = ['bundle', 'chinese101', 'practice'];
const SERVICE_KEYS = ['translation', 'zoom'];
const PADDLE_CLIENT_TOKEN = 'live_7a3b2cc0efdae14cdeaf0d91e37';
const PADDLE_BUNDLE_PRICE_ID = 'pri_01m2ht5kd7796zdw5rm8fhxez2';
const PADDLE_SUCCESS_URL = 'https://tiktalk.ac/order-success.html?transaction_id={transaction_id}';
let paddleInitialized = false;

const PRODUCTS = {
  translation: {
    name: 'Arabic to Chinese Translation',
    label: 'Professional translation',
    price: 'From USD 0.18 / Arabic word',
    summaryPrice: 'Custom quote',
    description: 'Clear, natural Arabic-to-Chinese translation for academic, business, policy, and marketing materials.',
    features: ['Minimum project: USD 80', 'Specialized content from USD 0.24 / word', 'Rush add-on available', 'Quote based on word count and field'],
    href: `mailto:${EMAIL}?subject=Arabic-to-Chinese%20translation%20inquiry`,
    cta: 'Request a quote'
  },
  chinese101: {
    name: 'Chinese Foundations',
    label: 'Course in preparation',
    price: 'USD 149',
    summaryPrice: 'USD 149',
    description: 'A beginner-friendly digital course on Chinese characters, sounds, and how words are built. Final lessons and access details will be published before enrollment opens.',
    features: ['Full recorded lessons', 'Chinese character logic', 'Sound and word formation', 'Strong first step for beginners'],
    cta: 'View course path'
  },
  practice: {
    name: 'Chinese Practice Course',
    label: 'Course in preparation',
    price: 'USD 89 / month',
    summaryPrice: 'USD 89 / month',
    description: 'A self-paced digital course with structured lessons, practice materials, and clear learning checkpoints. Content and access details will be published with the course release.',
    features: ['Goal-based plan', 'Digital materials included', 'Learning checkpoints', 'Self-paced structure'],
    cta: 'View course path'
  },
  zoom: {
    name: 'Zoom 1-to-1 Session',
    label: 'Custom support',
    price: 'USD 120 / hour',
    summaryPrice: 'USD 120 / hour',
    description: 'Personal diagnosis, correction, or learning planning when you need focused help.',
    features: ['Customized diagnosis', 'Advanced correction', 'Learning plan review', 'Best for specific questions'],
    href: `mailto:${EMAIL}?subject=One-to-one%20learning%20inquiry`,
    cta: 'Book a session'
  },
  bundle: {
    name: 'Chinese Foundations + Practice',
    label: 'Complete course',
    price: 'USD 199 one-time',
    summaryPrice: 'USD 199 one-time',
    description: 'Start with sounds and characters, then practice at your own pace. We’ll email access details once payment is confirmed.',
    features: ['Chinese Foundations included', 'Digital practice included', 'Structured course sequence', 'Self-paced learning path'],
    cta: 'Enroll securely'
  }
};

const PRODUCT_COPY = {
  zh: {
      translation: { name: '阿拉伯语到中文翻译', label: '专业翻译', price: '每个阿拉伯词 USD 0.18 起', summaryPrice: '定制报价', description: '为学术、商业、政策和营销材料提供清晰自然的阿拉伯语到中文翻译。', features: ['项目最低 USD 80', '专业内容 USD 0.24 / 词起', '可提供加急服务', '按字数和领域报价'], cta: '申请报价' },
    chinese101: { name: '中文基础课程', label: '课程准备中', price: 'USD 149', summaryPrice: 'USD 149', description: '从汉字、发音和词语构成开始，建立中文入门基础。完整课件和访问方式会在报名开放前公布。', features: ['完整录播课程', '汉字逻辑', '发音与词语构成', '适合中文初学者'], cta: '查看课程路径' },
    practice: { name: '中文练习课程', label: '课程准备中', price: 'USD 89 / 月', summaryPrice: 'USD 89 / 月', description: '按目标推进的数字中文练习课程，包含结构化课程、练习材料和阶段检查。', features: ['按目标制定计划', '包含数字材料', '阶段性学习检查', '自主学习结构'], cta: '查看课程路径' },
    zoom: { name: 'Zoom 一对一辅导', label: '定制支持', price: 'USD 120 / 小时', summaryPrice: 'USD 120 / 小时', description: '适合需要针对性诊断、纠错或学习规划的学习者。', features: ['个性化诊断', '针对性纠错', '学习计划复盘', '适合具体问题'], cta: '预约咨询' },
    bundle: { name: '中文基础 + 练习课程', label: '组合课程', price: 'USD 199 一次性', summaryPrice: 'USD 199 一次性', description: '先学习发音和汉字，再按自己的节奏做练习。确认付款后，课程访问说明会发到你的邮箱。', features: ['包含中文基础课程', '练习支持', '结构化课程顺序', '自主学习路径'], cta: '安全报名' }
  },
  ar: {
      translation: { name: 'ترجمة من العربية إلى الصينية', label: 'ترجمة احترافية', price: 'ابتداءً من 0.18 دولار للكلمة العربية', summaryPrice: 'عرض مخصص', description: 'ترجمة واضحة وطبيعية من العربية إلى الصينية للمواد الأكاديمية والتجارية والسياسات والتسويق.', features: ['الحد الأدنى للمشروع 80 دولاراً', 'المحتوى المتخصص ابتداءً من 0.24 دولار للكلمة', 'خدمة عاجلة متاحة', 'التسعير حسب عدد الكلمات والمجال'], cta: 'اطلب عرضاً' },
    chinese101: { name: 'أساسيات اللغة الصينية', label: 'الدورة قيد الإعداد', price: '149 USD', summaryPrice: '149 USD', description: 'دورة رقمية للمبتدئين عن الحروف الصينية والأصوات وطريقة بناء الكلمات. ستُنشر الدروس وتفاصيل الوصول قبل فتح التسجيل.', features: ['دروس مسجلة كاملة', 'منطق الحروف الصينية', 'الأصوات وبناء الكلمات', 'خطوة أولى قوية للمبتدئين'], cta: 'عرض مسار الدورة' },
    practice: { name: 'دورة التدريب على الصينية', label: 'الدورة قيد الإعداد', price: '89 USD / شهرياً', summaryPrice: '89 USD / شهرياً', description: 'دورة رقمية ذاتية الإيقاع بدروس منظمة ومواد تدريب ونقاط متابعة واضحة.', features: ['خطة حسب الهدف', 'مواد رقمية', 'نقاط متابعة', 'تعلم ذاتي'], cta: 'عرض مسار الدورة' },
    zoom: { name: 'جلسة فردية عبر Zoom', label: 'دعم مخصص', price: '120 USD / ساعة', summaryPrice: '120 USD / ساعة', description: 'تشخيص وتصحيح وتخطيط تعليمي مخصص عندما تحتاج إلى مساعدة مركزة.', features: ['تشخيص مخصص', 'تصحيح متقدم', 'مراجعة خطة التعلم', 'مناسبة للأسئلة المحددة'], cta: 'احجز جلسة' },
    bundle: { name: 'أساسيات الصينية + التدريب', label: 'المسار الموصى به', price: '199 USD دفعة واحدة', summaryPrice: '199 USD دفعة واحدة', description: 'المسار الرقمي الموصى به للمبتدئين الجادين: الأساسيات أولاً ثم التدريب الذاتي الموجه. نرسل تعليمات الوصول بعد تأكيد الدفع.', features: ['أساسيات الصينية مشمولة', 'تدريب موجه', 'تسلسل منظم', 'مسار تعلم ذاتي'], cta: 'سجّل بأمان' }
  }
};


const { lang: currentLang, tr, icon, labels: t } = window.tiktalk;
const $ = id => document.getElementById(id);
const pageKey = document.body.dataset.page;
const path = location.pathname.split('/').pop();
// Resolve the active teaching track without loading the video catalogues on other pages.
function mandarinPath(){
  const params=new URLSearchParams(pageKey==='home'||pageKey==='chinese'?location.search:'');
  const cc=params.get('cc');
  let storage;
  try{storage=localStorage;}catch{ /* The page still works without storage. */ }
  if(window.ChinesePractice?.resolve){
    const teach=window.ChinesePractice.resolve(storage,currentLang,params,location.hash.slice(1));
    return {teach,cc:window.ChinesePractice.captions.includes(cc)?cc:null};
  }
  let teach=currentLang==='en'?'en':'ar';
  try{
    const choice=storage?.getItem('tiktalk.teach');
    if(choice==='en'||choice==='ar')teach=choice;
    else if(storage?.getItem('tiktalk.chinese.v1'))teach='ar';
    else if(storage?.getItem('tiktalk.chineseEn.v1'))teach='en';
  }catch{ /* Keep the interface default. */ }
  return {teach,cc:null};
}
const chineseLabel=teach=>teach==='en'?tr('Chinese in English','英语学中文','الصينية بالإنجليزية'):
  tr('Chinese in Arabic','阿语学中文','الصينية بالعربية');
Object.assign(window.tiktalk,{mandarinPath,chineseLabel});
const pageTitles = {
  home: tr('Chinese, English, music & Quran Arabic','中文、英语、钢琴、古兰经与阿拉伯语','الصينية والإنجليزية والموسيقى ولغة القرآن'),
  arabic: '学阿拉伯语',
  chinese: pageKey==='chinese'?chineseLabel(mandarinPath().teach):t.navHome,
  learn: t.navLearn, products: t.productsPageTitle, services: t.servicesPageTitle,
  enrollment: t.checkoutTitle, success: tr('Checkout','结账','الدفع')
};
if (pageTitles[pageKey]) document.title = pageTitles[pageKey] + ' | tiktalk';
if(pageKey==='chinese')document.addEventListener('chinesetrackchange',event=>{
  document.title=chineseLabel(event.detail.teach)+' | tiktalk';
});

const PAYMENT_COPY = {
  en: {
    button: 'Continue to payment',
    lead: 'Select a course path. The available path can be purchased securely; other paths remain inquiry-based until published.',
    note: 'Paddle shows the final total including tax before you confirm.',
    status: 'Pay securely with Paddle.',
    enrollment: 'Paddle processes payment securely. Course access instructions are sent after payment confirmation; unreleased paths remain inquiry-based.',
    fallback: 'Secure checkout is temporarily unavailable. Use the email link below and we will help you enroll.',
    completed: 'Checkout completed. Keep the receipt email and transaction reference for your records.'
  },
  zh: {
    button: '前往付款',
    lead: '选择课程路径。当前可用路径支持安全结账，其他路径会在发布前保持咨询报名。',
    note: 'Paddle 将在确认前显示含税总价。',
    status: '通过 Paddle 安全支付。',
    enrollment: '支付由 Paddle 安全处理。付款确认后发送课程访问说明；尚未发布的课程仍通过邮件咨询。',
    fallback: '安全结账暂时不可用，请使用下方邮件入口，我们会协助你报名。',
    completed: '结账流程已完成。请保留收据邮件和交易编号。'
  },
  ar: {
    button: 'سجّل بأمان',
    lead: 'اختر مساراً للدورة. يمكن شراء المسار المتاح بأمان، بينما تبقى المسارات الأخرى للاستفسار حتى نشرها.',
    note: 'التسجيل الآمن متاح لمسار أساسيات الصينية + التدريب. يظهر المبلغ النهائي شاملاً الضريبة قبل التأكيد.',
    status: 'هذا المسار جاهز للتسجيل الآمن. نرسل تعليمات الوصول بعد تأكيد الدفع.',
    enrollment: 'يعالج Paddle الدفع بأمان. نرسل تعليمات الوصول بعد تأكيد الدفع، بينما تبقى المسارات غير المنشورة للاستفسار.',
    fallback: 'التسجيل الآمن غير متاح مؤقتاً. استخدم رابط البريد أدناه وسنساعدك في التسجيل.',
    completed: 'اكتملت عملية الدفع. احتفظ برسالة الإيصال ومرجع المعاملة.'
  }
};

const SUCCESS_COPY = {
  en: {
    eyebrow: 'Payment flow complete',
    title: 'Thanks — your checkout is complete.',
    lead: 'Paddle has handled the payment flow and sent the receipt. We will send course access instructions to the purchaser email after payment confirmation.',
    reference: 'Transaction reference',
    noReference: 'Not provided',
    note: 'Need a refund? Our 14-day no-conditions refund policy is available here.',
    home: 'Back to home',
    refund: 'Refund policy'
  },
  zh: {
    eyebrow: '支付流程完成',
    title: '谢谢，结账流程已完成。',
    lead: 'Paddle 已处理支付流程并发送收据。付款确认后，我们会将课程访问说明发送到购买时填写的邮箱。',
    reference: '交易编号',
    noReference: '未提供',
    note: '需要退款？请查看我们的 14 天无条件退款政策。',
    home: '返回首页',
    refund: '退款政策'
  },
  ar: {
    eyebrow: 'اكتملت عملية الدفع',
    title: 'شكراً، اكتملت عملية التسجيل.',
    lead: 'عالج Paddle عملية الدفع وأرسل الإيصال. نرسل تعليمات الوصول إلى البريد الإلكتروني المستخدم في الشراء بعد تأكيد الدفع.',
    reference: 'مرجع المعاملة',
    noReference: 'غير متاح',
    note: 'تحتاج إلى استرداد؟ راجع سياسة الاسترداد غير المشروط لمدة 14 يوماً.',
    home: 'العودة إلى الرئيسية',
    refund: 'سياسة الاسترداد'
  }
};


function setText(id, value) { const node = $(id); if (node) node.textContent = value ?? ''; }
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'}[char]));
}
function listItems(items) { return items.map((item) => `<li>${escapeHtml(item)}</li>`).join(''); }
function productFor(key) { return { ...PRODUCTS[key], ...(PRODUCT_COPY[currentLang]?.[key] || {}) }; }
function productCard(key) {
  const product = productFor(key);
  const href = product.href || `order.html?product=${key}`;
  const cta = product.cta || t.productCta || 'Ask about this';
  return `<article class="product-card" data-course="${key}"><span class="card-topline">${escapeHtml(product.label)}</span><h3>${escapeHtml(product.name)}</h3><div class="price-pill">${escapeHtml(product.price)}</div><p>${escapeHtml(product.description)}</p><ul class="feature-list">${listItems(product.features)}</ul><div class="card-actions"><a class="button ${key === 'bundle' ? 'button-primary' : 'button-secondary'}" href="${escapeHtml(href)}">${escapeHtml(cta)}</a></div></article>`;
}


Object.entries(t).forEach(([key, value]) => setText(key, value));
setText('emailOrderLink', t.courseRequestButton);
setText('year', new Date().getFullYear());
// Primary lesson views are dynamic. Keep the study library in the static shell too.
for (const links of document.querySelectorAll('.learning-links')) {
  links.hidden = links.lang !== (currentLang === 'ar' ? 'ar' : 'en');
  if (currentLang === 'zh' && !links.hidden) {
    links.lang = 'zh';
    links.setAttribute('aria-label', '中文学习资源（英文版）');
    const labels = ['汉语词典（英文版）','句子翻译（英文版）','中文字幕视频（英文版）'];
    links.querySelectorAll('a').forEach((a,i) => { a.textContent = labels[i]; });
  }
}
const policyLabels = tr(['Terms','Refunds','Privacy'],['使用条款','退款政策','隐私政策'],['الشروط','الاسترداد','الخصوصية']);
document.querySelectorAll('.policy-links a').forEach((link, i) => {
  link.textContent = policyLabels[i];
  if (link.getAttribute('href') === path) link.setAttribute('aria-current', 'page');
});
// Preserve shared previews even without storage. A concrete lesson always wins over a teaching preference.
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link || link.origin !== location.origin || link.hreflang || link.getAttribute('href').startsWith('#')) return;
  const target = new URL(link.href);
  if(new URLSearchParams(location.search).has('lang'))target.searchParams.set('lang',currentLang);
  if((pageKey==='home'||pageKey==='chinese') &&
    (target.pathname.endsWith('/chinese.html') || (pageKey==='chinese' && target.pathname.endsWith('/index.html') && !target.hash))){
    const {teach,cc}=mandarinPath();
    const lesson=window.ChinesePractice?.forId?.(target.hash.slice(1));
    if(lesson||!target.searchParams.has('teach'))target.searchParams.set('teach',lesson||teach);
    if(cc&&!target.searchParams.has('cc'))target.searchParams.set('cc',cc);
  }
  if(link.href!==target.href)link.href=target;
}, true);
const navToggle = document.querySelector('.nav-toggle');
const siteNav = $('site-nav');
function showMenu(open) {
  siteNav.classList.toggle('is-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
}
siteNav.setAttribute('aria-label', tr('Main','主导航','القائمة الرئيسية'));
navToggle.setAttribute('aria-label', tr('Menu','菜单','القائمة'));
navToggle.addEventListener('click', () => showMenu(!siteNav.classList.contains('is-open')));
const content = document.querySelector('main');
if(content){
  const skip = document.createElement('a');
  skip.className='skip-study';
  skip.textContent=tr('Skip to content','跳到正文','انتقل إلى المحتوى');
  content.id ||= 'main-content';
  content.tabIndex=-1;
  skip.href='#'+content.id;
  skip.onclick=event=>{
    event.preventDefault();
    content.focus({preventScroll:true});
    content.scrollIntoView({block:'start'});
  };
  document.body.prepend(skip);
}
document.querySelector('.brand').translate=false;
const todayLink = document.createElement('a');
todayLink.href = 'index.html';
if(pageKey==='arabic'){
  todayLink.href='index.html?lang=zh&course=arabic';
  document.querySelector('.brand').href=todayLink.href;
}
todayLink.textContent = tr('Today','今天','اليوم');
if (pageKey==='home') todayLink.setAttribute('aria-current','page');
siteNav.prepend(todayLink);
const navMore = document.createElement('details');
navMore.className = 'nav-more';
navMore.innerHTML = `<summary>${tr('More','更多','المزيد')} ${icon('down')}</summary><div></div>`;
siteNav.append(navMore);
const navExtras = navMore.querySelector('div');
if(currentLang==='zh'||pageKey==='arabic'){
  const navArabic=document.createElement('a');
  navArabic.id='navArabic';
  navArabic.href='arabic.html?lang=zh';
  navArabic.textContent=pageTitles.arabic;
  navExtras.append(navArabic);
}
for (const id of ['navDict','navTranslate','navProducts','navJournal','navServices']) navExtras.append($(id));
const feedbackLink = document.createElement('a');
feedbackLink.textContent = tr('Send feedback','提交反馈','أرسل ملاحظاتك');
function feedback() {
  const id = /^#(A\d{3}|[CE]\d{2})$/.test(location.hash) ? location.hash.slice(1) : '';
  const subject = ['tiktalk beta',pageKey,currentLang,id].filter(Boolean).join(' · ');
  feedbackLink.href='mailto:'+EMAIL+'?subject='+encodeURIComponent(subject);
}
feedback();
navExtras.append(feedbackLink);
navMore.addEventListener('toggle', feedback);
feedbackLink.addEventListener('click', feedback);
function closeNav(){
  navMore.open=false;
  if(siteNav.classList.contains('is-open')) showMenu(false);
}
document.addEventListener('click',event=>{
  if(event.target.closest('a') || (!navToggle.contains(event.target) && !siteNav.contains(event.target)))closeNav();
});
document.addEventListener('focusin',event=>{
  if(!siteNav.contains(event.target) && !navToggle.contains(event.target))closeNav();
});
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  if(navMore.open){
    navMore.open=false;
    navMore.querySelector('summary').focus();
  }else if(siteNav.classList.contains('is-open')){
    showMenu(false);
    navToggle.focus();
  }
});
navToggle.addEventListener('click',()=>{
  if(siteNav.classList.contains('is-open'))todayLink.focus({preventScroll:true});
  else navMore.open=false;
});
const pathCode = {chinese:'zh',learn:'en',music:'music',quran:'quran',arabic:'arabic'}[pageKey];
if(pathCode){
  const rememberPath=()=>{
    if(window.TikWelcome?.pending)return;
    try{ localStorage.setItem('tiktalk.lastPath',pathCode); }catch{}
  };
  rememberPath();
  window.addEventListener('pageshow', rememberPath);
}
const active = { chinese:'navHome', music:'navMusic', quran:'navQuran', arabic:'navArabic', mandarin:location.search.includes('saved') ? 'phrasebook' : 'navHome',
  products:'navProducts', enrollment:'navProducts', services:'navServices', learn:'navLearn', journal:'navJournal' };
$(active[pageKey])?.setAttribute('aria-current', 'page');
setText('navJournal',tr('Journal','学习手记','المدوّنة'));
setText('navDict',tr('Dictionary','词典','القاموس'));
setText('navTranslate',tr('Translate','翻译','الترجمة'));
$('quickLookup').setAttribute('aria-label',$('navDict').textContent);
setText('toolHeading',tr('Chinese dictionary & translation','中文词典与翻译','قاموس الصينية والترجمة'));
if (window.startStudy) {
  for (const id of ['navDict','quickLookup','navTranslate']) $(id).dataset.tool=id==='navTranslate'?'translate':'dictionary';
}
const phraseLabel = tr('Saved','收藏','المحفوظات');
$('phrasebook').innerHTML = icon('bookmark') + '<span>' + phraseLabel + '</span>';
$('phrasebook').setAttribute('aria-label', phraseLabel);
$('phrasebook').setAttribute('aria-haspopup','dialog');
$('phrasebook').addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||typeof HTMLDialogElement==='undefined')return;
  event.preventDefault();
  const get = key=>{
    try {return JSON.parse(localStorage.getItem('tiktalk.'+key+'.v1'))||{};} catch {return {};}
  };
  const count=key=>Object.values(get(key).favorites||{}).filter(Boolean).length;
  const courses=[
    ['chinese.html?mode=saved&teach=ar',chineseLabel('ar'),count('chinese')],
    ['chinese.html?mode=saved&teach=en',chineseLabel('en'),count('chineseEn')],
    ['learn.html?mode=saved',tr('English videos','英语短片','مقاطع الإنجليزية'),count('learning')],
    ['mandarin.html?saved',tr('Mandarin phrases','中文对话','العبارات الصينية'),get('mandarin').saved?.length],
    ['quran.html?mode=saved',tr('Quran Arabic','古兰经阿语','لغة القرآن'),get('quran').saved?.length]
  ];
  if(currentLang==='zh'){
    const saved=get('arabic').saved;
    courses.push(['arabic.html?lang=zh&mode=saved',pageTitles.arabic,Array.isArray(saved)?new Set(saved).size:0]);
  }
  const dialog=document.createElement('dialog');
  dialog.className='beta-dialog beta-saved';
  dialog.setAttribute('aria-labelledby','savedTitle');
  dialog.innerHTML=`<form method="dialog"><h2 id="savedTitle">${phraseLabel}</h2><button aria-label="${tr('Close','关闭','إغلاق')}">×</button></form>
    <p>${tr('Use the bookmark on a lesson to keep it here.','在课程中点收藏，就能在这里找到它。','اضغط على علامة الحفظ في الدرس لتجده هنا.')}</p>
    ${courses.map(([href,label,n])=>`<a href="${href}">${label} <b>${Number(n)||0}</b> ${icon('arrow')}</a>`).join('')}`;
  document.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
});
const selectLanguage = $('langSelect');
selectLanguage.value = currentLang;
selectLanguage.setAttribute('aria-label', tr('Language','界面语言','اللغة'));
$('localeIcon').innerHTML = icon('globe');
$('locale').innerHTML = tr('EN','中','ع') + icon('down');
selectLanguage.addEventListener('change', () => {
  const leaveArabic=pageKey==='arabic' && selectLanguage.value!=='zh';
  const next = leaveArabic?new URL('quran.html',location.href):new URL(location.href);
  try {
    localStorage.setItem('lang',selectLanguage.value);
    next.searchParams.delete('lang');
  } catch { next.searchParams.set('lang',selectLanguage.value); }
  if(leaveArabic)next.searchParams.set('lang',selectLanguage.value);
  if (next.href === location.href) location.reload();
  else location.assign(next);
});

function renderProducts() {
  const grid = $('productCatalog');
  if (!grid) return;
  grid.innerHTML = PRODUCT_PAGE_KEYS.map(productCard).join('');
  $('productsInquiryButton').href = 'mandarin.html?lesson=noodles';
}

function renderServices() { const grid = $('serviceCatalog'); if (grid) grid.innerHTML = SERVICE_KEYS.map(productCard).join(''); }

function paddleSettings() {
  return {
    displayMode: 'overlay',
    variant: 'one-page',
    theme: 'light',
    locale: currentLang === 'zh' ? 'zh-Hans' : currentLang === 'ar' ? 'ar' : 'en',
    successUrl: PADDLE_SUCCESS_URL
  };
}

function initializePaddle() {
  if (paddleInitialized) return true;
  if (!window.Paddle?.Initialize) return false;
  try {
    window.Paddle.Initialize({
      token: PADDLE_CLIENT_TOKEN,
      checkout: { settings: paddleSettings() },
      eventCallback: (event) => {
        if (event?.name === 'checkout.completed') setText('courseStatus', (PAYMENT_COPY[currentLang] || PAYMENT_COPY.en).completed);
      }
    });
    paddleInitialized = true;
    return true;
  } catch (error) {
    console.warn('Paddle checkout could not be initialized.', error);
    return false;
  }
}

function openPaddleCheckout() {
  const copy = PAYMENT_COPY[currentLang] || PAYMENT_COPY.en;
  if (!initializePaddle() || !window.Paddle?.Checkout?.open) {
    setText('courseStatus', copy.fallback);
    return;
  }
  try {
    window.Paddle.Checkout.open({
      items: [{ priceId: PADDLE_BUNDLE_PRICE_ID, quantity: 1 }],
      settings: paddleSettings()
    });
  } catch (error) {
    console.warn('Paddle checkout could not be opened.', error);
    setText('courseStatus', copy.fallback);
  }
}

function renderCheckout() {
  const select = $('productSelect');
  if (!select) return;
  select.innerHTML = COURSE_KEYS.map((key) => `<option value="${key}">${escapeHtml(productFor(key).name)}</option>`).join('');
  const params = new URLSearchParams(window.location.search);
  select.value = COURSE_KEYS.includes(params.get('product')) ? params.get('product') : 'bundle';
  const paddleButton = $('paddleCheckoutButton');
  const paymentNote = $('paymentNote');
  const paymentCopy = PAYMENT_COPY[currentLang] || PAYMENT_COPY.en;
  const update = () => {
    const product = productFor(select.value);
    setText('checkoutLead', product.description);
    setText('summaryProduct', product.name);
    setText('summaryTotal', product.summaryPrice);
    const link = $('emailOrderLink');
    if (link) link.href = `mailto:${EMAIL}?subject=Course access request: ${encodeURIComponent(product.name)}&body=${encodeURIComponent('I would like to request access information for: ' + product.name + '\n\nMy name:\nContact:\nLearning goal:\nPreferred start date:')}`;
    const isBundle = select.value === 'bundle';
    if (paddleButton) {
      paddleButton.hidden = !isBundle;
      paddleButton.disabled = !isBundle;
      setText('paddleCheckoutButton', paymentCopy.button);
      if (isBundle) setText('courseStatus', initializePaddle() ? paymentCopy.status : paymentCopy.fallback);
      else setText('courseStatus', t.courseStatus || 'Course materials are being prepared.');
    }
    if (paymentNote) paymentNote.textContent = isBundle ? paymentCopy.note : t.enrollmentNote;
  };
  select.addEventListener('change', () => {
    const next = new URL(location.href);
    next.searchParams.set('product', select.value);
    history.replaceState(history.state, '', next);
    update();
  });
  paddleButton?.addEventListener('click', (event) => { event.preventDefault(); if (select.value === 'bundle') openPaddleCheckout(); });
  window.addEventListener('load', update, { once: true });
  update();

}

function renderSuccess() {
  if (document.body.dataset.page !== 'success') return;
  const copy = SUCCESS_COPY[currentLang] || SUCCESS_COPY.en;
  setText('successEyebrow', copy.eyebrow);
  setText('successTitle', copy.title);
  setText('successLead', copy.lead);
  setText('successReferenceLabel', copy.reference);
  setText('successRefund', copy.note);
  setText('successHome', copy.home);
  setText('successRefundLink', copy.refund);
  const transactionId = new URLSearchParams(window.location.search).get('transaction_id');
  setText('successTransactionValue', transactionId || copy.noReference);
}


if (pageKey === 'home' || pageKey === 'mandarin') window.startMandarin();
if (pageKey === 'journal') window.tiktalkJournal.read();
if (pageKey === 'learn') window.startLearning(currentLang);
if (pageKey === 'chinese') window.startChinese();
renderProducts();
renderServices();
renderCheckout();
renderSuccess();
if (window.startStudy) window.startStudy();
