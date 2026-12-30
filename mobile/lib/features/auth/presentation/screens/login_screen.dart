import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/utils/validators.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';
import 'package:pharmafinder/core/widgets/error_banner.dart';
import 'package:pharmafinder/core/widgets/phone_field.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:pharmafinder/features/auth/presentation/cubit/auth_state.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/google_button.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/login_method_tabs.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/password_field.dart';
import 'package:pharmafinder/features/auth/presentation/widgets/session_expired_sheet.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.returnsToPage = false});

  // الجلسة انتهت وهو في صفحة، وهيرجع لها بعد الدخول
  final bool returnsToPage;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();

  bool _byEmail = false;
  bool _pending = false;
  bool _googleCancelled = false;
  String? _identifierError;
  String? _passwordError;
  String? _formErrorCode;

  @override
  void initState() {
    super.initState();
    // الشاشة لازم تترسم الأول قبل ما نفتح فوقها رسالة
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_onAuthState(context.read<AuthCubit>().state));
    });
  }

  @override
  void dispose() {
    _phone.dispose();
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  // الجلسة انتهت لوحدها: نقول للمريض السبب
  Future<void> _onAuthState(AuthState state) async {
    if (state is! SignedOut || state.endedCode == null) return;
    if (state.endedCode == ApiException.accountSuspended) {
      setState(() => _formErrorCode = state.endedCode);
      return;
    }
    final anotherAccount = await showSessionExpiredSheet(
      context,
      returnsToPage: widget.returnsToPage,
    );
    // حساب تاني: ننسى الصفحة القديمة
    if (anotherAccount == true && mounted) context.go(Routes.login);
  }

  Future<void> _submit() async {
    final phone = _byEmail ? null : Validators.normalizePhone(_phone.text);
    final email = _byEmail ? Validators.normalizeEmail(_email.text) : null;
    setState(() {
      _identifierError = phone == null && email == null
          ? 'اكتب بريد إلكتروني صحيح أو رقم موبايل مصري أو دولي بكود البلد.'
          : null;
      _passwordError = null;
      _formErrorCode = null;
      _googleCancelled = false;
      _pending = _identifierError == null;
    });
    if (!_pending) return;

    try {
      // لو نجح، الـ router بينقله لوحده
      await context.read<AuthCubit>().login(
        password: _password.text,
        phone: phone,
        email: email,
      );
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        if (error.code == ApiException.unauthorized) {
          _passwordError =
              'البريد الإلكتروني أو رقم الموبايل أو كلمة المرور غير صحيحة.';
        } else {
          _formErrorCode = error.code;
        }
      });
    } finally {
      if (mounted) setState(() => _pending = false);
    }
  }

  Future<void> _loginWithGoogle() async {
    setState(() {
      _identifierError = null;
      _passwordError = null;
      _formErrorCode = null;
      _googleCancelled = false;
      _pending = true;
    });
    try {
      final signedIn = await context.read<AuthCubit>().loginWithGoogle();
      if (!signedIn && mounted) setState(() => _googleCancelled = true);
    } on ApiException catch (error) {
      if (mounted) setState(() => _formErrorCode = error.code);
    } finally {
      if (mounted) setState(() => _pending = false);
    }
  }

  // لو الرقم أو الإيميل طلع مسجل قبل كده، بيرجع من شاشة التسجيل جاهز
  Future<void> _openRegister() async {
    final registered = await context.push<String>(Routes.register);
    if (registered == null || !mounted) return;
    setState(() {
      _byEmail = registered.contains('@');
      (_byEmail ? _email : _phone).text = registered;
      _identifierError = null;
      _passwordError = null;
      _formErrorCode = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final formErrorCode = _formErrorCode;

    return BlocListener<AuthCubit, AuthState>(
      listener: (context, state) => _onAuthState(state),
      child: Scaffold(
        backgroundColor: AppColors.surface,
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(AppSpacing.screenAuth),
            children: [
              const _Brand(),
              const SizedBox(height: AppSpacing.xxxl),
              const Text('تسجيل الدخول', style: AppTextStyles.headline),
              const SizedBox(height: AppSpacing.sm),
              const Text(
                'أهلًا بيك تاني! سجّل دخولك عشان تتابع طلباتك.',
                style: AppTextStyles.bodySecondary,
              ),
              const SizedBox(height: AppSpacing.lg),

              LoginMethodTabs(
                byEmail: _byEmail,
                onChanged: (byEmail) => setState(() {
                  _byEmail = byEmail;
                  _identifierError = null;
                }),
              ),
              const SizedBox(height: AppSpacing.lg),
              if (_byEmail)
                AppTextField(
                  controller: _email,
                  label: 'البريد الإلكتروني',
                  icon: Icons.mail_outline,
                  hint: 'name@example.com',
                  errorText: _identifierError,
                  keyboardType: TextInputType.emailAddress,
                  textDirection: TextDirection.ltr,
                  maxLength: 255,
                )
              else
                PhoneField(controller: _phone, errorText: _identifierError),
              const SizedBox(height: AppSpacing.lg),
              PasswordField(controller: _password, errorText: _passwordError),

              if (formErrorCode != null) ...[
                const SizedBox(height: AppSpacing.lg),
                ErrorBanner(
                  icon: formErrorCode == ApiException.accountSuspended
                      ? Icons.block
                      : Icons.error_outline,
                  message: authErrorText(
                    formErrorCode,
                    fallback: 'تعذّر تسجيل الدخول. جرّب تاني.',
                  ),
                ),
              ],

              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton(
                  onPressed: _pending
                      ? null
                      : () => context.push(Routes.forgotPassword),
                  child: const Text('نسيت كلمة المرور؟'),
                ),
              ),
              const SizedBox(height: AppSpacing.sm),

              // الزرار بيشتغل بعد ما الخانتين يتملوا
              ListenableBuilder(
                listenable: Listenable.merge([_phone, _email, _password]),
                builder: (context, _) {
                  final identifier = _byEmail ? _email : _phone;
                  final filled =
                      identifier.text.trim().isNotEmpty &&
                      _password.text.isNotEmpty;
                  return ElevatedButton(
                    onPressed: filled && !_pending ? _submit : null,
                    child: Text(
                      _pending ? 'جاري تسجيل الدخول…' : 'تسجيل الدخول',
                    ),
                  );
                },
              ),
              // iPhone محتاج Client ID خاص بيه لسه ما اتعملش
              if (defaultTargetPlatform == TargetPlatform.android) ...[
                const SizedBox(height: AppSpacing.lg),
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
                const SizedBox(height: AppSpacing.lg),
                GoogleButton(onPressed: _pending ? null : _loginWithGoogle),
                if (_googleCancelled) ...[
                  const SizedBox(height: AppSpacing.md),
                  const _GoogleCancelledNote(),
                ],
              ],
              const SizedBox(height: AppSpacing.xxl),

              Wrap(
                alignment: WrapAlignment.center,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  const Text(
                    'معندكش حساب؟',
                    style: AppTextStyles.bodySecondary,
                  ),
                  TextButton(
                    onPressed: _pending ? null : _openRegister,
                    child: const Text('إنشاء حساب جديد'),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// إلغاء Google مش خطأ، فلونها هادي مش أحمر
class _GoogleCancelledNote extends StatelessWidget {
  const _GoogleCancelledNote();

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: AppColors.background,
          border: Border.all(color: AppColors.border),
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        ),
        child: const Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.info_outline, color: AppColors.textPrimary),
            SizedBox(width: AppSpacing.sm),
            Expanded(
              child: Text(
                'اتلغى الدخول بجوجل ومفيش حاجة اتسجلت. جرّب تاني، أو ادخل '
                'برقم الموبايل وكلمة المرور.',
                style: AppTextStyles.caption,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// اللوجو واسم التطبيق
class _Brand extends StatelessWidget {
  const _Brand();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(AppSpacing.radiusSm),
          child: Image.asset(
            'assets/icons/logo.png',
            width: AppSpacing.iconBox,
            height: AppSpacing.iconBox,
            excludeFromSemantics: true,
          ),
        ),
        const SizedBox(width: AppSpacing.md),
        const Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Pharma Finder', style: AppTextStyles.sectionTitle),
              Text('فارما فايندر · سوهاج', style: AppTextStyles.caption),
            ],
          ),
        ),
      ],
    );
  }
}
