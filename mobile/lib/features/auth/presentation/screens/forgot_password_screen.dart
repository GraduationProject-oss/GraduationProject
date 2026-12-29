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
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/password_field.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/password_strength_bar.dart';

// 3 خطوات: الإيميل ← الكود وكلمة المرور الجديدة ← تم
class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

// RestorationMixin: المريض بيخرج يجيب الكود من الإيميل، فلو Android قفل
// التطبيق يرجع لنفس الخطوة. الكود وكلمة المرور مش بيتحفظوا
class _ForgotPasswordScreenState extends State<ForgotPasswordScreen>
    with RestorationMixin {
  // السيرفر بيبعت كود واحد في الدقيقة
  static const _resendSeconds = 60;

  final _scroll = ScrollController();
  final _email = RestorableTextEditingController();
  final _sentTo = RestorableStringN(null); // null = لسه في خطوة الإيميل
  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();

  Timer? _timer;
  int _secondsLeft = 0;
  bool _pending = false;
  bool _done = false;
  String? _emailError;
  String? _codeError;
  String? _passwordError;
  String? _confirmationError;
  String? _formError;

  @override
  String get restorationId => 'forgot_password';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_email, 'email');
    registerForRestoration(_sentTo, 'sent_to');
  }

  @override
  void dispose() {
    _timer?.cancel();
    _scroll.dispose();
    _email.dispose();
    _sentTo.dispose();
    _code.dispose();
    _password.dispose();
    _confirmation.dispose();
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

  void _clearErrors() {
    _emailError = null;
    _codeError = null;
    _passwordError = null;
    _confirmationError = null;
    _formError = null;
  }

  void _startCountdown() {
    _timer?.cancel();
    _secondsLeft = _resendSeconds;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _secondsLeft--);
      if (_secondsLeft == 0) timer.cancel();
    });
  }

  Future<void> _sendCode() async {
    final email = Validators.normalizeEmail(_email.value.text);
    setState(() {
      _clearErrors();
      if (email == null) _emailError = 'اكتب بريد إلكتروني صحيح.';
      _pending = email != null;
    });
    if (email == null) return;

    try {
      await context.read<AuthCubit>().requestRecovery(email);
      if (!mounted) return;
      setState(() {
        _sentTo.value = email;
        _code.clear(); // الكود القديم بيتلغي لما يتبعت جديد
        _startCountdown();
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _formError = error.status == 503
            ? 'إرسال البريد مش متاح دلوقتي. كلّم إدارة Pharma Finder.'
            : authErrorText(
                error.code,
                fallback: 'تعذّر إرسال الكود. حاول تاني.',
              );
      });
    } finally {
      if (mounted) setState(() => _pending = false);
    }
  }

  // المسافات والسطور ممكن تيجي مع النسخ
  String get _cleanCode =>
      _code.text.replaceAll(RegExp(r'\s'), '').toLowerCase();

  bool get _codeComplete => RegExp(r'^[a-f0-9]{48}$').hasMatch(_cleanCode);

  Future<void> _savePassword() async {
    setState(() {
      _clearErrors();
      _passwordError = Validators.passwordProblem(_password.text);
      if (_password.text != _confirmation.text) {
        _confirmationError = 'كلمتا المرور مش متطابقتين.';
      }
      _pending = _passwordError == null && _confirmationError == null;
    });
    if (!_pending) return _showFieldError();

    try {
      await context.read<AuthCubit>().confirmRecovery(
        email: _sentTo.value!,
        code: _cleanCode,
        password: _password.text,
      );
      if (!mounted) return;
      _timer?.cancel();
      setState(() => _done = true);
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        if (error.code == ApiException.unauthorized) {
          _codeError =
              'الكود مش صحيح أو انتهت مدته أو اتستخدم قبل كده. اطلب كود جديد.';
          _showFieldError();
        } else {
          _formError = authErrorText(
            error.code,
            fallback: 'تعذّر حفظ كلمة المرور. حاول تاني.',
          );
        }
      });
    } finally {
      if (mounted) setState(() => _pending = false);
    }
  }

  void _changeEmail() {
    _timer?.cancel();
    setState(() {
      _clearErrors();
      _sentTo.value = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final sentTo = _sentTo.value;

    return Scaffold(
      backgroundColor: AppColors.surface,
      appBar: AppBar(
        backgroundColor: AppColors.surface,
        title: const Text('استرجاع كلمة المرور'),
      ),
      body: SafeArea(
        child: ListView(
          controller: _scroll,
          padding: const EdgeInsets.all(AppSpacing.screenAuth),
          children: [
            const Align(
              alignment: AlignmentDirectional.centerStart,
              child: _KeyIcon(),
            ),
            const SizedBox(height: AppSpacing.xxl),
            if (_done)
              ..._doneStep()
            else if (sentTo == null)
              ..._emailStep()
            else
              ..._codeStep(sentTo),
          ],
        ),
      ),
    );
  }

  List<Widget> _emailStep() => [
    const Text('نسيت كلمة المرور؟', style: AppTextStyles.title),
    const SizedBox(height: AppSpacing.sm),
    const Text(
      'اكتب بريد الحساب وهنبعتلك كود تختار بيه كلمة مرور جديدة.',
      style: AppTextStyles.bodySecondary,
    ),
    const SizedBox(height: AppSpacing.lg),
    AppTextField(
      controller: _email.value,
      label: 'البريد الإلكتروني',
      icon: Icons.mail_outline,
      hint: 'name@example.com',
      errorText: _emailError,
      keyboardType: TextInputType.emailAddress,
      textDirection: TextDirection.ltr,
      maxLength: 255,
    ),
    ..._formErrorBanner(),
    const SizedBox(height: AppSpacing.xxl),
    ElevatedButton(
      onPressed: _pending ? null : _sendCode,
      child: Text(_pending ? 'جاري الإرسال…' : 'إرسال الكود'),
    ),
  ];

  List<Widget> _codeStep(String sentTo) => [
    const Text('اكتب الكود اللي وصلك', style: AppTextStyles.title),
    const SizedBox(height: AppSpacing.sm),
    Text(
      // \u2066 و \u2069 بيخلوا الإيميل يتقري صح جوه الكلام العربي
      'لو فيه حساب نشط على \u2066$sentTo\u2069، هيوصلك كود لاختيار كلمة مرور '
      'جديدة. الكود صالح 15 دقيقة ولمرة واحدة.',
      style: AppTextStyles.bodySecondary,
    ),
    Align(
      alignment: AlignmentDirectional.centerStart,
      child: TextButton(
        onPressed: _pending ? null : _changeEmail,
        child: const Text('تغيير البريد'),
      ),
    ),
    AppTextField(
      controller: _code,
      label: 'الكود',
      icon: Icons.pin_outlined,
      errorText: _codeError,
      keyboardType: TextInputType.visiblePassword,
      textDirection: TextDirection.ltr,
    ),
    const SizedBox(height: AppSpacing.sm),
    const Text(
      'لو الرسالة ما ظهرتش خلال دقيقة، بُص في الرسائل غير المرغوبة أو ابعت '
      'كود تاني.',
      style: AppTextStyles.caption,
    ),
    Center(
      child: _secondsLeft > 0
          ? Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: Text(
                'تقدر تطلب كود جديد بعد '
                '0${_secondsLeft ~/ 60}:${'${_secondsLeft % 60}'.padLeft(2, '0')}',
                style: AppTextStyles.caption,
              ),
            )
          : TextButton(
              onPressed: _pending ? null : _sendCode,
              child: const Text('إرسال كود تاني'),
            ),
    ),
    const Divider(),
    const SizedBox(height: AppSpacing.lg),
    PasswordField(
      controller: _password,
      label: 'كلمة المرور الجديدة',
      errorText: _passwordError,
    ),
    PasswordStrengthBar(controller: _password),
    const SizedBox(height: AppSpacing.lg),
    PasswordField(
      controller: _confirmation,
      label: 'تأكيد كلمة المرور',
      errorText: _confirmationError,
    ),
    ..._formErrorBanner(),
    const SizedBox(height: AppSpacing.xxl),
    ValueListenableBuilder(
      valueListenable: _code,
      builder: (context, _, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ElevatedButton(
            onPressed: _codeComplete && !_pending ? _savePassword : null,
            child: Text(_pending ? 'جاري الحفظ…' : 'حفظ كلمة المرور الجديدة'),
          ),
          if (!_codeComplete) ...[
            const SizedBox(height: AppSpacing.md),
            const Text(
              'الزرار هيشتغل بعد ما تكمّل الكود',
              style: AppTextStyles.caption,
              textAlign: TextAlign.center,
            ),
          ],
        ],
      ),
    ),
  ];

  List<Widget> _doneStep() => [
    const Text('تم تغيير كلمة المرور', style: AppTextStyles.title),
    const SizedBox(height: AppSpacing.sm),
    const Text(
      'ادخل بكلمة المرور الجديدة. أي جهاز كان داخل بالحساب خرج منه.',
      style: AppTextStyles.bodySecondary,
    ),
    const SizedBox(height: AppSpacing.xxl),
    ElevatedButton(
      onPressed: () => context.pop(),
      child: const Text('تسجيل الدخول'),
    ),
  ];

  List<Widget> _formErrorBanner() => [
    if (_formError case final message?) ...[
      const SizedBox(height: AppSpacing.lg),
      ErrorBanner(message: message),
    ],
  ];
}

class _KeyIcon extends StatelessWidget {
  const _KeyIcon();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 64,
      height: 64,
      decoration: BoxDecoration(
        color: AppColors.secondaryLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusXl),
      ),
      child: const Icon(
        Icons.key_outlined,
        size: 32,
        color: AppColors.secondary,
      ),
    );
  }
}
