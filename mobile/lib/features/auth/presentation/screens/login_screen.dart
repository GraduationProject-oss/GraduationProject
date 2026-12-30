import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(AppSpacing.screenAuth),
          children: [
            const SizedBox(height: AppSpacing.xxxl),

            // العنوان
            const Text('تسجيل الدخول', style: AppTextStyles.headline),
            const SizedBox(height: AppSpacing.sm),
            const Text(
              'أهلاً بيك تاني! سجّل دخولك عشان تتابع طلباتك.',
              style: AppTextStyles.bodySecondary,
            ),
            const SizedBox(height: AppSpacing.xxxl),

            // رقم الموبايل
            const Text('رقم الموبايل', style: AppTextStyles.label),
            const SizedBox(height: AppSpacing.sm),
            const TextField(
              keyboardType: TextInputType.phone,
              textDirection: TextDirection.ltr,
              decoration: InputDecoration(hintText: '01X XXXX XXXX'),
            ),
            const SizedBox(height: AppSpacing.lg),

            // كلمة المرور
            const Text('كلمة المرور', style: AppTextStyles.label),
            const SizedBox(height: AppSpacing.sm),
            const TextField(
              obscureText: true,
              decoration: InputDecoration(hintText: '••••••••'),
            ),

            // نسيت كلمة المرور
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton(
                onPressed: () {}, // FL-02
                child: const Text('نسيت كلمة المرور؟'),
              ),
            ),
            const SizedBox(height: AppSpacing.md),

            // زرار الدخول
            ElevatedButton(
              onPressed: () => context.go(Routes.requests),
              child: const Text('تسجيل الدخول'),
            ),
            const SizedBox(height: AppSpacing.xxl),

            const Row(
              children: [
                Expanded(child: Divider()),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: AppSpacing.md),
                  child: Text('أو', style: AppTextStyles.caption),
                ),
                Expanded(child: Divider()),
              ],
            ),
            const SizedBox(height: AppSpacing.xxl),

            // Google
            OutlinedButton(
              onPressed: () {}, // FL-02
              child: const Text('المتابعة باستخدام Google'),
            ),
            const SizedBox(height: AppSpacing.xl),

            // إنشاء حساب
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Text('معندكش حساب؟', style: AppTextStyles.bodySecondary),
                TextButton(
                  onPressed: () {}, // FL-02
                  child: const Text('إنشاء حساب'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
