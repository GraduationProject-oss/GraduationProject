import 'package:flutter/material.dart';
import 'package:pharmafinder/core/di/injection.dart';
import 'package:pharmafinder/core/enums/request_status.dart';
import 'package:pharmafinder/core/theme/app_colors.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/core/utils/date_formatter.dart';
import 'package:pharmafinder/core/widgets/status_chip.dart';
import 'package:pharmafinder/features/requests/domain/entities/medication_request.dart';
import 'responses_view.dart';
import 'pending_view.dart';

class RequestDetailsScreen extends StatefulWidget {
  const RequestDetailsScreen({super.key, required this.requestId});

  final String requestId;

  @override
  State<RequestDetailsScreen> createState() => _RequestDetailsScreenState();
}

class _RequestDetailsScreenState extends State<RequestDetailsScreen> {
  late Future<MedicationRequest> _future;

  @override
  void initState() {
    super.initState();
    // widget. = بنوصل للـ requestId اللي في الكلاس الأول
    _future = requestsRepository.getRequestDetails(widget.requestId);
  }

  void _reload() {
    setState(() {
      _future = requestsRepository.getRequestDetails(widget.requestId);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('تفاصيل الطلب')),
      body: FutureBuilder<MedicationRequest>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }

          if (snapshot.hasError) {
            return Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'حصلت مشكلة في تحميل الطلب',
                    style: AppTextStyles.bodySecondary,
                  ),
                  TextButton(
                    onPressed: _reload,
                    child: const Text('حاول تاني'),
                  ),
                ],
              ),
            );
          }

          final request = snapshot.data!;

          return ListView(
            padding: const EdgeInsets.all(AppSpacing.screen),
            children: [
              _RequestHeader(request: request),
              const SizedBox(height: AppSpacing.xxl),

              if (request.hasResponses)
                ResponsesView(responses: request.responses)
              else if (request.status == RequestStatus.pending)
                const PendingView()
              else
                const Text(
                  'مفيش ردود على الطلب ده',
                  style: AppTextStyles.bodySecondary,
                  textAlign: TextAlign.center,
                ),
            ],
          );
        },
      ),
    );
  }
}

// الكارت اللي فوق: اسم الدوا + الحالة + التاريخ
class _RequestHeader extends StatelessWidget {
  const _RequestHeader({required this.request});

  final MedicationRequest request;

  @override
  Widget build(BuildContext context) {
    final original = request.originalDrugName;

    return Container(
      padding: const EdgeInsets.all(AppSpacing.lg),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(AppSpacing.radiusLg),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(request.drugName, style: AppTextStyles.title),
                // الاسم اللي المريض كتبه — بيظهر بس لو مختلف عن الاسم النهائي
                if (original != null && original != request.drugName)
                  Text('كتبت: $original', style: AppTextStyles.caption),
                const SizedBox(height: AppSpacing.xs),
                Text(
                  'اتطلب يوم ${DateFormatter.short(request.createdAt)}',
                  style: AppTextStyles.caption,
                ),
              ],
            ),
          ),
          const SizedBox(width: AppSpacing.sm),
          StatusChip(status: request.status),
        ],
      ),
    );
  }
}
