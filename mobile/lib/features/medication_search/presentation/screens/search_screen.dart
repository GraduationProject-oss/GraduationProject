import 'package:flutter/material.dart';
import 'package:pharmafinder/core/di/injection.dart';
import 'package:pharmafinder/core/services/image_picker_service.dart';
import 'package:pharmafinder/core/services/location_service.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/prescription/presentation/widgets/prescription_source_sheet.dart';
import 'package:pharmafinder/features/requests/presentation/widgets/location_permission_banner.dart';

// طلب دواء جديد. FL-05 هيضيف الاقتراحات، وFL-06 رفع الصورة، وFL-07 الإرسال
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key, this.images, this.location});

  // بيتبعتوا في الاختبارات بس
  final ImagePickerService? images;
  final LocationService? location;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

// RestorationMixin: بيحفظ الاسم والصورة لو Android قفل التطبيق
class _SearchScreenState extends State<SearchScreen> with RestorationMixin {
  final _drugName = RestorableTextEditingController();
  final _imagePath = RestorableStringN(null);

  LocationResult? _locationResult;
  bool _locating = false;

  ImagePickerService get _images => widget.images ?? imagePickerService;
  LocationService get _location => widget.location ?? locationService;

  @override
  String get restorationId => 'new_request';

  @override
  void restoreState(RestorationBucket? oldBucket, bool initialRestore) {
    registerForRestoration(_drugName, 'drug_name');
    registerForRestoration(_imagePath, 'image_path');
  }

  @override
  void initState() {
    super.initState();
    _restoreLostImage();
  }

  @override
  void dispose() {
    _drugName.dispose();
    _imagePath.dispose();
    super.dispose();
  }

  Future<void> _restoreLostImage() async {
    final image = await _images.retrieveLostImage();
    if (image == null || !mounted) return;
    setState(() => _imagePath.value = image.path);
  }

  Future<void> _chooseImage() async {
    final result = await showPrescriptionSourceSheet(
      context,
      images: _images,
      drugName: _drugName.value.text.trim(),
    );
    if (!mounted) return;

    switch (result) {
      case null: // المريض قفل النافذة
        break;
      case ImageSuccess(:final path):
        setState(() => _imagePath.value = path);
      case ImageFailure(:final reason):
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              content: Text(reason.message),
              action: SnackBarAction(label: 'حسنًا', onPressed: () {}),
            ),
          );
    }
  }

  Future<void> _locate() async {
    setState(() => _locating = true);
    final result = await _location.getCurrentLocation();
    if (!mounted) return;
    setState(() {
      _locating = false;
      _locationResult = result;
    });
  }

  @override
  Widget build(BuildContext context) {
    final location = _locationResult;

    return Scaffold(
      appBar: AppBar(title: const Text('طلب دواء جديد')),
      body: ListView(
        padding: const EdgeInsets.all(AppSpacing.screen),
        children: [
          const Text('اسم الدواء', style: AppTextStyles.label),
          const SizedBox(height: AppSpacing.sm),
          TextField(controller: _drugName.value),
          const SizedBox(height: AppSpacing.xl),

          OutlinedButton.icon(
            onPressed: _chooseImage,
            icon: const Icon(Icons.photo_camera_outlined),
            label: const Text('صوّر الروشتة'),
          ),
          if (_imagePath.value != null) const _DoneRow('صورة الروشتة محفوظة'),
          const SizedBox(height: AppSpacing.xl),

          // مؤقت: الموقع هيتنقل لشاشة الخريطة في FL-07
          OutlinedButton.icon(
            onPressed: _locating ? null : _locate,
            icon: const Icon(Icons.my_location),
            label: Text(_locating ? 'بنحدد موقعك...' : 'تحديد موقعي'),
          ),
          if (location is LocationSuccess) const _DoneRow('موقعك اتحدد'),
          if (location is LocationFailure) ...[
            const SizedBox(height: AppSpacing.md),
            LocationPermissionBanner(
              reason: location.reason,
              onPressed: location.reason.needsSettings
                  ? () => _location.openSettingsFor(location.reason)
                  : _locate,
            ),
          ],
        ],
      ),
    );
  }
}

// سطر أخضر: العملية نجحت
class _DoneRow extends StatelessWidget {
  const _DoneRow(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.sm),
      child: Row(
        children: [
          const Icon(Icons.check_circle_outline, color: AppColors.success),
          const SizedBox(width: AppSpacing.sm),
          Text(text, style: AppTextStyles.label),
        ],
      ),
    );
  }
}
