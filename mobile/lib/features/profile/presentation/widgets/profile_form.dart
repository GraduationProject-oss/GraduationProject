import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:pharmafinder/core/network/api_exception.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/utils/validators.dart';
import 'package:pharmafinder/core/widgets/app_text_field.dart';
import 'package:pharmafinder/core/widgets/phone_field.dart';
import 'package:pharmafinder/features/auth/domain/entities/user.dart';
import 'package:pharmafinder/features/auth/presentation/auth_error_text.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_cubit.dart';
import 'package:pharmafinder/features/profile/presentation/cubit/profile_state.dart';

// كارت «البيانات الشخصية». «حفظ» و«إلغاء» بيظهروا لما المريض يغيّر حاجة
class ProfileForm extends StatefulWidget {
  const ProfileForm({super.key, required this.user, required this.saving});

  final User user; // آخر بيانات السيرفر أكدها
  final bool saving;

  @override
  State<ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends State<ProfileForm> {
  late final _name = TextEditingController(text: widget.user.fullName);
  late final _phone = TextEditingController(text: widget.user.phone);
  late final _email = TextEditingController(text: widget.user.email);

  String? _nameError;
  String? _phoneError;
  String? _emailError;
  bool _saveFailed = false;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _email.dispose();
    super.dispose();
  }

  bool get _changed =>
      _name.text != widget.user.fullName ||
      _phone.text != (widget.user.phone ?? '') ||
      _email.text != (widget.user.email ?? '');

  void _clearErrors() {
    _nameError = null;
    _phoneError = null;
    _emailError = null;
    _saveFailed = false;
  }

  // يرجّع الخانات لآخر بيانات مؤكدة
  void _showConfirmed(User user) {
    setState(() {
      _clearErrors();
      _name.text = user.fullName;
      _phone.text = user.phone ?? '';
      _email.text = user.email ?? '';
    });
  }

  void _cancel() {
    FocusScope.of(context).unfocus();
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    _showConfirmed(widget.user);
  }

  Future<void> _save() async {
    if (widget.saving) return;
    final name = _name.text.trim();
    final phone = Validators.normalizePhone(_phone.text);
    final email = Validators.normalizeEmail(_email.text);

    FocusScope.of(context).unfocus();
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    setState(() {
      _clearErrors();
      if (name.isEmpty) _nameError = 'اكتب اسمك بالكامل.';
      // الخانة الفاضية مسموحة، بس اللي مكتوب لازم يكون صحيح
      if (phone == null && _phone.text.trim().isNotEmpty) {
        _phoneError = 'اكتب رقم موبايل مصري أو دولي بكود البلد.';
      }
      if (email == null && _email.text.trim().isNotEmpty) {
        _emailError = 'اكتب بريد إلكتروني صحيح.';
      }
    });
    if (_nameError != null || _phoneError != null || _emailError != null) {
      return;
    }

    final cubit = context.read<ProfileCubit>();
    try {
      await cubit.save(fullName: name, phone: phone, email: email);
      final state = cubit.state;
      if (mounted && state is ProfileLoaded) _showConfirmed(state.user);
    } on ApiException catch (error) {
      if (!mounted) return;
      _showFailure(error, noIdentifier: phone == null && email == null);
    }
  }

  void _showFailure(ApiException error, {required bool noIdentifier}) {
    setState(() {
      _saveFailed = true;
      if (error.code == ApiException.duplicateIdentifier) {
        if (error.fields.contains('phone')) {
          _phoneError = 'الرقم ده مربوط بحساب تاني. جرّب رقم مختلف.';
        }
        if (error.fields.contains('email')) {
          _emailError = 'البريد ده مربوط بحساب تاني. جرّب بريد مختلف.';
        }
      } else if (error.code == ApiException.validationError && noIdentifier) {
        // السيرفر بيرفض مسح الاتنين، إلا لو المريض بيدخل بجوجل
        _phoneError =
            'اكتب بريد إلكتروني صحيح أو رقم موبايل مصري أو دولي بكود البلد.';
      }
    });
    if (_phoneError != null || _emailError != null) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: AppColors.dangerDark,
        behavior: SnackBarBehavior.floating,
        persist: false,
        duration: const Duration(seconds: 6),
        content: Text(
          error.code == ApiException.noConnection
              ? 'مقدرناش نحفظ — الاتصال بالنت فاصل. بياناتك لسه زي ما كتبتها.'
              : authErrorText(
                  error.code,
                  fallback: 'مقدرناش نحفظ. بياناتك لسه زي ما كتبتها.',
                ),
          style: AppTextStyles.body.copyWith(color: AppColors.textOnDark),
        ),
        action: SnackBarAction(
          label: 'إعادة المحاولة',
          textColor: AppColors.dangerLight,
          onPressed: () {
            if (mounted) _save();
          },
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final saving = widget.saving;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(AppSpacing.radiusXl),
      ),
      child: ListenableBuilder(
        listenable: Listenable.merge([_name, _phone, _email]),
        builder: (context, _) => Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                const Text('البيانات الشخصية', style: AppTextStyles.cardTitle),
                if (_changed)
                  _saveFailed
                      ? const _NotSavedChip()
                      : const Text('بيتعدّل', style: AppTextStyles.caption),
              ],
            ),
            const SizedBox(height: AppSpacing.lg),
            AppTextField(
              controller: _name,
              label: 'الاسم',
              icon: Icons.person_outline,
              errorText: _nameError,
              keyboardType: TextInputType.name,
              maxLength: 100,
              readOnly: saving,
            ),
            const SizedBox(height: AppSpacing.lg),
            AppTextField(
              controller: _email,
              label: 'البريد الإلكتروني',
              icon: Icons.mail_outline,
              hint: 'name@example.com',
              errorText: _emailError,
              keyboardType: TextInputType.emailAddress,
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.left,
              maxLength: 255,
              readOnly: saving,
            ),
            const SizedBox(height: AppSpacing.lg),
            PhoneField(
              controller: _phone,
              errorText: _phoneError,
              readOnly: saving,
            ),
            if (_changed) ...[
              const SizedBox(height: AppSpacing.lg),
              Wrap(
                spacing: AppSpacing.sm,
                runSpacing: AppSpacing.sm,
                children: [
                  TextButton(
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.textPrimary,
                      minimumSize: const Size(64, AppSpacing.buttonHeight),
                    ),
                    onPressed: saving ? null : _cancel,
                    child: const Text('إلغاء'),
                  ),
                  ElevatedButton.icon(
                    onPressed: saving ? null : _save,
                    icon: _saveFailed && !saving
                        ? const Icon(Icons.refresh)
                        : null,
                    label: Text(
                      saving
                          ? 'جاري الحفظ…'
                          : _saveFailed
                          ? 'إعادة الحفظ'
                          : 'حفظ التغييرات',
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _NotSavedChip extends StatelessWidget {
  const _NotSavedChip();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppSpacing.md,
        vertical: AppSpacing.xs,
      ),
      decoration: BoxDecoration(
        color: AppColors.warningLight,
        borderRadius: BorderRadius.circular(AppSpacing.radiusPill),
      ),
      child: const Text('مش محفوظ', style: AppTextStyles.chip),
    );
  }
}
