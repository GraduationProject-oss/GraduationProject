import 'package:pharmafinder/features/requests/domain/entities/medication_request.dart';
import 'package:pharmafinder/features/requests/domain/entities/request_summary.dart';

// العقد اللي الشاشات بتكلّمه — بيتكلم بالـ Entities بس (مفيش Models ولا JSON)
abstract class RequestsRepository {
  // قائمة طلبات المريض
  Future<List<RequestSummary>> getRequests();

  // تفاصيل طلب واحد
  Future<MedicationRequest> getRequestDetails(String id);
}