import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/utils/validators.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';
import 'package:pharmafinder/core/widgets/error_banner.dart';
import 'package:pharmafinder/core/widgets/phone_field.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/password_field.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/password_strength_bar.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  static const _identifierProblem =
      'اكتب بريد إلكتروني صحيح أو رقم موبايل مصري أو دولي بكود البلد.';

  final _scroll = ScrollController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();

  bool _accepted = false;
  bool _pending = false;
  String? _nameError;
  String? _phoneError;
  String? _emailError;
  String? _passwordError;
  String? _formError;

  // الرقم أو الإيميل اللي السيرفر قال إنه مسجل قبل كده
  String? _duplicatePhone;
  String? _duplicateEmail;

  @override
  void dispose() {
    _scroll.dispose();
    _name.dispose();
    _phone.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  // الخانات فوق والزرار تحت: نطلع للخطأ عشان المريض يشوفه
  void _showFieldError() {
    unawaited(
      _scroll.animateTo(
        0,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeOut,
      ),
    );
  }

  Future<void> _submit() async {
    final name = _name.text.trim();
    final phone = Validators.normalizePhone(_phone.text);
    final email = Validators.normalizeEmail(_email.text);
    final hasPhone = _phone.text.trim().isNotEmpty;
    final hasEmail = _email.text.trim().isNotEmpty;

    setState(() {
      _nameError = name.isEmpty ? 'اكتب اسمك بالكامل.' : null;
      // لازم واحد منهم على الأقل، واللي اتكتب يكون صحيح
      _phoneError = phone == null && (hasPhone || !hasEmail)
          ? _identifierProblem
          : null;
      _emailError = email == null && hasEmail ? _identifierProblem : null;
      _passwordError = Validators.passwordProblem(_password.text);
      _formError = null;
      _duplicatePhone = null;
      _duplicateEmail = null;
      _pending = [
        _nameError,
        _phoneError,
        _emailError,
        _passwordError,
      ].every((error) => error == null);
    });
    if (!_pending) return _showFieldError();

    try {
      // لو نجح، الـ router بينقله لوحده
      await context.read<AuthCubit>().register(
        fullName: name,
        password: _password.text,
        phone: phone,
        email: email,
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        if (error.code == ApiException.duplicateIdentifier) {
          if (error.fields.contains('phone')) _duplicatePhone = phone;
          if (error.fields.contains('email')) _duplicateEmail = email;
        }
        if (_duplicatePhone == null && _duplicateEmail == null) {
          _formError = authErrorText(
            error.code,
            fallback: 'تعذّر إنشاء الحساب. حاول تاني.',
          );
        } else {
          _showFieldError();
        }
      });
    } finally {
      if (mounted) setState(() => _pending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final duplicatePhone = _duplicatePhone;
    final duplicateEmail = _duplicateEmail;
    final formError = _formError;

    return Scaffold(
      backgroundColor: AppColors.surface,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        title: const Text('إنشاء حساب'),
      ),
      body: SafeArea(
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.all(AppSpacing.screenAuth),
          children: [
            const Text(
              'حساب واحد تتابع منه كل طلباتك وتقييماتك.',
              style: AppTextStyles.bodySecondary,
            ),
            const SizedBox(height: AppSpacing.lg),

            AppTextField(
              controller: _name,
              label: 'الاسم بالكامل',
              icon: Icons.person_outline,
              errorText: _nameError,
              keyboardType: TextInputType.name,
              maxLength: 100,
            ),
            const SizedBox(height: AppSpacing.lg),

            PhoneField(
              controller: _phone,
              errorText: _phoneError,
              error: duplicatePhone == null
                  ? null
                  : ErrorBanner(
                      message: 'الرقم ده مسجّل بحساب تاني.',
                      actionLabel: 'سجّل الدخول بالرقم ده بدلًا من ذلك',
                      onAction: () => context.pop(duplicatePhone),
                    ),
            ),
            const SizedBox(height: AppSpacing.lg),

            AppTextField(
              controller: _email,
              label: 'البريد الإلكتروني',
              optional: true,
              icon: Icons.mail_outline,
              hint: 'name@example.com',
              errorText: _emailError,
              error: duplicateEmail == null
                  ? null
                  : ErrorBanner(
                      message: 'البريد ده مسجّل بحساب تاني.',
                      actionLabel: 'سجّل الدخول بالبريد ده بدلًا من ذلك',
                      onAction: () => context.pop(duplicateEmail),
                    ),
              keyboardType: TextInputType.emailAddress,
              textDirection: TextDirection.ltr,
              maxLength: 255,
            ),
            const SizedBox(height: AppSpacing.lg),

            PasswordField(controller: _password, errorText: _passwordError),
            PasswordStrengthBar(controller: _password),
            const SizedBox(height: AppSpacing.sm),

            CheckboxListTile(
              value: _accepted,
              onChanged: (value) => setState(() => _accepted = value!),
              controlAffinity: ListTileControlAffinity.leading,
              contentPadding: EdgeInsets.zero,
              activeColor: AppColors.secondary,
              title: const Text(
                'موافق على الشروط وسياسة الخصوصية',
                style: AppTextStyles.body,
              ),
            ),

            if (formError != null) ...[
              const SizedBox(height: AppSpacing.sm),
              ErrorBanner(message: formError),
            ],
            const SizedBox(height: AppSpacing.lg),

            // من غير الموافقة الزرار مش بيشتغل
            ElevatedButton(
              onPressed: _accepted && !_pending ? _submit : null,
              child: Text(_pending ? 'جاري إنشاء الحساب…' : 'إنشاء الحساب'),
            ),
            const SizedBox(height: AppSpacing.sm),
            Wrap(
              alignment: WrapAlignment.center,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                const Text('عندك حساب؟', style: AppTextStyles.bodySecondary),
                TextButton(
                  onPressed: _pending ? null : () => context.pop(),
                  child: const Text('تسجيل الدخول'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
