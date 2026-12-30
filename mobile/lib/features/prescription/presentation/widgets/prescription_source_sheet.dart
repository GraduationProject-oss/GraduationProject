import 'package:flutter/material.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';

// نافذة «صورة الروشتة». بترجع null لو المريض قفلها من غير ما يختار
Future<ImageResult?> showPrescriptionSourceSheet(
  BuildContext context, {
  required ImagePickerService images,
  required String drugName,
}) {
  return showModalBottomSheet<ImageResult>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: AppColors.surface,
    builder: (_) => _PrescriptionSourceSheet(
      images: images,
      drugName: drugName,
    ),
  );
}

class _PrescriptionSourceSheet extends StatefulWidget {
  const _PrescriptionSourceSheet({
    required this.images,
    required this.drugName,
  });

  final ImagePickerService images;
  final String drugName;

  @override
  State<_PrescriptionSourceSheet> createState() =>
      _PrescriptionSourceSheetState();
}

class _PrescriptionSourceSheetState extends State<_PrescriptionSourceSheet> {
  bool _cameraDenied = false;
  bool _picking = false; // يمنع فتح الكاميرا مرتين

  Future<void> _pick(Future<ImageResult> Function() pick) async {
    if (_picking) return;
    _picking = true;
    final result = await pick();
    _picking = false;
    if (!mounted) return;

    // الكاميرا مرفوضة: النافذة تفضل مفتوحة عشان يختار من المعرض
    if (result is ImageFailure &&
        result.reason == ImageFailureReason.cameraDenied) {
      setState(() => _cameraDenied = true);
      return;
    }
    Navigator.of(context).pop(result);
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screen,
          0,
          AppSpacing.screen,
          AppSpacing.screen,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                const Expanded(
                  child: Text('صورة الروشتة', style: AppTextStyles.title),
                ),
                IconButton(
                  tooltip: 'إغلاق',
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.md),
            _SourceTile(
              icon: Icons.photo_camera_outlined,
              title: 'صوّر بالكاميرا',
              error: _cameraDenied
                  ? ImageFailureReason.cameraDenied.message
                  : null,
              trailing: _cameraDenied
                  ? TextButton(
                      onPressed: widget.images.openSettings,
                      child: const Text('فتح الإعدادات'),
                    )
                  : null,
              onTap: () => _pick(widget.images.takePhoto),
            ),
            const SizedBox(height: AppSpacing.md),
            _SourceTile(
              icon: Icons.image_outlined,
              title: 'اختار من المعرض',
              subtitle: 'صورة واضحة للروشتة كلها',
              onTap: () => _pick(widget.images.pickFromGallery),
            ),
            if (widget.drugName.isNotEmpty) ...[
              const SizedBox(height: AppSpacing.md),
              Container(
                padding: const EdgeInsets.all(AppSpacing.md),
                decoration: BoxDecoration(
                  color: AppColors.greyLight,
                  borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.info_outline),
                    const SizedBox(width: AppSpacing.md),
                    Expanded(
                      child: Text(
                        'اسم الدواء اللي كتبته ${widget.drugName} لسه محفوظ — '
                        'لو قفلت هنا هترجع له زي ما هو.',
                        style: AppTextStyles.caption,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _SourceTile extends StatelessWidget {
  const _SourceTile({
    required this.icon,
    required this.title,
    required this.onTap,
    this.subtitle,
    this.error,
    this.trailing,
  });

  final IconData icon;
  final String title;
  final String? subtitle;
  final String? error;
  final Widget? trailing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = error == null ? AppColors.secondary : AppColors.danger;
    final secondLine = error ?? subtitle;

    return ListTile(
      onTap: onTap,
      contentPadding: const EdgeInsets.all(AppSpacing.md),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
        side: const BorderSide(color: AppColors.border),
      ),
      leading: Container(
        width: AppSpacing.iconBox,
        height: AppSpacing.iconBox,
        decoration: BoxDecoration(
          color: error == null
              ? AppColors.secondaryLight
              : AppColors.dangerLight,
          borderRadius: BorderRadius.circular(AppSpacing.radiusMd),
        ),
        child: Icon(icon, color: color),
      ),
      title: Text(title, style: AppTextStyles.cardTitle),
      subtitle: secondLine == null
          ? null
          : Text(
              secondLine,
              style: AppTextStyles.caption.copyWith(
                color: error == null ? null : AppColors.danger,
              ),
            ),
      trailing: trailing,
    );
  }
}
