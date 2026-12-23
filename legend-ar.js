/* معجم الكلمات — Arabic legend for the English inside the editors.
 *
 * Additive on purpose: this file never touches the editor it sits next to.
 * It draws one floating button and one panel of its own, outside the app's
 * DOM, so the wrapped program keeps running exactly as it was.
 *
 *   <script src="legend-ar.js" data-legend="photo" defer></script>
 *
 * data-legend picks the word list: photo | film | light.
 * Every English word below was read off that editor's own interface.
 */
(function () {
  'use strict';

  var script = document.currentScript || (function () {
    var all = document.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      if (/legend-ar\.js/.test(all[i].src || '')) return all[i];
    }
    return null;
  })();
  var KEY = (script && script.getAttribute('data-legend')) || 'photo';

  var LISTS = {
    photo: {
      title: 'معجم فوتو مو جمال',
      lead: 'الكلمات اللي هتلاقيها جوه المحرّر، ومعناها بالعربي. المحرّر نفسه إنجليزي من جوه.',
      groups: [
        ['الملف', [
          ['File', 'ملف', 'القايمة الأولى: الملفات والتصدير والطباعة.'],
          ['New', 'جديد', 'صفحة بيضا جديدة.'],
          ['Open', 'افتح', 'يفتح صورة من جهازك.'],
          ['Save', 'احفظ', 'يحفظ الشغل.'],
          ['Save As', 'احفظ باسم', 'يحفظ نسخة باسم تاني.'],
          ['Export As', 'صدّر بصيغة', 'يطلّع الصورة ملف (PNG أو JPG أو غيره).'],
          ['Print', 'اطبع', 'يودّي الصورة للطابعة.']
        ]],
        ['التحرير', [
          ['Edit', 'تحرير', 'قايمة التعديل.'],
          ['Undo', 'تراجع', 'يرجّع آخر خطوة.'],
          ['Redo', 'إعادة', 'يرجّع اللي اتلغى.'],
          ['Cut', 'قص', 'يشيل الجزء المحدد.'],
          ['Copy', 'انسخ', 'ياخد نسخة من المحدد.'],
          ['Paste', 'الصق', 'يحط اللي نسخته.'],
          ['Free Transform', 'تحويل حر', 'تكبير وتدوير ولي المحدد.'],
          ['Fill', 'تعبئة', 'يملا المكان المحدد بلون.'],
          ['Stroke', 'حدود', 'يرسم خط حوالين الشكل.']
        ]],
        ['الصورة', [
          ['Image Size', 'مقاس الصورة', 'أبعاد الصورة بالبكسل.'],
          ['Canvas Size', 'مقاس اللوحة', 'مساحة الشغل نفسها، مش الصورة.'],
          ['Crop', 'قص', 'يشيل الأطراف الزيادة.'],
          ['Trim', 'تشذيب', 'يقص الحواف الفاضية لوحدها.'],
          ['Reveal All', 'أظهر الكل', 'يرجّع اللي خرج بره اللوحة.'],
          ['Auto Tone', 'تلقائي للدرجات', 'يظبط الإضاءة لوحده.'],
          ['Auto Contrast', 'تلقائي للتباين', 'يظبط الفرق بين الفاتح والغامق.'],
          ['Auto Color', 'تلقائي للألوان', 'يصلّح ميل الألوان.'],
          ['Equalize', 'توزيع متساوي', 'يوزّع الدرجات بالتساوي.'],
          ['Levels', 'المستويات', 'تحكّم في الغامق والفاتح.'],
          ['Curves', 'المنحنيات', 'تحكّم أدق في الإضاءة والألوان.'],
          ['Hue/Saturation', 'اللون والتشبع', 'يغيّر درجة اللون وقوته.']
        ]],
        ['الطبقات', [
          ['Layer', 'طبقة', 'كل عنصر في الصورة على طبقة لوحده.'],
          ['Layer via Copy', 'طبقة بالنسخ', 'يعمل طبقة جديدة من المحدد.'],
          ['Layer Style', 'ستايل الطبقة', 'ظل وحواف وتوهج على الطبقة.'],
          ['Opacity', 'الشفافية', 'قد إيه الطبقة باينة.'],
          ['Blend Mode', 'طريقة الدمج', 'الطبقة بتختلط إزاي باللي تحتها.']
        ]],
        ['التحديد', [
          ['Select', 'تحديد', 'قايمة اختيار جزء من الصورة.'],
          ['Select Subject', 'حدد العنصر', 'يحدد الشخص أو الحاجة لوحده.'],
          ['Quick Mask', 'قناع سريع', 'ترسم التحديد بالفرشاة.']
        ]],
        ['العرض', [
          ['View', 'عرض', 'قايمة العرض.'],
          ['Zoom In', 'كبّر', 'يقرّب الصورة.'],
          ['Zoom Out', 'صغّر', 'يبعّد الصورة.'],
          ['Rulers', 'المساطر', 'مسطرة على الجنب وفوق.'],
          ['Grid', 'الشبكة', 'خطوط مساعدة على اللوحة.']
        ]]
      ]
    },

    film: {
      title: 'معجم المحرر الاحترافي',
      lead: 'كلمات المحرر الاحترافي (FilmCraft) زي ما هي في القوايم، ومعناها بالعربي.',
      groups: [
        ['الملف', [
          ['File', 'ملف', 'المشروع والاستيراد والتصدير.'],
          ['New', 'جديد', 'مشروع أو تسلسل جديد.'],
          ['Open Project...', 'افتح مشروع', 'يفتح مشروع من جهازك.'],
          ['Save', 'احفظ', 'يحفظ المشروع.'],
          ['Save As...', 'احفظ باسم', 'نسخة باسم تاني.'],
          ['Save a Copy...', 'احفظ نسخة', 'نسخة منفصلة تسيب الأصل زي ما هو.'],
          ['Import...', 'استيراد', 'يجيب فيديو أو صوت أو صورة من جهازك.'],
          ['Import From', 'استيراد من', 'من كاميرا أو وسائط تانية.'],
          ['Export', 'تصدير', 'يطلّع الفيديو النهائي ملف (H.264).'],
          ['Close Project', 'اقفل المشروع', 'يقفل المشروع من غير ما يقفل البرنامج.'],
          ['Revert', 'رجوع', 'يرجّع آخر نسخة محفوظة.'],
          ['Project Settings', 'إعدادات المشروع', 'ظبط المشروع نفسه.']
        ]],
        ['التحرير', [
          ['Edit', 'تحرير', 'قايمة التعديل.'],
          ['Undo', 'تراجع', 'يرجّع آخر خطوة.'],
          ['Redo', 'إعادة', 'يرجّع اللي اتلغى.'],
          ['Cut', 'قص', 'يشيل المقطع المحدد.'],
          ['Copy', 'انسخ', 'ياخد نسخة من المقطع.'],
          ['Paste', 'الصق', 'يحط اللي نسخته.'],
          ['Paste Insert', 'لصق مع إزاحة', 'يلزق ويحرّك اللي بعده.'],
          ['Clear', 'مسح', 'يشيل المقطع من التايم لاين.'],
          ['Ripple Delete', 'حذف مع سد الفراغ', 'يحذف ويقرّب اللي بعده.'],
          ['Select All', 'حدد الكل', 'يحدد كل حاجة.'],
          ['Duplicate', 'نسخة مكررة', 'يعمل نسخة من المقطع.'],
          ['Preferences', 'الإعدادات', 'ظبط البرنامج.'],
          ['Keyboard Shortcuts...', 'اختصارات الكيبورد', 'تشوف وتغيّر الاختصارات.']
        ]],
        ['المقطع', [
          ['Clip', 'المقطع', 'قطعة الفيديو أو الصوت اللي على التايم لاين.'],
          ['Rename...', 'غيّر الاسم', 'يغيّر اسم المقطع.'],
          ['Make Subclip...', 'اعمل مقطع جواه', 'تاخد جزء من المقطع يبقى مقطع لوحده.'],
          ['Edit Subclip...', 'عدّل المقطع الجواه', 'تظبط بداية ونهاية المقطع الصغير.'],
          ['Edit Offline...', 'الملف مش موجود', 'تدوّر على الملف الأصلي اللي المقطع محتاجه.'],
          ['Source Settings...', 'إعدادات المصدر', 'بيانات الملف الأصلي زي المقاس والفريم ريت.'],
          ['Modify', 'تعديل', 'قايمة تعديلات على المقطع.'],
          ['Video Options', 'خيارات الصورة', 'ظبط الصورة واللون.'],
          ['Audio Options', 'خيارات الصوت', 'ظبط الصوت والمستويات.'],
          ['Speed/Duration...', 'السرعة والمدة', 'تسرّع أو تبطّئ المقطع أو تغيّر طوله.'],
          ['Scene Edit Detection...', 'تقسيم المشاهد', 'يقطّع المقطع لوحده عند كل تغيير مشهد.'],
          ['Enable', 'شغّله', 'يشغّل المقطع أو يوقفه.'],
          ['Link', 'اربط', 'يربط الصوت بالصورة يتحركوا مع بعض.'],
          ['Group', 'اجمعهم', 'يجمع كذا مقطع يتحركوا كواحد.'],
          ['Ungroup', 'فكّهم', 'يفصل المقاطع اللي متجمعة.'],
          ['Nest...', 'اضمّهم في مقطع', 'يحوّل مجموعة مقاطع لمقطع واحد.'],
          ['Insert', 'إدخال', 'يحط المقطع ويزحزح اللي بعده.'],
          ['Overwrite', 'كتابة فوق', 'يحط المقطع مكان اللي تحته.'],
          ['Replace With Clip', 'استبدل بمقطع', 'يستبدل المقطع بغيره.'],
          ['Restore Captions from Source Clip', 'رجّع الترجمة', 'يرجّع الترجمة من الملف الأصلي.'],
          ['Update Metadata...', 'حدّث البيانات', 'يحدّث بيانات المقطع الوصفية.'],
          ['Generate Audio Waveform', 'ارسم شكل الصوت', 'يرسم موجة الصوت على المقطع.'],
          ['Automate to Sequence...', 'رتّب على التايم لاين', 'يرتّب المقاطع المختارة على التايم لاين لوحده.'],
          ['Synchronize...', 'زامن', 'يزامن الصوت مع الصورة.'],
          ['Merge Clips...', 'ادمج المقاطع', 'يدمج المقاطع المختارة في مقطع واحد.'],
          ['Create Multi-Camera Source Sequence...', 'اعمل تسلسل كاميرات', 'يجمع كذا كاميرا في تسلسل واحد.'],
          ['Multi-Camera', 'الكاميرات المتعددة', 'قايمة التحكم في الكاميرات المتعددة.'],
          ['Proxy', 'نسخة خفيفة', 'نسخة أصغر من الملف تخلّي الشغل أسرع.'],
          ['Remix', 'ريمكس للموسيقى', 'يقصّر أو يطوّل الموسيقى على طول المقطع.']
        ]],
        ['المونتاج', [
          ['Sequence', 'التسلسل', 'التايم لاين نفسه اللي بتحط عليه المقاطع.'],
          ['Sequence Settings...', 'إعدادات التسلسل', 'المقاس والفريم ريت.'],
          ['Add Edit', 'قطع', 'يقسم المقطع عند المؤشر (السكينة).'],
          ['Trim Edit', 'قص الطرف', 'يقص أول أو آخر المقطع.'],
          ['Lift', 'ارفع', 'يشيل المقطع ويسيب مكانه فاضي.'],
          ['Extract', 'استخرج', 'يشيل المقطع ويقفل الفراغ.'],
          ['Close Gap', 'اقفل الفراغ', 'يلزق المقاطع على بعض.'],
          ['Apply Video Transition', 'انتقال فيديو', 'يحط انتقال بين مقطعين صورة.'],
          ['Apply Audio Transition', 'انتقال صوت', 'تلاشي في الصوت بين مقطعين.'],
          ['Snap in Timeline', 'الالتصاق', 'المقطع يلزق في بداية اللي جنبه.'],
          ['Linked Selection', 'تحديد مرتبط', 'الصوت والصورة بيتحركوا مع بعض.'],
          ['Add Tracks...', 'زوّد مسار', 'مسار صوت أو صورة جديد.'],
          ['Delete Tracks...', 'امسح مسار', 'يشيل مسار.']
        ]],
        ['الجرافيك', [
          ['Graphics', 'الجرافيك', 'قايمة النصوص والأشكال والرسم.'],
          ['New Layer', 'طبقة جديدة', 'يضيف طبقة جرافيك جديدة.'],
          ['Align to Video Frame', 'حاذي على الفيديو', 'يحاذي الشكل على حدود الصورة.'],
          ['Align to Video Frame as Group', 'حاذي المجموعة', 'يحاذي مجموعة أشكال مع بعض.'],
          ['Align to Selection', 'حاذي على المحدد', 'يحاذي على الشكل اللي مختاره.'],
          ['Distribute', 'وزّع', 'يوزّع الأشكال بالتساوي.'],
          ['Arrange', 'رتّب', 'يجيب الشكل قدام أو يبعته ورا.'],
          ['Select', 'حدّد', 'تختار كل الأشكال أو جزء منها.'],
          ['Reset All Parameters', 'رجّع كل الإعدادات', 'يرجّع الشكل زي ما كان.'],
          ['Reset Duration', 'رجّع المدة', 'يرجّع مدة الشكل الأصلية.'],
          ['Export As Motion Graphics Template...', 'صدّر كقالب', 'يحفظ الشكل كقالب تستخدمه تاني.'],
          ['Install Motion Graphics Template...', 'ثبّت قالب', 'يضيف قالب جرافيك جاهز.'],
          ['Upgrade Caption to Graphic', 'حوّل الترجمة لجرافيك', 'يحوّل الترجمة لشكل تقدر تعدّله.'],
          ['Upgrade to Source Graphic', 'حوّله لجرافيك أصلي', 'يحوّل الشكل لجرافيك كامل التعديل.'],
          ['Replace Fonts in Projects...', 'بدّل الخطوط', 'يغيّر خطوط الجرافيك في المشروع.']
        ]],
        ['العرض', [
          ['View', 'عرض', 'قايمة العرض.'],
          ['Zoom In', 'كبّر', 'يقرّب التايم لاين.'],
          ['Zoom Out', 'صغّر', 'يبعّد التايم لاين.'],
          ['Zoom to Sequence', 'عرض التسلسل كله', 'يشوف المونتاج كله على الشاشة.'],
          ['Playback Resolution', 'دقة التشغيل', 'يقلّل الجودة وقت الشغل عشان يبقى أسرع.'],
          ['Show Rulers', 'المساطر', 'مسطرة زمن على التايم لاين.'],
          ['Appearance', 'الشكل', 'فاتح أو غامق.']
        ]],
        ['النوافذ', [
          ['Window', 'نوافذ', 'تفتح وتقفل لوحات البرنامج.'],
          ['Workspaces', 'مساحات عمل', 'ترتيبات جاهزة للشاشة.'],
          ['Media Browser', 'متصفح الوسائط', 'كل الفيديوهات والصور اللي عندك.'],
          ['Effects', 'المؤثرات', 'مؤثرات وانتقالات جاهزة.'],
          ['Effect Controls', 'تحكّم المؤثر', 'ظبط المؤثر اللي على المقطع.'],
          ['Timeline', 'التايم لاين', 'الشريط الزمني.'],
          ['Program', 'الشاشة الكبيرة', 'اللي بيتعرض في النهاية.'],
          ['Source', 'المصدر', 'المقطع قبل ما تحطه على التايم لاين.'],
          ['Audio Meters', 'مقياس الصوت', 'الصوت واصل لكام فين.'],
          ['History', 'السجل', 'كل خطوة عملتها.'],
          ['Markers', 'علامات', 'تحط علامة عند لحظة معينة.']
        ]],
        ['المساعدة', [
          ['Help', 'المساعدة', 'قايمة المساعدة والروابط.'],
          ['Join the ArtCraft Discord...', 'جروب ديسكورد', 'تدخل جروب الفريق على ديسكورد.'],
          ['ArtCraft Website', 'موقع ArtCraft', 'موقع الفريق اللي عمل البرنامج.'],
          ['FilmCraft on getartcraft.com', 'FilmCraft على موقعهم', 'صفحة البرنامج على موقع ArtCraft.'],
          ['FilmCraft on GitHub', 'FilmCraft على GitHub', 'الكود المفتوح للبرنامج.'],
          ['Report an Issue...', 'بلّغ عن مشكلة', 'تبلّغ الفريق لو فيه عطل.'],
          ['Reveal Log Files...', 'ملفات السجل', 'تفتح ملفات السجل بتاعة البرنامج.'],
          ['System Compatibility Report...', 'تقرير التوافق', 'يقول جهازك ينفع يشغّل البرنامج ولا لأ.'],
          ['Check for Updates...', 'شوف تحديث', 'يدوّر على نسخة جديدة.'],
          ['About FilmCraft', 'عن البرنامج', 'بيانات النسخة والفريق.'],
          ['FilmCraft Help...', 'مساعدة FilmCraft', 'يفتح دليل الاستخدام (F1).']
        ]]
      ]
    },

    light: {
      title: 'معجم استوديو الصور',
      lead: 'كلمات استوديو الصور (LightCraft) زي ما هي جوه البرنامج، ومعناها بالعربي.',
      groups: [
        ['الملف والمكتبة', [
          ['Import Photos', 'استيراد صور', 'يجيب صور من جهازك للمكتبة.'],
          ['Import Lightroom Catalog', 'استيراد كتالوج لايت روم', 'ينقل مكتبة لايت روم عندك.'],
          ['Export', 'تصدير', 'يطلّع الصور ملفات.'],
          ['Export As', 'تصدير بصيغة', 'تختار الصيغة والمقاس.'],
          ['Back Up Library', 'نسخة احتياطية', 'يعمل باك أب للمكتبة على جهازك.'],
          ['Restore Library from Backup...', 'استرجاع من نسخة', 'يرجّع المكتبة من الباك أب.'],
          ['Library', 'المكتبة', 'كل صورك.'],
          ['Grid', 'شبكة', 'الصور صغيرة كلها في شاشة واحدة.'],
          ['Loupe', 'صورة كبيرة', 'صورة واحدة كبيرة.'],
          ['Compare', 'مقارنة', 'صورتين جنب بعض.'],
          ['Rating', 'تقييم', 'نجوم على الصورة.'],
          ['Pick', 'علّم مختارة', 'تفصل الحلو من الوحش.'],
          ['Keywords', 'كلمات مفتاحية', 'وسوم تدوّر بيها بعدين.'],
          ['Stack', 'تكديس', 'يجمع الصور المتشابهة في بعض.']
        ]],
        ['التحرير', [
          ['Undo', 'تراجع', 'يرجّع آخر خطوة.'],
          ['Redo', 'إعادة', 'يرجّع اللي اتلغى.'],
          ['Copy Settings', 'انسخ الإعدادات', 'ياخد تعديلات صورة.'],
          ['Paste Settings', 'الصق الإعدادات', 'يحطها على صورة تانية.'],
          ['Auto Crop', 'قص تلقائي', 'يعدّل الميل لوحده.'],
          ['Crop', 'قص', 'تحدد الإطار.'],
          ['Rotate', 'تدوير', 'يلف الصورة.']
        ]],
        ['الإضاءة واللون', [
          ['Exposure', 'التعريض', 'قد إيه الصورة فاتحة أو غامقة.'],
          ['Contrast', 'التباين', 'الفرق بين الفاتح والغامق.'],
          ['Highlights', 'الإضاءة العالية', 'المناطق الفاتحة.'],
          ['Shadows', 'الظلال', 'المناطق الغامقة.'],
          ['Whites', 'الأبيض', 'أفتح نقطة.'],
          ['Blacks', 'الأسود', 'أغمق نقطة.'],
          ['Temperature', 'حرارة اللون', 'أصفر (دافي) أو أزرق (بارد).'],
          ['Tint', 'الصبغة', 'أخضر أو أرجواني.'],
          ['Vibrance', 'تشبع ذكي', 'يقوّي الألوان الهادیة من غير ما يحرقها.'],
          ['Saturation', 'التشبع', 'قوة كل الألوان.'],
          ['Clarity', 'الوضوح', 'يفرّق التفاصيل في النص.'],
          ['Texture', 'الملمس', 'تفاصيل الجلد والشعر.'],
          ['Dehaze', 'إزالة الضباب', 'يشيل الشبورة من الصورة.'],
          ['Tone Curve', 'منحنى الدرجات', 'تحكّم يدوي في الغامق والفاتح.'],
          ['Color Mixer', 'خلط الألوان', 'تغيّر كل لون لوحده.'],
          ['Color Grading', 'تدرّج الألوان', 'لون للظل ولون للنور.'],
          ['Sharpening', 'الحدة', 'يوضّح التفاصيل.'],
          ['Noise', 'التشويش', 'ينضّف الحبيبات.'],
          ['Vignette', 'تظليل الحواف', 'يغمّق أو يفتّح الأطراف.'],
          ['Grain', 'حبيبات', 'يحط حبيبات زي الفيلم.']
        ]],
        ['أدوات', [
          ['Masks', 'أقنعة', 'تعدّل جزء من الصورة بس.'],
          ['Spots', 'بقع', 'يشيل حاجة صغيرة من الصورة.'],
          ['Red Eye', 'العين الحمرا', 'يشيل احمرار العين من الفلاش.'],
          ['Lens Blur', 'عزل الخلفية', 'يضبّب الخلفية ويصفّي الوش.'],
          ['Lens Corrections', 'تصحيح العدسة', 'يصلّح تشويه العدسة.'],
          ['Transform', 'تصحيح الميل', 'يعدّل ميل المباني.'],
          ['Zoom In', 'كبّر', 'يقرّب.'],
          ['Zoom Out', 'صغّر', 'يبعّد.'],
          ['Fit', 'على المقاس', 'الصورة تبان كاملة في الشاشة.'],
          ['100%', 'حجم حقيقي', 'بكسل مقابل بكسل.']
        ]]
      ]
    }
  };

  var data = LISTS[KEY] || LISTS.photo;

  /* Permanent dismissal is gone on purpose: this panel is the only bridge into
     an English editor, so it must always be recoverable. The old flag is wiped
     on boot so anyone who pressed the old button gets the legend back, and the
     new hide lasts for the browser session only. */
  var STORE_OLD = 'mg.legend.off.' + KEY;
  var STORE_HIDE = 'mg.legend.hide.v2.' + KEY;

  function forgetOld() {
    try { localStorage.removeItem(STORE_OLD); } catch (e) {}
  }

  function hiddenForNow() {
    try { return sessionStorage.getItem(STORE_HIDE) === '1'; } catch (e) { return false; }
  }

  var CSS = [
    '.mg-lg-btn{position:fixed;left:12px;bottom:12px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;',
    'height:38px;padding:0 14px;border-radius:999px;border:1px solid rgba(0,213,255,.45);',
    'background:linear-gradient(135deg,rgba(14,165,233,.92),rgba(124,58,237,.92));color:#fff;',
    'font:700 13.5px/1 CairoLocal,"Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif;',
    'cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45);white-space:nowrap}',
    '.mg-lg-btn:hover{filter:brightness(1.08)}',
    '.mg-lg-btn svg{width:16px;height:16px;flex:0 0 auto;fill:none;stroke:#fff;stroke-width:1.8}',
    '.mg-lg-btn.mg-lg-fs{display:none;left:12px;top:12px;bottom:auto}',
    'body.is-fs .mg-lg-btn.mg-lg-fs{display:inline-flex}',
    'body.is-fs .mg-lg-btn:not(.mg-lg-fs){display:none}',
    '.mg-lg-wrap{position:fixed;z-index:2147483001;top:70px;right:150px;width:min(300px,calc(100vw - 24px));',
    'max-height:calc(100vh - 190px);display:none;flex-direction:column;overflow:hidden;',
    'direction:rtl;text-align:right;color:#EEF2FA;',
    'font-family:CairoLocal,"Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif;',
    'background:rgba(11,16,32,.985);border:1px solid #243048;border-radius:16px;',
    'box-shadow:0 24px 60px rgba(0,0,0,.6);backdrop-filter:blur(10px)}',
    '.mg-lg-wrap.mg-lg-open{display:flex}',
    '.mg-lg-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #243048;',
    'background:linear-gradient(135deg,rgba(0,213,255,.10),rgba(177,92,255,.12))}',
    '.mg-lg-head b{font-size:15px;font-weight:800;flex:1 1 auto}',
    '.mg-lg-x{width:30px;height:30px;flex:0 0 auto;border-radius:9px;border:1px solid #2c3a55;background:#151E30;',
    'color:#cfd8ea;font:400 18px/1 Tahoma,sans-serif;cursor:pointer}',
    '.mg-lg-x:hover{border-color:#00D5FF;color:#fff}',
    '.mg-lg-lead{margin:0;padding:10px 14px;color:#9FB0C9;font-size:12.5px;line-height:1.7;border-bottom:1px solid #1b2540}',
    '.mg-lg-body{overflow:auto;padding:6px 10px 10px;-webkit-overflow-scrolling:touch}',
    '.mg-lg-g{margin:10px 4px 6px;font-size:12px;font-weight:800;color:#00D5FF;letter-spacing:.2px}',
    '.mg-lg-g::after{content:"";display:block;height:1px;margin-top:6px;background:linear-gradient(90deg,rgba(0,213,255,.45),transparent)}',
    '.mg-lg-r{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;padding:8px 10px;border-radius:10px;',
    'border:1px solid transparent;margin:0 0 4px;background:rgba(255,255,255,.035)}',
    '.mg-lg-r:hover{background:rgba(255,255,255,.07);border-color:#2c3a55}',
    '.mg-lg-en{direction:ltr;unicode-bidi:isolate;font:700 13px/1.35 "Segoe UI",Tahoma,Arial,sans-serif;',
    'color:#fff;background:rgba(0,213,255,.12);border:1px solid rgba(0,213,255,.28);border-radius:7px;',
    'padding:2px 7px;align-self:start;white-space:nowrap}',
    '.mg-lg-ar{font-size:13.5px;font-weight:700;color:#F4F7FF;line-height:1.4}',
    '.mg-lg-do{grid-column:1/-1;font-size:12.5px;color:#A9B7CC;line-height:1.65;margin-top:2px}',
    '.mg-lg-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;',
    'border-top:1px solid #243048;background:rgba(8,11,20,.9)}',
    '.mg-lg-foot span{font-size:11.5px;color:#7E8CA6}',
    '.mg-lg-off{background:transparent;border:1px solid #2c3a55;color:#c8d2e4;border-radius:8px;',
    'font:inherit;font-size:12px;padding:5px 10px;cursor:pointer}',
    '.mg-lg-off:hover{border-color:#ff8a7a;color:#ffd9d2}',
    '@media (max-width:1100px){',
    '.mg-lg-wrap{right:12px;width:min(330px,calc(100vw - 24px));max-height:calc(100vh - 120px)}',
    '}',
    '@media (max-width:560px){',
    '.mg-lg-wrap{top:auto;left:0;right:0;bottom:0;width:auto;max-height:74vh;border-radius:16px 16px 0 0}',
    '.mg-lg-btn{left:10px;bottom:56px;top:auto}',
    '.mg-lg-btn.mg-lg-fs{top:auto;bottom:56px}',
    '.mg-lg-r{padding:9px 10px}',
    '}'
  ].join('');

  function boot() {
    forgetOld();
    if (hiddenForNow()) return;
    if (document.getElementById('mg-lg-wrap')) return;

    var style = document.createElement('style');
    style.id = 'mg-lg-css';
    style.appendChild(document.createTextNode(CSS));
    document.head.appendChild(style);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mg-lg-btn';
    btn.id = 'mg-lg-btn';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'mg-lg-wrap');
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15.5H6.5A2.5 2.5 0 0 0 4 21V5.5Z"/><path d="M8 7.5h7M8 11h7"/></svg><span>معجم الكلمات</span>';

    var wrap = document.createElement('div');
    wrap.className = 'mg-lg-wrap';
    wrap.id = 'mg-lg-wrap';
    wrap.dir = 'rtl';
    wrap.lang = 'ar';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', data.title);

    var head = document.createElement('div');
    head.className = 'mg-lg-head';
    var t = document.createElement('b');
    t.textContent = data.title;
    var x = document.createElement('button');
    x.type = 'button';
    x.className = 'mg-lg-x';
    x.setAttribute('aria-label', 'إغلاق');
    x.textContent = '\u00d7';
    head.appendChild(t);
    head.appendChild(x);

    var lead = document.createElement('p');
    lead.className = 'mg-lg-lead';
    lead.textContent = data.lead;

    var body = document.createElement('div');
    body.className = 'mg-lg-body';
    data.groups.forEach(function (g) {
      var h = document.createElement('div');
      h.className = 'mg-lg-g';
      h.textContent = g[0];
      body.appendChild(h);
      g[1].forEach(function (row) {
        var r = document.createElement('div');
        r.className = 'mg-lg-r';
        var en = document.createElement('span');
        en.className = 'mg-lg-en';
        en.textContent = row[0];
        var ar = document.createElement('span');
        ar.className = 'mg-lg-ar';
        ar.textContent = row[1];
        var doIt = document.createElement('span');
        doIt.className = 'mg-lg-do';
        doIt.textContent = row[2];
        r.appendChild(en);
        r.appendChild(ar);
        r.appendChild(doIt);
        body.appendChild(r);
      });
    });

    var foot = document.createElement('div');
    foot.className = 'mg-lg-foot';
    var note = document.createElement('span');
    note.textContent = 'الأسماء الإنجليزي زي ما هي على الشاشة';
    var off = document.createElement('button');
    off.type = 'button';
    off.className = 'mg-lg-off';
    off.textContent = 'إخفا مؤقت';
    foot.appendChild(note);
    foot.appendChild(off);

    wrap.appendChild(head);
    wrap.appendChild(lead);
    wrap.appendChild(body);
    wrap.appendChild(foot);

    var btnFs = btn.cloneNode(true);
    btnFs.classList.add('mg-lg-fs');
    btnFs.id = 'mg-lg-btn-fs';

    document.body.appendChild(btn);
    document.body.appendChild(btnFs);
    document.body.appendChild(wrap);

    /* The pill must never sit on something clickable. The editor next door has
       its own buttons in the same corners (its tools and help buttons sit
       bottom-left), so the pill tries a few spots and takes the first clear one. */
    function legendOwned(el) {
      return !!(el && el.closest && el.closest('#mg-lg-wrap,#mg-lg-btn,#mg-lg-btn-fs'));
    }
    function collectObstacles() {
      var out = [];
      function scan(doc, ox, oy) {
        var els = doc.querySelectorAll('a,button,[role="button"],input,select,textarea,summary');
        for (var i = 0; i < els.length; i++) {
          var e = els[i];
          if (legendOwned(e)) continue;
          var r = e.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          var cs = doc.defaultView && doc.defaultView.getComputedStyle(e);
          if (cs && (cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0')) continue;
          out.push({ l: ox + r.left, t: oy + r.top, r: ox + r.right, b: oy + r.bottom });
        }
      }
      scan(document, 0, 0);
      var frames = document.querySelectorAll('iframe');
      for (var j = 0; j < frames.length; j++) {
        var d = null;
        try { d = frames[j].contentDocument; } catch (e) {}
        if (!d) continue;
        var fr = frames[j].getBoundingClientRect();
        if (fr.width < 1) continue;
        scan(d, fr.left, fr.top);
      }
      return out;
    }
    function overlaps(rect, list, pad) {
      for (var i = 0; i < list.length; i++) {
        var o = list[i];
        if (rect.l < o.r + pad && rect.r > o.l - pad && rect.t < o.b + pad && rect.b > o.t - pad) return true;
      }
      return false;
    }
    function place() {
      var W = innerWidth, H = innerHeight;
      var br = btn.getBoundingClientRect().width ? btn.getBoundingClientRect() : btnFs.getBoundingClientRect();
      var w = Math.round(br.width) || 141;
      var h = Math.round(br.height) || 38;
      /* On a phone the footer stacks into three rows, so the pill starts well
         above it instead of sitting on the licence lines. */
      var base = W <= 560 ? 168 : 12;
      var cands = [
        { left: 12, bottom: base },
        { right: 12, bottom: base },
        { left: 12, bottom: base + 52 },
        { right: 12, bottom: base + 52 },
        { left: 12, top: 12 },
        { right: 12, top: 12 }
      ];
      var obs = collectObstacles(), pick = null, i, c, l, t, rect;
      for (i = 0; i < cands.length; i++) {
        c = cands[i];
        l = (c.left != null) ? c.left : W - c.right - w;
        t = (c.top != null) ? c.top : H - c.bottom - h;
        rect = { l: l, t: t, r: l + w, b: t + h };
        if (rect.l < 0 || rect.t < 0 || rect.r > W || rect.b > H) continue;
        if (overlaps(rect, obs, 6)) continue;
        pick = c; break;
      }
      if (!pick) return;
      l = (pick.left != null) ? pick.left : W - pick.right - w;
      t = (pick.top != null) ? pick.top : H - pick.bottom - h;
      [btn, btnFs].forEach(function (b) {
        b.style.left = l + 'px';
        b.style.top = t + 'px';
        b.style.right = 'auto';
        b.style.bottom = 'auto';
      });
    }
    function replace() {
      place();
      setTimeout(place, 400);
      setTimeout(place, 1200);
      setTimeout(place, 2600);
      setTimeout(place, 5000);
    }
    replace();
    addEventListener('resize', place);
    if (window.MutationObserver) {
      new MutationObserver(place).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    function setOpen(on) {
      wrap.classList.toggle('mg-lg-open', !!on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      btnFs.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) {
        wrap.scrollTop = 0;
        x.focus();
      } else {
        btn.focus();
      }
    }
    function toggle() { setOpen(!wrap.classList.contains('mg-lg-open')); }

    btn.addEventListener('click', toggle);
    btnFs.addEventListener('click', toggle);
    x.addEventListener('click', function () { setOpen(false); });
    /* Two steps, and the hide lasts only until the tab is closed. */
    var armed = false, armTimer = null;
    function disarm() {
      armed = false;
      off.textContent = 'إخفا مؤقت';
      if (armTimer) { clearTimeout(armTimer); armTimer = null; }
    }
    off.addEventListener('click', function () {
      if (!armed) {
        armed = true;
        off.textContent = 'متأكد؟ اضغط تاني';
        if (armTimer) clearTimeout(armTimer);
        armTimer = setTimeout(disarm, 6000);
        return;
      }
      disarm();
      try { sessionStorage.setItem(STORE_HIDE, '1'); } catch (e) {}
      setOpen(false);
      wrap.parentNode && wrap.parentNode.removeChild(wrap);
      btn.parentNode && btn.parentNode.removeChild(btn);
      btnFs.parentNode && btnFs.parentNode.removeChild(btnFs);
    });

    /* The editor next door listens on the same keys. While the pointer or the
       focus is inside the panel, the panel keeps those keys to itself. */
    wrap.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { setOpen(false); }
      e.stopPropagation();
    });
    wrap.addEventListener('keyup', function (e) { e.stopPropagation(); });
    wrap.addEventListener('keypress', function (e) { e.stopPropagation(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && wrap.classList.contains('mg-lg-open')) setOpen(false);
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
