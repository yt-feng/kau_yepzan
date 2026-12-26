// Display strings share the same order as the language selector.
window.tiktalk = (() => {
  const languages = ['en', 'zh', 'ar'];
  const query = new URLSearchParams(location.search);
  let saved;
  try { saved = localStorage.getItem('lang'); } catch { /* use the browser language */ }
  const lang = document.body.dataset.page==='arabic'?'zh':[query.get('lang'), saved, navigator.language?.slice(0, 2), 'en'].find(l => languages.includes(l));
  const tr = (...choices) => choices[languages.indexOf(lang)];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  const shapes = {
    arrow: '<path d="M3 12h17m-7-7 7 7-7 7"/>',
    back: '<path d="M21 12H4m7-7-7 7 7 7"/>',
    globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-6 5-6 14 0 19 6-5 6-14 0-19Z"/>',
    bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
    play: '<path d="M7 4.5 19.5 12 7 19.5Z" fill="currentColor"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/>',
    sound: '<path d="M3 9h4l5-4v14l-5-4H3ZM16 8.7a5 5 0 0 1 0 6.6m3-10a10 10 0 0 1 0 13.4"/>',
    check: '<path d="m4 12 6 6 10-12"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    book: '<path d="M12 6c-3-2-6-2-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14"/>',
    audio: '<path d="M3 13v-2m4-4v10m5-14v18m5-14v10m4-4v-2"/>'
  };
  const icon = name => `<svg class="icon icon-${name}" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none">${shapes[name]}</svg>`;
  const labels = {
    navHome: tr('Chinese','学中文','الصينية'),
    navQuran: tr('Quran','古兰经','القرآن'),
    navMusic: tr('Music','学音乐','الموسيقى'),
    navLearn: tr('English','学英语','الإنجليزية'),
    navProducts: tr('Courses','系统课程','الدورات'),
    navServices: tr('Services','语言服务','الخدمات'),
    productsPageTitle: tr('Chinese courses','系统中文课程','دورات اللغة الصينية'),
    productsPageLead: tr('Learn how Mandarin sounds and characters work, then put them to use in guided practice.','从发音、汉字和构词入门，再通过配套练习巩固。','ابدأ بأصوات الصينية وحروفها، ثم طبّق ما تعلمته في تدريبات موجّهة.'),
    productsHelpTitle: tr('Want to try a lesson first?','想先试一课？','هل تريد تجربة درس أولًا؟'),
    productsHelpLead: tr('Order lunch in Mandarin. The six conversation lessons are free.','从面馆点餐开始，六节情景对话课都可以免费练。','اطلب غداءك بالصينية. دروس المحادثة الستة مجانية.'),
    productsInquiryButton: tr('Try a free lesson','免费试一课','جرّب درسًا مجانيًا'),
    servicesPageTitle: tr('Translation & tutoring','翻译与一对一辅导','الترجمة والدروس الفردية'),
    servicesPageLead: tr('Write to us for a translation quote or to arrange a private lesson. Both are booked separately from courses.','发邮件询问翻译报价或预约单独辅导。两项服务均与课程分开计费。','راسلنا للحصول على عرض ترجمة أو لترتيب درس خاص. تُحجز الخدمتان بشكل مستقل عن الدورات.'),
    serviceBoundaryTitle: tr('What to include','询价时请附上','ماذا تكتب في رسالتك؟'),
    serviceBoundaryLead: tr('For translations, tell us the subject, word count and deadline. For tutoring, share your level, time zone and a question you’d like to work on.','翻译请说明文档领域、字数和截止日期。预约辅导请附上你的水平、时区和一个想解决的问题。','للترجمة، حدّد الموضوع وعدد الكلمات والموعد النهائي. وللدروس، اذكر مستواك ومنطقتك الزمنية وسؤالًا تريد العمل عليه.'),
    serviceInquiryButton: tr('Email us','发送邮件','راسلنا'),
    checkoutTitle: tr('Course enrollment','课程报名','التسجيل في دورة'),
    checkoutEyebrow: tr('Mandarin','中文课程','اللغة الصينية'),
    productSelectLabel: tr('Course','选择课程','الدورة'),
    summaryEyebrow: tr('Order summary','订单明细','ملخص الطلب'),
    summarySelectionLabel: tr('Course','课程','الدورة'),
    summaryPriceLabel: tr('Price','价格','السعر'),
    courseRequestButton: tr('Ask by email','邮件咨询','استفسر بالبريد'),
    backToCourses: tr('Back to courses','返回课程','العودة إلى الدورات'),
    contactEmailLabel: tr('Email','邮箱','البريد الإلكتروني'),
    courseStatus: tr('Enrollment for this course has not opened yet.','这门单课尚未开放报名。','لم يُفتح التسجيل في هذه الدورة بعد.'),
    enrollmentNote: tr('Email us to ask about the materials and release date.','可通过邮件咨询课件与开课日期。','راسلنا للاستفسار عن المواد وتاريخ الإتاحة.')
  };
  return { lang, tr, labels, icon };
})();
