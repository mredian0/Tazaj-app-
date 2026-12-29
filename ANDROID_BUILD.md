# دليل إنشاء نسخة APK لتطبيق طازج

تم تجهيز مشروع **أندرويد (Capacitor)** بالكامل داخل المجلد `android/` مع هوية تطبيق **طازج** (الاسم بالعربية، الأيقونة المتكيفة بألوان الزمرد الداكن، وشاشة البداية).

## المتطلبات على جهازك
1. **Node.js** إصدار 22 أو أحدث.
2. **Android Studio** (مع تثبيت Android SDK 36 وأدوات Gradle).
3. **JDK 21** (يأتي مدمجاً عادةً مع Android Studio).

## خطوات استخراج ملف APK

### 1. تثبيت الاعتمادات ومزامنة المشروع
بعد تنزيل ملفات المشروع على جهازك، افتح الطرفية (Terminal) داخل مجلد المشروع ونفّذ:

```bash
npm install
npm run android:prepare
```

الأمر `npm run android:prepare` يقوم ببناء نسخة الويب داخل `dist/` ثم نسخها تلقائياً إلى داخل مجلد `android/`.

### 2. فتح المشروع في Android Studio
نفّذ الأمر:

```bash
npm run cap:open:android
```

أو افتح برنامج **Android Studio** واختر **Open** ثم حدد المجلد `android/`، وانتظر حتى ينتهي من مزامنة Gradle.

### 3. إنشاء ملف APK

- **نسخة تجريبية سريعة (Debug APK):**
  من القائمة العلوية في Android Studio اختر:
  `Build` ← `Build Bundle(s) / APK(s)` ← `Build APK(s)`
  ستجد الملف الناتج في:
  `android/app/build/outputs/apk/debug/app-debug.apk`

- **نسخة رسمية للنشر (Signed Release APK):**
  من القائمة العلوية اختر:
  `Build` ← `Generate Signed Bundle / APK...`
  ثم اختر `APK` واتبع خطوات إنشاء أو اختيار مفتاح التوقيع (`Keystore`)، ثم اختر `release`.

### 4. البناء عبر سطر الأوامر (اختياري)
من داخل مجلد `android/`:

- على Windows:
  ```bash
  gradlew.bat assembleDebug
  ```
- على macOS / Linux:
  ```bash
  ./gradlew assembleDebug
  ```

## ملاحظات مهمة
- عند تعديل أي كود في التطبيق لاحقاً، شغّل `npm run android:prepare` قبل إعادة بناء الـ APK.
- معرف التطبيق (`applicationId`): `com.tazaj.marketplace` — يمكنك تعديله من `capacitor.config.ts` و `android/app/build.gradle` إذا رغبت.
