import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:pharmafinder/core/di/injection.dart';
import 'package:pharmafinder/core/router/routes.dart';
import 'package:pharmafinder/core/theme/app_spacing.dart';
import 'package:pharmafinder/core/theme/app_text_styles.dart';
import 'package:pharmafinder/features/requests/domain/entities/request_summary.dart';
import 'package:pharmafinder/features/requests/presentation/widgets/request_list_tile.dart';

class MyRequestsScreen extends StatefulWidget {
  const MyRequestsScreen({super.key});

  @override
  State<MyRequestsScreen> createState() => _MyRequestsScreenState();
}

class _MyRequestsScreenState extends State<MyRequestsScreen> {
  late Future<List<RequestSummary>> _future;

  @override
  void initState() {
    super.initState();
    _future = requestsRepository.getRequests();
  }

  void _reload() {
    setState(() {
      _future = requestsRepository.getRequests();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('طلباتي')),
      // مؤقت: مكانه في التصميم «الرئيسية»
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push(Routes.newRequest),
        icon: const Icon(Icons.add),
        label: const Text('طلب جديد'),
      ),
      body: FutureBuilder<List<RequestSummary>>(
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
                    'حصلت مشكلة في تحميل الطلبات',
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

          final requests = snapshot.data!;

          if (requests.isEmpty) {
            return const Center(
              child: Text(
                'لسه معملتش أي طلب',
                style: AppTextStyles.bodySecondary,
              ),
            );
          }

          final active = requests.where((r) => r.status.isActive).toList();
          final past = requests.where((r) => !r.status.isActive).toList();

          return ListView(
            padding: const EdgeInsets.all(AppSpacing.screen),
            children: [
              if (active.isNotEmpty) ...[
                const Text(
                  'الطلبات الحالية',
                  style: AppTextStyles.sectionTitle,
                ),
                const SizedBox(height: AppSpacing.md),
                for (final request in active) _buildTile(request),
              ],
              if (past.isNotEmpty) ...[
                const SizedBox(height: AppSpacing.lg),
                const Text(
                  'الطلبات السابقة',
                  style: AppTextStyles.sectionTitle,
                ),
                const SizedBox(height: AppSpacing.md),
                for (final request in past) _buildTile(request),
              ],
            ],
          );
        },
      ),
    );
  }

  Widget _buildTile(RequestSummary request) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.md),
      child: RequestListTile(
        request: request,
        onTap: () => context.push(Routes.requestDetails(request.id)),
      ),
    );
  }
}
